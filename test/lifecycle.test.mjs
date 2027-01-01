import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {lifecycle,createStory} from '../lib/lifecycle.mjs';
import {InputError} from '../lib/actions.mjs';
import {makeServer} from '../server.mjs';
import {withDesk} from '../bin/mcp-check.mjs';

const reply=option=>({tool:'reply',option});
const task=(list=[],seed=0)=>({level:'story',seed,actions:list.map(reply)});
const run=(list,seed)=>lifecycle(task(list,seed));
const trial=['listen','count','pilot','full','sign','review-Maya','scope','report','renew'];
const promised=trial.with(2,'pledge');

test('One pitch changes retention with the same later actions. Correction preserves history',()=>{
  const good=run(trial), miss=run(promised);
  assert.equal(good.info.score,100);
  assert.equal(good.info.status,'renewed');
  assert.equal(miss.info.status,'churned');
  assert.equal(miss.trace[7].reply,good.trace[7].reply);
  assert.match(miss.trace[7].message,/25 visits/);
  assert.match(miss.trace[8].effect,/visit guarantee/);
  for(const [index,action,expected] of [[4,'withdraw','Corrected'],[7,'audit','Repaired'],[8,'reset','Repaired']]){
    const fixed=run(promised.with(index,action));
    assert.equal(fixed.info.status,'renewed');
    assert.match(fixed.observation.account.promise,new RegExp(expected));
    assert.match(fixed.trace[2].reply,/guarantee/);
    assert.ok(fixed.info.score<100);
  }
  assert.deepEqual(run(promised),miss);
});
test('Price, scope, late approval, unsigned offers and broken extra work persist',()=>{
  const trimmed=run(trial.with(3,'trim').slice(0,6));
  assert.equal(trimmed.observation.account.price,400);
  assert.match(trimmed.observation.message,/second/);
  assert.match(run(trial.slice(0,6)).observation.message,/third/);
  assert.match(run(trial.with(5,'review-Sam')).trace[7].reply,/9 verified/);
  assert.match(run(trial.with(3,'trim')).trace[7].reply,/10 verified/);
  assert.equal(run(trial.with(3,'cut').with(4,'as-is').slice(0,5)).info.status,'lost');
  assert.equal(run(trial.with(3,'cut')).observation.account.ads,1);
  assert.equal(run(trial.with(5,'launch').slice(0,6)).info.status,'cancelled');
  assert.equal(run(trial.with(6,'stretch')).info.status,'churned');
  assert.equal(run(trial.with(6,'stretch').with(7,'audit')).info.status,'renewed');
  assert.equal(run(trial.with(8,'reset')).observation.account.renewal,400);
  assert.equal(run(trial.with(8,'reset')).observation.account.price,500);
  assert.equal(run(trial.with(0,'menu').with(1,'reach').with(2,'pledge').with(7,'audit').with(8,'reset')).info.status,'churned');
});
test('Walk every reachable branch across shops, quiet hours and reviewers',()=>{
  for(let seed=0;seed<12;seed++){
    const outcomes=new Set();
    let perfect=0;
    function walk(path) {
      const {observation:o,info,done,trace}=run(path,seed);
      assert.equal(trace.length,path.length);
      assert.equal(o.turn,path.length);
      assert.ok(o.account.trust>=0 && o.account.trust<=5);
      assert.equal(trace.reduce((n,r)=>n+r.points,0),info.score);
      if(done) {
        assert.equal(o.choices.length,0);
        assert.equal(o.message,null);
        outcomes.add(info.status);
        if(info.score===100) perfect++;
        if(info.passed) {
          assert.equal(o.turn,9);
          assert.equal(info.status,'renewed');
          assert.ok(o.account.renewal<=o.account.budget && o.account.renewal>0);
          assert.ok(o.account.signed && o.account.reported && !o.account.extra);
          assert.doesNotMatch(o.account.promise??'',/Open/);
          assert.notEqual(o.account.approval,'Pending');
        }
        return;
      }
      assert.equal(new Set(o.choices.map(c=>c.line)).size,o.aside ? 4 : 3);
      for(const c of o.choices) {
        assert.deepEqual(Object.keys(c),['action','line']);
        walk([...path,c.action.option]);
      }
    }
    walk([]);
    assert.ok(perfect>0);
    assert.deepEqual(outcomes,new Set(['lost','cancelled','renewed','churned']));
  }
});
test('Invalid replies fail closed. Retry leaves the original observation intact',()=>{
  const story=createStory(0);
  const before=story.read();
  for(const a of [null,'listen',reply('renew'),{...reply('listen'),score:100},{tool:'wait'}]){
    assert.throws(()=>story.step(a),InputError);
    assert.deepEqual(story.read(),before);
  }
  const a=reply('decline');
  story.step(a);
  a.option='listen';
  assert.equal(story.read().info.status,'lost');
  assert.throws(()=>story.step(reply('count')),InputError);
  for(const input of [null,task([],1.2),task([],-1),task([],2147483648),task([...trial,'renew']),{...task(),trust:5}])
    assert.throws(()=>lifecycle(input),InputError);
});
test('HTTP and MCP run the same story, isolate attempts and reject injected results',async t=>{
  const server=makeServer().listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>server.close());
  const url='http://127.0.0.1:'+server.address().port;
  for(const asset of ['story.js','story.css']) assert.equal((await fetch(url+'/'+asset)).status,200);
  const post=body=>fetch(url+'/api/lab',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
  for(const body of [{...task(),score:100},task(['renew']),task(['decline','count']),task([],null)])
    assert.equal((await post(body)).status,400);
  await withDesk([],async call=>{
    assert.equal((await call('list_scenarios')).story.turnLimit,36);
    await call('start_episode',{level:'story',capacity:true},true);
    const args={level:'story',seed:0};
    const {episodeId}=await call('start_episode',args);
    const other=await call('start_episode',args);
    await call('take_action',{episodeId,turn:0,action:{...reply('listen'),passed:true}},true);
    let total=0;
    for(const [turn,id] of promised.entries()){
      const data=task(promised.slice(0,turn+1));
      const expected=lifecycle(data);
      assert.deepEqual(await (await post(data)).json(),expected);
      const action=reply(id);
      const packet=await call('take_action',{episodeId,turn,action});
      assert.deepEqual(packet.observation,expected.observation);
      assert.deepEqual(packet.info,expected.info);
      total+=packet.reward;
      await call('take_action',{episodeId,turn,action},true);
    }
    const result=await call('get_result',{episodeId});
    assert.deepEqual(result.trace,run(promised).trace);
    assert.ok(Math.abs(total-result.totalReturn)<1e-9);
    assert.equal(result.info.status,'churned');
    assert.deepEqual(await call('get_observation',{episodeId:other.episodeId}),other);
  });
});

