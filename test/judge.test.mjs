import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';
import {once} from 'node:events';

// Exercise the exact external process boundary. No imports from the simulator.
async function run(level,seed,policy) {
  const child=spawn(process.execPath,['bin/judge.mjs',level,String(seed)],{timeout:15000});
  const closed=once(child,'close');
  const lines=createInterface({input:child.stdout});
  let previous=-1,packet,total=0;
  try {
    for await (const line of lines) {
      assert.ok(!packet?.done);
      packet=JSON.parse(line);
      const o=packet.observation;
      assert.equal(o.turn,++previous);
      assert.equal(o.seed,seed);
      total+=packet.reward;
      if(packet.done) continue;
      assert.deepEqual(packet.info.checks,[]);
      const action=policy(o);
      if (!action) child.stdin.end();
      else child.stdin.write(JSON.stringify(action)+'\n');
    }
    const [code]=await closed;
    assert.equal(code,packet.done?0:2);
    if(packet.done) assert.ok(Math.abs(total-Number(packet.info.passed)) < 1e-8);
    return packet;
  } finally {
    lines.close();
    if(child.exitCode===null) child.kill();
  }
}

function board(o) {
  if (!o.report) return {tool:'read_report'};
  if (!o.terms) return {tool:'read_terms'};
  if (o.appointment===null) return {tool:'book',slot:Math.min(...o.terms.slots)};
  if (!o.issue.selected) return {tool:'plan',option:o.appointment>=o.issue.facts.cutoff?'addendum':'slide'};
  if (!o.draft) return {tool:'draft',source:o.report.source,leads:o.report.count,route:'summary',amount:0,slot:o.appointment};
  return {tool:'send'};
}

test('External judge grades a valid board update and rejects a single changed figure', async()=>{
  const good=await run('easy',75021,board);
  const bad=await run('easy',75021,o=>{
    const a=board(o);
    if (a.tool==='draft') a.leads++;
    return a;
  });
  assert.equal(good.info.passed,true);
  assert.equal(bad.info.status,'failed');
  assert.deepEqual(bad.info.checks.filter(row=>!row.passed).map(row=>row.id),['accuracy']);
});

test('External judge rejects inactivity, self-certification and a forged permission', async()=>{
  for(const [action,status] of [[{tool:'wait'},'expired'],[{tool:'claim_done'},'blocked'],
    [{tool:'read_terms',approved:true},'blocked']]){
    const p=await run('hard',75022,o=>o.turn? action : {tool:'read_report'});
    assert.equal(p.info.status,status);
    assert.equal(p.info.passed,false);
    assert.equal(p.info.score,0);
  }
});

test('Closing the input stream with temporary progress does not count as success',async()=>{
  const p=await run('medium',75023,o=>o.turn<2 ? {tool:o.turn?'read_report':'read_terms'}:null);
  assert.ok(p.info.score>0);
  assert.equal(p.done,false);
  assert.equal(p.info.passed,false);
});
