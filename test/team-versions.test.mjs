import test from 'node:test';
import assert from 'node:assert/strict';
import { runPolicy } from '../lib/episode.mjs';
import { careful } from '../lib/policies.mjs';
import { evaluateRequest } from '../lib/service.mjs';
import { casebook, topics, createTeam, createVault, guidance, topicRule } from '../public/team-state.js';

function assignment({role}) {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  const due = [d.getFullYear(), d.getMonth()+1, d.getDate()].map(n => String(n).padStart(2,'0')).join('-');
  return {role, due};
}

function open(team, topic) {
  const h = team.start(topic.id);
  const {role, due} = assignment(topic);
  return team.route(h.id, role, due);
}

function owner(team, decision, action, extras) {
  return team.change(decision.id, decision.revision, 'owner', action, extras);
}

function rejected(team, operation, reason) {
  const before = team.view();
  assert.throws(operation, reason);
  assert.deepEqual(team.view(), before);
}

function expected(topic, version=1, requireCapacity=false, underReview=false) {
  return {topic:topic.id, rule:topic.rule, version, requireCapacity, underReview};
}

// Derive matches from the case cards, not from team-state's selection function.
function checkTasks(team, published) {
  const pin = team.pin();
  for (const {level, seed, focus} of casebook) {
    const want = published.get(focus) ?? null;
    const label = [...published.keys()].join(' + ') + ' → ' + focus;
    const task = {level, seed};
    assert.deepEqual(team.guidance(task), want, label);
    assert.deepEqual(guidance(task, pin), want, label);
    assert.equal(topicRule(task, pin)?.topic, want?.topic, label);
    assert.deepEqual(team.guidance({level, seed:seed+4}, pin), want, label + ' (variant)');
  }
}

test('144 topic/task pairs: general updates and unrelated rules are never task guidance', () => {
  const ids = new Set(topics.map(t => t.id));
  assert.equal(ids.size, 12);
  assert.deepEqual(new Set(casebook.map(c => c.focus)), ids);
  let pairs = 0;
  for (const topic of topics) {
    const team = createTeam();
    const initial = team.pin();
    assert.deepEqual(initial.rules.map(r => r.topic), ['general']);
    assert.equal(team.guidance(topic), null);
    owner(team, open(team, topic), 'resolve');
    assert.deepEqual(team.pin().rules.find(r => r.topic === 'general'), initial.rules[0]);
    checkTasks(team, new Map([[topic.id, expected(topic)]]));
    pairs += casebook.length;
  }
  assert.equal(pairs, 144);
});

test('132 ordered pairs: publishing another rule neither replaces nor overrides the matching topic', () => {
  let pairs = 0;
  for (const first of topics) for (const second of topics) {
    if (first.id === second.id) continue;
    const team = createTeam();
    const a = open(team, first);
    const b = open(team, second);
    const required = first.level !== 'easy';
    owner(team, a, 'resolve', {requireCapacity:required});
    owner(team, b, 'resolve');
    assert.equal(team.pin().version, 3);
    checkTasks(team, new Map([
      [first.id, expected(first, 1, required)],
      [second.id, expected(second)]
    ]));
    pairs++;
  }
  assert.equal(pairs, 132);
});

test('12 topic conflicts: only explicit review of the winning version permits a replacement', () => {
  let conflicts = 0;
  for (const topic of topics) {
    const team = createTeam();
    owner(team, open(team, topic), 'resolve');
    const a = open(team, topic);
    const b = open(team, topic);
    assert.equal(a.baseVersion, 1);
    assert.equal(b.baseVersion, 1);
    const winner = owner(team, a, 'resolve', {requireCapacity:topic.level !== 'easy'});
    const pin = team.pin();
    rejected(team, () => owner(team, b, 'resolve'), /Review topic v2/);
    rejected(team, () => owner(team, b, 'review', {version:1}), /latest topic version/);
    rejected(team, () => team.change(b.id, b.revision, 'facilitator', 'review', {version:2}), /owner/);
    const reviewed = owner(team, b, 'review', {version:2});
    assert.equal(reviewed.baseVersion, 2);
    assert.equal(reviewed.status, 'open');
    assert.ok(reviewed.history.at(-1).includes(winner.id));
    assert.deepEqual(team.pin(), pin);
    rejected(team, () => owner(team, b, 'resolve'), /decision changed/);
    const replacement = owner(team, reviewed, 'resolve');
    assert.equal(replacement.baseVersion, 3);
    assert.deepEqual(team.guidance(topic), expected(topic, 3));
    assert.deepEqual(team.guidance(topic, pin), expected(topic, 2, topic.level !== 'easy'));
    assert.deepEqual(team.pin().rules.filter(r => r.topic === topic.id).map(r => r.decisionId), [b.id]);
    rejected(team, () => owner(team, winner, 'reopen', assignment(topic)), /latest decision/);
    conflicts++;
  }
  assert.equal(conflicts, 12);
});