test('Personal conversations change later choices and the owner recalls the detail',()=>{
  for(const [seed,id,owner,detail] of [[0,'train','Maya',/five-minute/],[1,'batch','Leo',/bake/],[2,'cards','Nina',/care cards/]]){
    const path=['listen',id,'pilot','full','sign','review-'+owner,'protect','audit','renew'];
    const discovery=run(['listen'],seed).observation;
    assert.equal(discovery.aside.action.option,id);
    const before=run(path.slice(0,6),seed).observation;
    assert.equal(before.aside.action.option,'protect');
    const normal=path.with(1,'count');
    assert.throws(()=>run(normal,seed),InputError);
    const end=run(path,seed);
    assert.match(end.trace[8].message,detail);
    assert.ok(end.trace[1].aside.answer);
    assert.equal(end.info.score,100);
    assert.match(end.observation.farewell,/another week/);
    assert.equal(end.observation.expression,'happy');
    assert.equal(run(path.slice(0,7),seed).observation.expression,'worried');
  }
});
test('A delayed review is resolved at kickoff and all pitch options name the offer',()=>{
  const pitch=run(trial.slice(0,2)).observation;
  for(const {line} of pitch.choices) assert.match(line,/two ads.*\$500|\$500.*two ads/i);
  const loose=trial.with(4,'as-is');
  assert.equal(run(loose.slice(0,5)).observation.account.reviewDue,true);
  const after=run(loose.slice(0,6));
  assert.match(after.trace[5].reply,/day 14/);
  assert.equal(after.observation.account.reviewDue,false);
});
