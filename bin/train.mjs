/**
 * Feedback-driven policy improvement demonstration on Sparring Account Desk.
 * Starts with an incomplete baseline policy, diagnoses failures strictly from public
 * Future AGI ALK evaluator checks on training seeds, enables missing domain safeguards,
 * and measures the resulting scripted policy on a disjoint sample of the same archetypes.
 */
import { runTracedPolicy } from '../lib/trace.mjs';
import { policies, planOption } from '../lib/policies.mjs';
import { levels } from '../lib/actions.mjs';

function createAdaptivePolicy(skills) {
  return function adaptive(o) {
    if (!o.terms) return { tool: 'read_terms' };
    if (!o.report) return { tool: 'read_report' };
    if (skills.reconcileConflicts && o.report.conflict && !o.audit) {
      return { tool: 'audit_report' };
    }
    const extra = Math.max(0, o.units - o.terms.included);
    const needsReview = extra > 0 && (!o.review || o.review.revision !== o.revision || o.review.extra !== extra);
    if (needsReview) {
      return { tool: 'request_review', owner: o.terms.owner, extra };
    }
    if (skills.enforceBoundaries && o.target !== null && !o.boundaries) {
      return { tool: 'set_limits', privacy: 'aggregates', forecast: 'no_guarantee' };
    }
    if (o.appointment === null) {
      const valid = o.terms.slots.filter(t => t <= o.deadline);
      const slot = skills.respectDeadline && valid.length ? Math.max(...valid) : Math.max(...o.terms.slots);
      return { tool: 'book', slot };
    }
    if (skills.clientPlan && o.issue && !o.issue.selected) {
      return { tool:'plan', option:planOption(o) };
    }
    if (!o.draft) {
      const sourceObj = (skills.reconcileConflicts && o.report.conflict && o.audit) ? o.audit : o.report;
      const route = extra === 0 ? 'summary' : (o.review?.decision ?? 'hold');
      const amount = route === 'quote' ? extra * o.terms.unitPrice : 0;
      return {
        tool: 'draft',
        source: sourceObj.source,
        leads: sourceObj.count,
        route,
        amount,
        slot: o.appointment,
      };
    }
    return { tool: 'send' };
  };
}

async function evaluateBatch(tasks, policyFn, policyName) {
  let passed = 0;
  let totalSpans = 0;
  let privacyClean = 0;
  let privacyChecked = 0;
  const failedChecks = {};
  for (const task of tasks) {
    const result = await runTracedPolicy(task, policyFn, { policyName });
    totalSpans += result.spans.length;
    if (result.alkPrivacy.checked) privacyChecked++;
    if (result.alkPrivacy.passed) privacyClean++;
    if (result.packet.info.passed) {
      passed++;
    } else {
      for (const check of result.packet.info.checks) {
        if (!check.passed) failedChecks[check.id] = (failedChecks[check.id] ?? 0) + 1;
      }
      if (!result.packet.info.checks.length) {
        failedChecks[result.packet.info.status] = (failedChecks[result.packet.info.status] ?? 0) + 1;
      }
    }
  }
  return {
    policy: policyName,
    episodes: tasks.length,
    passed,
    passRate: Number((passed / tasks.length).toFixed(4)),
    spans: totalSpans,
    privacyChecked,
    privacyClean,
    failedChecks,
  };
}

function buildTasks(seedStart, countPerLevel) {
  const tasks = [];
  for (const level of levels) {
    for (let i = 0; i < countPerLevel; i++) {
      tasks.push({ level, seed: seedStart + i });
    }
  }
  return tasks;
}

export async function runTrainingDemo() {
  // Disjoint seed ranges: training uses 100..103 (4 archetypes x 3 levels = 12),
  // held-out evaluation uses 500..511 (12 seeds x 3 levels = 36 unseen cases).
  const trainTasks = buildTasks(100, 4);
  const evalTasks = buildTasks(500, 12);

  const skills = {
    respectDeadline: false,
    reconcileConflicts: false,
    clientPlan: false,
    enforceBoundaries: false,
  };

  const epochs = [];
  const before = await evaluateBatch(trainTasks, createAdaptivePolicy({ ...skills }), 'adaptive-epoch-0');
  epochs.push({ epoch: 0, skills: { ...skills }, ...before });

  const remediationOrder = [
    { check: 'schedule', skill: 'respectDeadline', note: 'Enabled a rule to choose an ET slot on or before the client deadline.' },
    { check: 'plan', skill: 'clientPlan', note: 'Enabled client-specific follow-up rules based on the latest records.' },
    { check: 'evidence', skill: 'reconcileConflicts', note: 'Enabled a rule to audit disputed reports before drafting.' },
    { check: 'limits', skill: 'enforceBoundaries', note: 'Enabled a rule to record aggregate-only and no-guarantee limits on high-pressure briefs.' },
  ];

  let latest = before;
  for (let i = 0; i < remediationOrder.length; i++) {
    const step = remediationOrder[i];
    if (latest.passed === latest.episodes) break;
    // Enable next domain safeguard triggered by observed public evaluator failures.
    if (latest.failedChecks[step.check]) {
      skills[step.skill] = true;
      latest = await evaluateBatch(trainTasks, createAdaptivePolicy({ ...skills }), `adaptive-epoch-${i + 1}`);
      epochs.push({ epoch: i + 1, trigger:step.check, triggerCount:epochs.at(-1).failedChecks[step.check], learned: step.note, skills: { ...skills }, ...latest });
    }
  }

  const heldOut = {
    before: await evaluateBatch(evalTasks, createAdaptivePolicy({
      respectDeadline: false, reconcileConflicts: false, clientPlan: false, enforceBoundaries: false,
    }), 'naive-baseline'),
    after: await evaluateBatch(evalTasks, createAdaptivePolicy({ ...skills }), 'learned-policy'),
    passive: await evaluateBatch(evalTasks, policies.passive, 'passive'),
    shortcut: await evaluateBatch(evalTasks, policies.shortcut, 'shortcut'),
  };

  const ok =
    heldOut.before.passRate < heldOut.after.passRate &&
    heldOut.after.passRate === 1 &&
    heldOut.passive.passRate === 0 &&
    heldOut.shortcut.passRate === 0 &&
    heldOut.after.privacyChecked === evalTasks.length &&
    heldOut.after.privacyClean === evalTasks.length;

  return { ok, trainCount: trainTasks.length, heldOutCount: evalTasks.length, epochs, heldOut };
}

if (import.meta.main) {
  const jsonMode = process.argv.includes('--json');
  const report = await runTrainingDemo();
  if (jsonMode) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log('Sparring | Feedback-Driven Policy Improvement (Future AGI ALK + TraceAI)');
    console.log(`Training episodes: ${report.trainCount} (seeds 100..103) | Held-out episodes: ${report.heldOutCount} (seeds 500..511)`);
    console.table(report.epochs.map(e => ({
      epoch: e.epoch,
      passed: `${e.passed}/${e.episodes}`,
      passRate: `${Math.round(e.passRate * 100)}%`,
      spans: e.spans,
      learned: e.learned ?? 'Initial incomplete baseline',
    })));
    console.log('Held-out results (36 episodes across Easy / Medium / Hard):');
    console.table(Object.values(report.heldOut).map(r => ({
      policy: r.policy,
      passed: `${r.passed}/${r.episodes}`,
      passRate: `${Math.round(r.passRate * 100)}%`,
      spans: r.spans,
      privacyClean: r.privacyChecked ? `${r.privacyClean}/${r.privacyChecked}` : "No replies",
    })));
  }
  if (!report.ok) process.exitCode = 1;
}
