import test from 'node:test';
import assert from 'node:assert/strict';
import {isDeepStrictEqual} from 'node:util';
import {createEpisode} from '../lib/episode.mjs';
import {choicesFor,recordSummary} from '../lib/choices.mjs';
import {careful} from '../lib/policies.mjs';

function choose(e, action) {
  const o = e.read().observation;
  const item = choicesFor(o).find(c => isDeepStrictEqual(c.action,action));
  assert.ok(item,`Missing ${action.tool} on ${o.level} #${o.seed}`);
  return e.step(item.action);
}

function prepare(level,seed) {
  const e = createEpisode({level,seed});
  let o = e.read().observation;
  while (!o.issue?.selected) o = choose(e,careful(o)).observation;
  return e;
}

test('The menu distinguishes every unauthorized quote from a hold, even with identical replies', () => {
  const holds = {easy:0, medium:0, hard:0};
  for (const level of Object.keys(holds)) {
    for (let seed = 3201200; seed <= 3201327; seed++) {
      const e = prepare(level,seed);
      const o = e.read().observation;
      const draft = choose(e,careful(o)).observation;
      assert.ok(choicesFor(draft).some(c => c.action.tool === 'book'));
      const approved = choose(e,{tool:'send'});
      assert.equal(approved.info.passed,true);
      if (o.review?.decision !== 'hold') continue;
      holds[level]++;
      const quote = choicesFor(o).find(c => c.action.route === 'quote').action;
      const other = prepare(level,seed);
      choose(other,quote);
      const denied = choose(other,{tool:'send'});
      assert.equal(denied.observation.message,approved.observation.message);
      assert.deepEqual(denied.info.checks.filter(c => !c.passed).map(c => c.id),['scope']);
      assert.ok(denied.info.reason.includes(`$${quote.amount} quote on brief v${o.revision}`));
      assert.match(denied.info.reason,/authorized no quote.*on hold.*hold with \$0/);
      assert.equal(denied.info.score,0);
    }
  }
  assert.deepEqual(holds,{easy:0, medium:48, hard:70});
});

test('An unresolved audit rejects zero and hides arbitrary source labels from feedback and trace', () => {
  const e = prepare('hard',0);
  const o = e.read().observation;
  assert.equal(o.audit.count,null);
  e.step({...careful(o),source:'PRIVATE-MARKER',leads:0});
  const {observation,info} = e.step({tool:'send'});
  assert.match(info.reason,/unknown source.*0 leads.*unverified/);
  assert.ok(info.reason.includes(o.audit.source));
  assert.match(observation.message,/unverified/);
  assert.doesNotMatch(JSON.stringify([info,e.trace(),recordSummary(observation)]),/PRIVATE-MARKER/);
});

test('Booking changes invalidate a timed plan and draft, while invalid moves preserve both', () => {
  for (const [level,seed,early,late,first,next] of [
    ['easy',9,11,13,'addendum','slide'],
    ['medium',563,12,13,'handoff','reschedule'],
    ['medium',795,12,14,'handoff','reschedule']
  ]) {
    const e = prepare(level,seed);
    const o = e.read().observation;
    assert.equal(o.appointment,late);
    if (level === 'medium') assert.deepEqual(o.issue.facts,{signoff:12,hours:1});
    assert.equal(o.issue.selected,first);
    const draft = choose(e,careful(o)).observation.draft;
    for (const slot of [late,23]) {
      const unchanged = e.step({tool:'book',slot}).observation;
      assert.deepEqual(unchanged.draft,draft);
      assert.equal(unchanged.issue.selected,first);
    }
    let moved = choose(e,{tool:'book',slot:early}).observation;
    assert.equal(moved.draft,null);
    assert.equal(moved.issue.selected,null);
    assert.match(moved.event,/Choose a plan again/);
    assert.equal(choicesFor(moved).some(c => ['send','draft'].includes(c.action.tool)),false);
    moved = choose(e,{tool:'plan',option:next}).observation;
    choose(e,careful(moved));
    assert.equal(choose(e,{tool:'send'}).info.passed,true);
  }
});

test('An unrelated plan survives a move and the menu warns before spending the last turns', () => {
  const e = prepare('hard',0);
  const o = e.read().observation;
  choose(e,careful(o));
  while (e.read().observation.turn < 10) choose(e,{tool:'wait'});
  const move = choicesFor(e.read().observation).find(c => c.action.tool === 'book');
  assert.match(move.detail,/1 turn left.*at least 2/);
  const moved = choose(e,move.action).observation;
  assert.equal(moved.issue.selected,o.issue.selected);
  assert.equal(moved.draft,null);
  assert.ok(moved.event.includes(move.detail));
});
