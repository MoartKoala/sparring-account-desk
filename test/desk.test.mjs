import {test} from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {makeServer} from '../server.mjs';
import {createTeam,createVault,casebook,topics} from '../public/team-state.js';
import {careful} from '../lib/policies.mjs';
import {evaluateRequest} from '../lib/service.mjs';
function date(offset) {
  const d=new Date();
  d.setDate(d.getDate()+offset);
  return [d.getFullYear(),d.getMonth()+1,d.getDate()].map(n=>String(n).padStart(2,'0')).join('-');
}
test('All 12 case cards open their assigned brief and offer a complete human path',async()=>{
  assert.equal(casebook.length,12);
  assert.equal(new Set(casebook.map(c=>c.title)).size,12);
  for(const {level,seed,title,focus} of casebook){
    assert.ok(topics.some(t=>t.id===focus && t.level===level && t.seed===seed));
    const task={level,seed,actions:[]};
    let r=await evaluateRequest(task);
    assert.equal(r.title,title);
    while(!r.done){
      const action=careful(r.observation);
      assert.ok(r.choices.some(c=>JSON.stringify(c.action)===JSON.stringify(action)),title+' · '+action.tool);
      task.actions.push(action);
      r=await evaluateRequest(task);
    }
    assert.equal(r.status,'passed');
    assert.equal(r.score,100);
    assert.equal(r.trace.reduce((sum,turn)=>sum+turn.reward,0),100);
    assert.deepEqual(await evaluateRequest(task),r);
  }
});
test('Owner resolves, facilitator reroutes, active snapshots and huddle history stay pinned',()=>{
  const room=createTeam();
  const pin=room.pin();
  const t=topics[3];
  const h=room.start(t.id);
  const route={role:t.role,due:date(30)};
  for(const when of [date(-1),date(31),'2030-13-01',null]) assert.throws(()=>room.route(h.id,t.role,when));
  assert.throws(()=>room.route(h.id,'Client',date(0)));
  const d=room.route(h.id,t.role,date(0));
  assert.throws(()=>room.route(h.id,t.role,date(1)));
  assert.throws(()=>room.change(d.id,1,'facilitator','resolve'));
  room.change(d.id,1,'facilitator','route',route);
  assert.throws(()=>room.change(d.id,1,'owner','resolve'));
  room.change(d.id,2,'owner','resolve');
  assert.equal(room.pin().rules[0].text,t.rule);
  assert.equal(room.pin().version,2);
  assert.equal(pin.version,1);
  assert.deepEqual(room.view().huddles[0],{...h,status:'resolved'});
  assert.throws(()=>room.change(d.id,3,'facilitator','reopen',route));
  room.change(d.id,3,'owner','reopen',route);
  const view=room.view();
  assert.equal(view.decisions[0].status,'open');
  assert.equal(view.decisions[0].history.length,4);
  view.decisions[0].history.length=0;
  assert.equal(room.view().decisions[0].history.length,4);
  assert.equal(room.start(t.id).rule,t.rule);
});
test('Private practice replay uses its own copy and never enters a team record',()=>{
  const team=createTeam(),vault=createVault();
  const run={level:'hard',seed:17,actions:[{tool:'read_terms'}],pin:team.pin()};
  const original=structuredClone(run),snapshot=team.view();
  const saved=vault.save(run);
  run.actions.length=0;
  vault.read(saved.id).pin.version=99;
  assert.deepEqual(vault.read(saved.id),original);
  assert.deepEqual(team.view(),snapshot);
  assert.equal(createVault().list().length,0);
  assert.equal(vault.list()[0].turns,1);
  vault.remove(saved.id);
  assert.throws(()=>vault.read(saved.id));
  assert.deepEqual(vault.list(),[]);
});
test('HTTP serves the desk, sends only public state and rejects invalid replays',async t=>{
  const server=makeServer().listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>server.close());
  const base='http://127.0.0.1:'+server.address().port;
  for(const asset of ['','lab.js','room.js','team-state.js','lab.css','room.css','llms.txt','agent.json']){
    const res=await fetch(base+'/'+asset);
    assert.equal(res.status,200,asset);
    assert.match(res.headers.get('cache-control'),/no-store/);
    assert.ok((await res.text()).length>100);
  }
  assert.equal((await fetch(base+'/package.json')).status,404);
  const post=(body,type='application/json')=>fetch(base+'/api/lab',{
    method:'POST',headers:{'Content-Type':type},body:JSON.stringify(body)
  });
  const task={level:'hard',seed:17,actions:[]};
  const start=await (await post(task)).json();
  assert.equal(start.observation.terms,null);
  assert.equal(start.observation.report,null);
  assert.deepEqual(start.checks,[]);
  const forged=await (await post({...task,actions:[{tool:'read_terms',score:100}]})).json();
  assert.equal(forged.status,'blocked');
  assert.equal(forged.score,0);
  assert.equal((await post({...task,pin:{version:7}})).status,400);
  assert.equal((await post({...task,actions:[{tool:'claim_done'},{tool:'send'}]})).status,400);
  assert.equal((await post(task,'text/plain')).status,415);
  assert.equal((await post('a'.repeat(13000))).status,413);
  const compare=await (await post({level:'hard',seed:17,compare:true})).json();
  for (const run of compare.runs) {
    assert.equal(run.spans.length,run.turn+1);
    assert.equal(new Set(run.spans.map(s=>s.traceId)).size,1);
    assert.equal(run.privacy.checked,!!run.message);
  }
  assert.deepEqual(compare.runs.map(r=>r.status),['passed','expired','blocked']);
});
