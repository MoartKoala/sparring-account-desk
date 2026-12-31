import test from 'node:test';
import assert from 'node:assert/strict';
import {learner,experiment,trainPolicy,trial,select,start,candidates,perLevel} from '../bin/learn.mjs';
import {demo} from '../bin/demo.mjs';


test('Only observed returns determine preferences within each context',()=>{
  const a=learner(),items=['left','right'];
  assert.equal(a.choose('low',items,false),'left');
  assert.equal(a.size(),0);
  a.update('low','left',0);
  assert.equal(a.choose('low',items,true),'right');
  a.update('low','right',1);
  assert.equal(a.choose('low',items,false),'right');
  assert.equal(a.choose('high',items,false),'left');
  assert.equal(a.size(),1);
});
test('A frozen policy improves on a disjoint set of briefs',()=>{
  const r=experiment(32,12);
  assert.equal(r.train,96);
  assert.equal(r.test,36);
  assert.ok(r.after>r.before);
});

test('Coverage screens only training prefixes and preserves the original budget',()=>{
  const schedule=select('hard');
  assert(schedule.inspected>candidates && schedule.inspected<=4*candidates);
  assert.equal(new Set(schedule.coverage).size,perLevel);
  assert(schedule.coverage.every(seed=>seed>=start && seed<start+schedule.inspected && seed<50000));
  assert(schedule.balanced.every(seed=>seed<start+candidates));
});

test('Coverage repairs the two known equality misses and passes a separate judge', async()=>{
  const agent=trainPolicy();
  assert.equal(agent.train,384);
  assert.equal(agent.update,undefined);
  for (const task of [{level:'medium',seed:50036},{level:'hard',seed:2183455}]) {
    const outcome=trial(task,agent,false);
    assert(outcome.tag.endsWith('/0'));
    assert.equal(outcome.passed,true);
  }
  const result=await demo({level:'hard',seed:17},agent);
  assert.equal(result.correct,null);
  assert.equal(result.altered.peak,40);
  assert.equal(result.altered.score,0);
  assert.deepEqual(result.altered.failed,['accuracy']);
  assert.equal(result.idle.actions.length,12);
});
