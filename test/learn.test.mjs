import test from 'node:test';
import assert from 'node:assert/strict';
import {learner,experiment} from '../bin/learn.mjs';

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
