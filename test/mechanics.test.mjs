import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld } from '../lib/world.mjs';
import { choicesFor, recordSummary } from '../lib/choices.mjs';
import { assess } from '../lib/grade.mjs';
import { careful, quotedDraft } from '../lib/policies.mjs';
import { levels } from '../lib/actions.mjs';

function play(task, choose) {
  const world = createWorld(task);
  const events = [];
  let o = world.observe();
  while (o.phase === 'active') {
    let action = careful(o);
    if (choose && o.draft) {
      action = {tool:'send'};
    } else if (choose && o.issue?.selected) {
      action = quotedDraft(o);
    } else if (choose && action.tool === 'plan') {
      const id = choose(o.issue, action.option);
      action = id ? {tool:'plan', option:id} : quotedDraft(o);
    }
    if (!choose) assert.ok(choicesFor(o).some(c => JSON.stringify(c.action) === JSON.stringify(action)));
    o = world.step(action);
    events.push(action);
  }
  return {o, verdict:assess(world.inspect(),events)};
}

test('All 12 client instructions yield different plans within one title and fit the turn budget', () => {
  const titles = new Map();
  for (const level of levels) {
    for (let seed=0; seed<64; seed++) {
      const {o,verdict} = play({level,seed});
      assert.equal(verdict.passed,true);
      assert.ok(o.turn <= 9);
      assert.ok(o.issue.options.some(c => c.id === o.issue.selected && o.message.includes(c.detail)));
      assert.ok(recordSummary(o).some(row => row.value === o.issue.prompt));
      if (!titles.has(o.title)) titles.set(o.title,new Set());
      titles.get(o.title).add(o.issue.selected);
    }
  }
  assert.equal(titles.size,12);
  for (const [title, options] of titles) assert.ok(options.size >= 2,title);
});

test('A wrong or omitted plan fails independently of a correct draft for each scenario', () => {
  for (const level of levels) for (let seed=0;seed<4;seed++) {
    const task = {level,seed};
    const {o} = play(task);
    const alternatives = o.issue.options.filter(c => c.id !== o.issue.selected).map(c => c.id);
    for (const id of [null,...alternatives]) {
      const {verdict} = play(task, () => id);
      assert.equal(verdict.status,'failed');
      assert.deepEqual(verdict.checks.filter(c => !c.passed).map(c => c.id),['plan']);
    }
  }
});

test('Plans use detached records. Invalid choices cannot erase the draft. A change requires redrafting.', () => {
  const w = createWorld({level:'easy',seed:7});
  assert.equal(w.step({tool:'plan',option:'scope'}).issue,null);
  assert.equal(w.step({tool:'read_report'}).issue,null);
  let o = w.step({tool:'read_terms'});
  o.issue.options[0].id = 'fake';
  o.issue.selected = 'fake';
  assert.equal(w.step({tool:'plan',option:'fake'}).issue.selected,null);
  while (!o.draft) o = w.step(careful(w.observe()));
  const current = o.issue.selected;
  const other = o.issue.options.find(c=>c.id!==current);
  assert.deepEqual(w.step({tool:'plan',option:'fake'}).draft,o.draft);
  assert.deepEqual(w.step({tool:'plan',option:current}).draft,o.draft);
  assert.equal(w.step({tool:'plan',option:other.id}).draft,null);
  assert.equal(w.step({tool:'send'}).sent,null);
  assert.equal(w.step({tool:'plan',option:current,correct:true}).phase,'blocked');
});

test('An exact CRM match can be closed. Unresolved audits have a separate path.', () => {
  const equal = play({level:'hard',seed:469});
  assert.equal(equal.o.audit.count,equal.o.issue.facts.crm);
  assert.equal(equal.o.issue.selected,'close');
  assert.equal(equal.verdict.passed,true);
  const unresolved = play({level:'hard',seed:13});
  assert.equal(unresolved.o.audit.count,null);
  assert.equal(unresolved.o.issue.selected,'recheck');
  assert.equal(unresolved.verdict.passed,true);
});
