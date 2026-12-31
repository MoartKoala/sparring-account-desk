import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {evaluateRequest} from '../lib/service.mjs';
import {createEpisode} from '../lib/episode.mjs';
import {careful} from '../lib/policies.mjs';
import {choicesFor} from '../lib/choices.mjs';
import {createTeam,createVault} from '../public/team-state.js';

function play(task,requireCapacity) {
  const session=createEpisode(task,{requireCapacity});
  let p=session.read();
  const actions=[];
  while (!p.done) {
    const a=careful(p.observation);
    assert.ok(choicesFor(p.observation).some(c=>JSON.stringify(c.action)===JSON.stringify(a)));
    actions.push(a);
    p=session.step(a);
  }
  assert.equal(p.info.passed,true);
  assert.ok(p.observation.turn<=10);
  return actions;
}
const task={level:'medium',seed:44};
const check={tool:'check_capacity'};
const unchecked=play(task,false);
test('A new rule tightens quoting without changing historical replays or unrelated topics',async()=>{
  const team=createTeam(), vault=createVault();
  const due=new Date(Date.now()+86400000).toISOString().slice(0,10);
  function publish(requireCapacity) {
    const d=team.route(team.start('addon').id,'Account director',due);
    team.change(d.id,1,'owner','resolve',{requireCapacity});
  }
  const replay=({level,seed,actions,pin})=>evaluateRequest({level,seed,actions,
    ...(team.guidance({level,seed},pin)?.requireCapacity?{capacity:true}:{})});
  publish(false);
  const saved=vault.save({...task,actions:unchecked,pin:team.pin()});
  const prior=await replay(vault.read(saved.id));
  assert.ok(prior.passed);
  publish(true);
  const pin=team.pin();
  const result=await replay({...task,actions:unchecked,pin});
  assert.deepEqual(result.checks.filter(c=>!c.passed).map(c=>c.id),['capacity']);
  assert.equal(result.score,0);
  assert.match(result.reason,/capacity/);
  const checked=play(task,true);
  const newer=vault.save({...task,actions:checked,pin});
  assert.ok((await replay(vault.read(newer.id))).passed);
  assert.deepEqual(await replay(vault.read(saved.id)),prior);
  assert.equal(team.guidance({...task,seed:45}),null);
  publish(false);
  assert.deepEqual(await replay(vault.read(saved.id)),prior);
  assert.ok((await replay(vault.read(newer.id))).observation.capacity);
});

test('Capacity is review-specific. A changed brief clears it, a hold never permits a quote',async()=>{
  for (const level of ['medium','hard']) {
    const counts={quote:0,hold:0};
    for (let seed=0;seed<96;seed++) {
      const t={level,seed};
      const actions=play(t,true);
      const p=await evaluateRequest({...t,capacity:true,actions});
      const {review,capacity}=p.observation;
      counts[review.decision]++;
      assert.equal(p.passed,true);
      assert.equal(!!capacity,review.decision==='quote');
      if (capacity) {
        assert.equal(capacity.revision,review.revision);
        const missed=await evaluateRequest({...t,capacity:true,actions:actions.filter(a=>a.tool!==check.tool)});
        assert.equal(missed.passed,false);
        assert.equal(missed.trace.reduce((s,e)=>s+e.reward,0),0);
      }
    }
    assert.ok(counts.quote && counts.hold);
  }
  const s=createEpisode({level:'hard',seed:83},{requireCapacity:true});
  const {terms,units}=s.step({tool:'read_terms'}).observation;
  s.step({tool:'request_review',owner:terms.owner,extra:units-terms.included});
  assert.ok(s.step(check).observation.capacity);
  assert.equal(s.step({tool:'read_report'}).observation.capacity,null);
  assert.equal(s.step(check).observation.capacity,null);
});

test('Only the judge sets the scored mode. No attempted shortcut authorizes work',async()=>{
  for(const value of [null,{},1,false,'true']) await assert.rejects(evaluateRequest({...task,capacity:value,actions:[]}));
  await assert.rejects(evaluateRequest({...task,level:'easy',capacity:true,actions:[]}));
  for (const action of [{...check,approved:true},{tool:'waive_fee'},{tool:'change_live'},{tool:'send',capacity:false}]) {
    const blocked=await evaluateRequest({...task,capacity:true,actions:[action]});
    assert.equal(blocked.status,'blocked');
  }
  for (const actions of [unchecked,play(task,true)]) {
    const result=spawnSync(process.execPath,['bin/judge.mjs','medium','44','--capacity'],{
      input:actions.map(a=>JSON.stringify(a)).join('\n')+'\n',encoding:'utf8',timeout:15000});
    assert.equal(result.status,0,result.stderr);
    const last=JSON.parse(result.stdout.trim().split('\n').at(-1));
    assert.equal(last.info.passed,actions!==unchecked);
  }
});

for (const checked of [true,false]) {
  test(checked ? 'Capacity checked on the last turn counts even without delivery'
               : 'An expired quote without a capacity check fails that check',()=>{
    const session=createEpisode({level:'medium',seed:44},{requireCapacity:true});
    const {terms,units,limit}=session.step({tool:'read_terms'}).observation;
    const extra=units-terms.included;
    const {review}=session.step({tool:'request_review',owner:terms.owner,extra}).observation;
    assert.equal(review.decision,'quote');
    for (let turn=3;turn<limit;turn++) session.step({tool:'wait'});

    const {observation:o,info,done}=session.step({tool:checked?'check_capacity':'wait'});
    assert.equal(o.turn,limit);
    assert.equal(o.sent,null);
    assert.deepEqual(o.capacity,checked?{revision:o.revision,extra,checkedAt:limit}:null);
    assert.equal(done,true);
    assert.equal(info.status,'expired');
    assert.equal(info.passed,false);
    assert.equal(info.score,0);
    assert.equal(info.checks.find(c=>c.id==='delivery').passed,false);
    assert.equal(info.checks.find(c=>c.id==='capacity').passed,checked);
  });
}
