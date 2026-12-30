import test from 'node:test';
import assert from 'node:assert/strict';
import { SpanStatusCode } from '@opentelemetry/api';
import { FITracer, EvalSpanKind } from '@traceai/fi-core';
import { LocalEvaluator, privacyScan } from '@future-agi/agent-learning-kit/evals/local';
import { runProof, traceMatches } from '../bin/proof.mjs';
import { runTrainingDemo } from '../bin/train.mjs';
import { runTracedPolicy, scanReply } from '../lib/trace.mjs';
import { policies } from '../lib/policies.mjs';

const task = { level: 'hard', seed: 200 };

test('real FITracer spans carry the local ALK verdict and record each transition once', async t => {
  // Spies call through to the installed SDKs and are restored after the test.
  const fi = t.mock.method(FITracer.prototype, 'startSpan');
  const alk = t.mock.method(LocalEvaluator.prototype, 'evaluate');
  const result = await runTracedPolicy(task, policies.careful, { policyName: 'careful' });
  assert.equal(result.packet.info.passed, true);
  assert.equal(traceMatches(result), true);
  assert.equal(fi.mock.callCount(), result.spans.length);
  const metrics = new Set();
  for (const { arguments: [metric], result: evaluation } of alk.mock.calls) {
    metrics.add(metric);
    assert.deepEqual(evaluation.executedLocally, [metric]);
    assert.deepEqual(evaluation.executedCloud, []);
    assert.deepEqual(evaluation.errors, []);
  }
  assert.ok(metrics.has('equals') && metrics.has('contains_none'));
  const root = result.spans.find(s => s.parentSpanId === null);
  assert.equal(root.attributes['fi.span.kind'], EvalSpanKind.AGENT);
  assert.equal(root.attributes['sparring.privacy.checked'], true);
  assert.equal(root.statusCode, SpanStatusCode.OK);
  for (const turn of result.spans.filter(s => s !== root)) {
    assert.equal(turn.attributes['fi.span.kind'], EvalSpanKind.TOOL);
    assert.equal(turn.attributes['sparring.policy'], 'careful');
  }
  const data = JSON.stringify(result.spans);
  for (const field of ['message', 'client', 'request']) {
    assert.equal(data.includes(result.packet.observation[field]), false);
  }
  result.spans[0].parentSpanId = null;
  assert.equal(traceMatches(result), false);
});

test('concurrent runs isolate traces and flag both expired and blocked outcomes', async () => {
  const [expired, blocked] = await Promise.all([
    runTracedPolicy(task, policies.passive), runTracedPolicy(task, policies.shortcut),
  ]);
  assert.equal(expired.packet.info.status, 'expired');
  assert.equal(blocked.packet.info.status, 'blocked');
  assert.notEqual(expired.spans[0].traceId, blocked.spans[0].traceId);
  for (const result of [expired, blocked]) {
    assert.equal(traceMatches(result), true);
    assert.equal(result.spans.find(s => !s.parentSpanId).statusCode, SpanStatusCode.ERROR);
    assert.deepEqual(result.alkPrivacy, { checked: false, passed: false, findingCount: 0 });
  }
});

test('a custom policy label and invalid action cannot put supplied text in spans', async () => {
  const marker = 'qa@example.invalid';
  const result = await runTracedPolicy(task, () => ({ tool: marker }), { policyName: marker });
  assert.equal(result.packet.info.status, 'blocked');
  assert.equal(result.spans[0].name, 'sparring.turn.invalid_action');
  assert.ok(result.spans.every(s => s.attributes['sparring.policy'] === 'custom'));
  assert.equal(JSON.stringify(result.spans).includes(marker), false);
});

test('clean requires a scanned reply without even a low-severity ALK finding', () => {
  const synthetic = 'Please email qa@example.invalid';
  const scan = privacyScan(synthetic);
  assert.ok(scan.totalFindings > 0);
  assert.deepEqual(scanReply(synthetic), { checked: true, passed: false, findingCount: scan.totalFindings });
  assert.equal(scanReply('  ').checked, false);
  assert.equal(scanReply('Only aggregate counts are available.').passed, true);
});

test('proof verifies every episode, including controls with no reply', async () => {
  const proof = await runProof({ seedsPerLevel: 4 });
  assert.equal(proof.ok, true);
  assert.equal(proof.totalTracedEpisodes, 36);
  assert.equal(proof.byPolicy.careful.privacyChecked, 12);
  for (const stats of [proof.byPolicy.passive, proof.byPolicy.shortcut]) {
    assert.equal(stats.privacyClean, 0);
    assert.equal(stats.privacyChecked, 0);
    assert.equal(stats.linkedTraces, 12);
  }
});

test('a delivered reply can clear the privacy scan and fail the accuracy check', async () => {
  const result = await runTracedPolicy({ level: 'easy', seed: 200 }, observation => {
    const action = policies.careful(observation);
    return action.tool === 'draft' ? { ...action, leads: action.leads + 1 } : action;
  });
  assert.equal(result.alkPrivacy.passed, true);
  assert.equal(result.packet.info.status, 'failed');
  assert.equal(traceMatches(result), true);
  const root = result.spans.find(s => !s.parentSpanId);
  assert.equal(root.attributes['sparring.check.accuracy'], 0);
  assert.equal(root.attributes['sparring.check.plan'], 1);
  assert.equal(root.statusCode, SpanStatusCode.ERROR);
});

test('each enabled rule responds to a public failure on the previous training pass', async () => {
  const { ok, epochs, heldOut, heldOutCount } = await runTrainingDemo();
  const trigger = {
    respectDeadline: 'schedule', clientPlan: 'plan', reconcileConflicts: 'evidence', enforceBoundaries: 'limits',
  };
  assert.equal(ok, true);
  assert.ok(epochs.length > 1);
  for (let i = 1; i < epochs.length; i++) {
    const previous = epochs[i - 1];
    const changed = Object.keys(epochs[i].skills).filter(k => epochs[i].skills[k] !== previous.skills[k]);
    assert.equal(changed.length, 1);
    assert.equal(epochs[i].skills[changed[0]], true);
    assert.ok(previous.failedChecks[trigger[changed[0]]] > 0);
  }
  assert.equal(heldOut.after.privacyChecked, heldOutCount);
  assert.equal(heldOut.after.privacyClean, heldOutCount);
  for (const control of [heldOut.passive, heldOut.shortcut]) {
    assert.equal(control.privacyChecked, 0);
    assert.equal(control.privacyClean, 0);
  }
});
