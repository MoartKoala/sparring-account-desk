import test from 'node:test';
import assert from 'node:assert/strict';
import {journey} from '../public/journey.js';

test('A correction consumes design capacity and a bad offer delays the signer review', () => {
  const good = journey(2, ['publish']);
  const missed = journey(2, ['zero']);
  assert.match(good.records[0][1], /4 of 4/);
  assert.match(missed.records[0][1], /3 of 4/);
  assert.match(missed.history[0].repair, /83/);
  const quote = journey(2, ['publish', 'quote']);
  assert.match(quote.history[1].effect, /\$460/);
  assert.match(quote.records[1][1], /11 AM/);
  const delayed = journey(2, ['zero', 'quote']);
  assert.equal(delayed.history[1].ok, false);
  assert.match(delayed.records[1][1], /3 PM/);
  assert.match(delayed.history[1].repair, /On hold/);
  assert.equal(journey(2, ['zero', 'hold']).history[1].ok, true);
  assert.equal(journey(2, ['zero', 'quote', 'review0-0']).history[2].ok, false);
  assert.equal(journey(2, ['zero', 'quote', 'review0-1']).history[2].ok, true);
  assert.deepEqual(journey(2, ['publish']),good);
});

test('Every branch has one supported choice and an actionable recovery for each miss', () => {
  const complete = new Set();
  function walk(seed, path) {
    const scene = journey(seed, path);
    assert.equal(scene.history.length,path.length);
    if (path.length === 3) {
      if (scene.history.every(item => item.ok)) complete.add(path.join('/'));
      return;
    }
    const valid = [];
    assert.equal(new Set(scene.options.map(option => option.title)).size, scene.options.length);
    for (const {id} of scene.options) {
      const next = [...path,id];
      const entry = journey(seed,next).history.at(-1);
      assert.ok(entry.effect);
      if (entry.ok) valid.push(id);
      else assert.ok(entry.repair);
      walk(seed,next);
    }
    assert.equal(valid.length,1);
    assert.ok(!['zero','start','launch','promise'].includes(valid[0]));
  }
  for (let seed = 0; seed < 12; seed++) walk(seed,[]);
  assert.equal(complete.size,12);
  assert.ok(complete.has('publish/swap/review0-0'));
  assert.ok(complete.has('pending/quote/review1-0'));
  assert.ok(complete.has('pending/hold/review0-0'));
});

test('Unknown actions, early launch and fabricated results cannot advance the journey', () => {
  for (const path of [['quote'], ['publish', 'launch'], [{id:'publish',ok:true}], ['publish','hold','review0-0','again']]) {
    assert.throws(() => journey(0,path),RangeError);
  }
  assert.throws(() => journey(-1),RangeError);
});
