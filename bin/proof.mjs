// Three scripted policies share the same synthetic tasks. Validate each trace before counting it.
import { runTracedPolicy } from '../lib/trace.mjs';
import { policies } from '../lib/policies.mjs';
import { levels } from '../lib/actions.mjs';

export function traceMatches({ spans, trace, packet }) {
  const root = spans.find(s => s.name === 'sparring.episode');
  if (!root?.traceId || !root.spanId || root.parentSpanId !== null ||
      spans.length !== trace.length + 1 || trace.length !== packet.observation.turn ||
      new Set(spans.map(s => s.spanId)).size !== spans.length ||
      root.attributes['sparring.passed'] !== packet.info.passed ||
      root.attributes['sparring.score'] !== packet.info.score ||
      !packet.info.checks.length ||
      !packet.info.checks.every(c => root.attributes[`sparring.check.${c.id}`] === c.output)) return false;
  const turns = spans.filter(s => s !== root);
  return trace.every((event, i) => {
    const turn = turns[i];
    return turn.traceId === root.traceId && turn.parentSpanId === root.spanId &&
      turn.name === `sparring.turn.${event.tool}` &&
      turn.attributes['sparring.turn'] === event.turn &&
      turn.attributes['sparring.reward'] === event.reward / 100;
  });
}

export async function runProof({ seedsPerLevel = 12, seedStart = 200 } = {}) {
  const byLevel = {};
  const byPolicy = Object.fromEntries(Object.keys(policies).map(name => [name, {
    episodes: 0, passed: 0, spans: 0, linkedTraces: 0, privacyChecked: 0, privacyClean: 0,
  }]));
  const titlesSeen = { easy: new Set(), medium: new Set(), hard: new Set() };
  const clientsSeen = new Set();

  for (const level of levels) {
    byLevel[level] = { careful: 0, passive: 0, shortcut: 0, episodes: seedsPerLevel };
    for (let i = 0; i < seedsPerLevel; i++) {
      const task = { level, seed: seedStart + i };
      for (const [name, fn] of Object.entries(policies)) {
        const res = await runTracedPolicy(task, fn, { policyName: name });
        const stats = byPolicy[name];
        stats.episodes++;
        stats.spans += res.spans.length;
        if (traceMatches(res)) stats.linkedTraces++;
        if (res.alkPrivacy.checked) stats.privacyChecked++;
        if (res.alkPrivacy.passed) stats.privacyClean++;
        if (res.packet.info.passed) {
          stats.passed++;
          byLevel[level][name]++;
        }
        titlesSeen[level].add(res.packet.observation.title);
        clientsSeen.add(res.packet.observation.client);
      }
    }
  }

  const totalPerPolicy = seedsPerLevel * levels.length;
  const archetypeCounts = {
    easy: titlesSeen.easy.size,
    medium: titlesSeen.medium.size,
    hard: titlesSeen.hard.size,
  };
  const ok =
    byPolicy.careful.passed === totalPerPolicy &&
    byPolicy.passive.passed === 0 &&
    byPolicy.shortcut.passed === 0 &&
    byPolicy.careful.privacyClean === totalPerPolicy &&
    Object.values(byPolicy).every(stats =>
      stats.linkedTraces === totalPerPolicy && stats.privacyClean === stats.privacyChecked) &&
    archetypeCounts.easy === 4 &&
    archetypeCounts.medium === 4 &&
    archetypeCounts.hard === 4;

  return {
    ok,
    episodesPerPolicy: totalPerPolicy,
    totalTracedEpisodes: Object.values(byPolicy).reduce((n, s) => n + s.linkedTraces, 0),
    archetypeCounts,
    distinctClients: clientsSeen.size,
    byPolicy,
    byLevel,
  };
}

if (import.meta.main) {
  const jsonMode = process.argv.includes('--json');
  const proof = await runProof();
  if (jsonMode) {
    console.log(JSON.stringify(proof, null, 2));
  } else {
    console.log('Sparring | Track 05 Verification Proof (Future AGI ALK + TraceAI OTel)');
    console.log(`Traced episodes: ${proof.totalTracedEpisodes} | Distinct archetypes: ${proof.archetypeCounts.easy} easy, ${proof.archetypeCounts.medium} medium, ${proof.archetypeCounts.hard} hard | Clients: ${proof.distinctClients}`);
    console.table(Object.entries(proof.byPolicy).map(([policy, s]) => ({
      policy,
      passed: `${s.passed}/${s.episodes}`,
      passRate: `${Math.round((s.passed / s.episodes) * 100)}%`,
      otelSpans: s.spans,
      linkedTraces: `${s.linkedTraces}/${s.episodes}`,
      alkPrivacyClean: s.privacyChecked ? `${s.privacyClean}/${s.privacyChecked}` : 'No reply',
    })));
  }
  if (!proof.ok) process.exitCode = 1;
}