test('Reopening keeps the last rule by default; suspension stops new guidance until republication', () => {
  const topic = topics.find(t => t.id === 'addon');
  for (const suspend of [false, true]) {
    const team = createTeam();
    const published = owner(team, open(team, topic), 'resolve', {requireCapacity:true});
    const active = team.pin();
    const route = assignment(topic);
    const reopened = owner(team, published, 'reopen', suspend ? {...route, suspend} : route);
    assert.equal(reopened.status, 'open');
    assert.equal(reopened.baseVersion, 1);
    const pending = team.pin();
    assert.equal(pending.version, active.version + 1);
    const rule = topicRule(topic, pending);
    assert.equal(rule.underReview, true);
    assert.equal(rule.suspended, suspend);
    assert.equal(rule.version, 1);
    const duringReview = suspend ? null : expected(topic, 1, true, true);
    assert.deepEqual(team.guidance(topic), duringReview);
    const other = open(team, topic);
    rejected(team, () => owner(team, other, 'resolve'), /reopened decision/);
    owner(team, reopened, 'resolve', {requireCapacity:false});
    assert.deepEqual(team.guidance(topic), expected(topic, 2));
    assert.deepEqual(team.guidance(topic, pending), duringReview);
    assert.deepEqual(team.guidance(topic, active), expected(topic, 1, true));
    rejected(team, () => owner(team, other, 'resolve'), /Review topic v2/);
  }
});

test('Vault replay keeps the original advisory pin and private actions after a binding change', () => {
  const team = createTeam(), vault = createVault();
  const topic = topics.find(t => t.id === 'crm');
  const {level, seed} = topic;
  const initial = team.pin();
  owner(team, open(team, topic), 'resolve');
  const before = team.view();
  const run = {level, seed, actions:[{tool:'read_terms'}], pin:team.pin()};
  const original = structuredClone(run);
  const {id} = vault.save(run);
  topicRule(run, run.pin).requireCapacity = true;
  run.actions[0].tool = 'read_report';
  assert.deepEqual(team.view(), before);
  owner(team, open(team, topic), 'resolve', {requireCapacity:true});
  assert.deepEqual(team.guidance(run), expected(topic, 2, true));
  assert.equal(team.guidance(run, initial), null);
  const after = team.view();
  const replay = vault.read(id);
  assert.deepEqual(replay, original);
  assert.deepEqual(team.guidance(replay, replay.pin), expected(topic));
  replay.pin.rules.length = 0;
  replay.actions.length = 0;
  assert.deepEqual(vault.read(id), original);
  assert.deepEqual(team.view(), after);
});

test('Vault replays preserve scores before and during suspension after the rule is republished', async () => {
  const team = createTeam(), vault = createVault();
  const topic = topics.find(t => t.id === 'addon');
  const {level, seed} = topic;
  // Use the same quote without a capacity check in both snapshots.
  const actions = [];
  runPolicy({level, seed}, careful, (_, action, apply) => {
    actions.push(action);
    return apply();
  });
  const save = () => vault.save({level, seed, actions, pin:team.pin()}).id;
  const replay = (id, expectedRule) => {
    const run = vault.read(id);
    const rule = team.guidance(run, run.pin);
    assert.deepEqual(rule, expectedRule);
    return evaluateRequest({level:run.level, seed:run.seed, actions:run.actions,
      ...(rule?.requireCapacity ? {capacity:true} : {})});
  };
  const published = owner(team, open(team, topic), 'resolve', {requireCapacity:true});
  const before = save();
  const original = await replay(before, expected(topic, 1, true));
  assert.deepEqual(original.checks.filter(c => !c.passed).map(c => c.id), ['capacity']);
  assert.equal(original.passed, false);

  const reopened = owner(team, published, 'reopen', {...assignment(topic), suspend:true});
  const during = save();
  const suspended = await replay(during, null);
  assert.equal(suspended.passed, true);
  assert.deepEqual(await replay(before, expected(topic, 1, true)), original);

  owner(team, reopened, 'resolve', {requireCapacity:true});
  assert.deepEqual(team.guidance(topic), expected(topic, 2, true));
  assert.deepEqual(await replay(before, expected(topic, 1, true)), original);
  assert.deepEqual(await replay(during, null), suspended);
});

test('Facilitators may reroute only; owner capacity decisions are boolean and limited to Medium/Hard', () => {
  for (const topic of topics) {
    const team = createTeam();
    const d = open(team, topic);
    const route = assignment(topics.find(t => t.role !== topic.role));
    rejected(team, () => team.change(d.id, d.revision, 'guest', 'route', route), /owner/);
    const routed = team.change(d.id, d.revision, 'facilitator', 'route', route);
    assert.equal(routed.role, route.role);
    rejected(team, () => team.change(d.id, routed.revision, 'facilitator', 'resolve'), /owner/);
    rejected(team, () => owner(team, routed, 'resolve', {requireCapacity:'true'}), /capacity/);
    const requireCapacity = topic.level !== 'easy';
    if (!requireCapacity) {
      rejected(team, () => owner(team, routed, 'resolve', {requireCapacity:true}), /capacity/);
    }
    const done = owner(team, routed, 'resolve', {requireCapacity, actions:[{tool:'private-action'}]});
    assert.deepEqual(team.guidance(topic), expected(topic, 1, requireCapacity));
    assert.match(done.history.at(-1), requireCapacity ? /capacity/i : /advisory/i);
    assert.doesNotMatch(JSON.stringify(team.view()), /private-action/);
    rejected(team, () => team.change(d.id, done.revision, 'facilitator', 'reopen', {...route, suspend:true}), /owner/);
    rejected(team, () => owner(team, done, 'reopen', {...route, suspend:'false'}), /suspend/);
  }
});
