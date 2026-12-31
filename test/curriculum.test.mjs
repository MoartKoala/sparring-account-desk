import test from 'node:test';
import assert from 'node:assert/strict';
import {curriculum} from '../bin/curriculum.mjs';

test('Training schedules keep the same episode budget and separate equality stress tests', () => {
  const {go,results,windows}=curriculum({quick:true});
  assert.equal(go,null);
  for (const [mode,row] of Object.entries(results)) {
    const end = mode==='coverage' ? 10000 + 4*4096 : 14096;
    assert.equal(row.train,384);
    assert.equal(row.combined.overall.n,96);
    assert.equal(row.combined.overall.missed,row.B1.overall.missed+row.B2.overall.missed);
    for (const seeds of Object.values(row.selection)) {
      assert.equal(new Set(seeds).size,128);
      assert.ok(seeds.every(seed=>seed>=10000 && seed<end && seed<50000 && seed<windows.B1.start));
    }
    assert.ok(row.equality.overall.n>0);
    assert.equal(row.equality.overall.n,row.equality.equal.n);
  }
  assert.equal(results.coverage.combined.overall.missed,0);
  assert.equal(results.coverage.equality.overall.missed,0);
  assert.equal(results.coverage.extraInspected,results.coverage.screenedForSelection-384);
  assert(results.coverage.screenedForSelection>results.balanced.screenedForSelection);
  assert.equal(results.balanced.extraInspected,11904);
  assert.ok(results.balanced.contexts>results.released.contexts);
});
