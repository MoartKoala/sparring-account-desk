// Compare training schedules for the single follow-up choice in learn.mjs.
import assert from 'node:assert/strict';
import {parseArgs} from 'node:util';
import {levels} from '../lib/actions.mjs';
import {createEpisode} from '../lib/episode.mjs';
import {quotedDraft} from '../lib/policies.mjs';
import {createWorld} from '../lib/world.mjs';
import {context, learner} from './learn.mjs';

const modes = ['released', 'spread', 'balanced'];
const start = 10000, candidates = 4096, perLevel = 128;
const equality = tag => tag.endsWith('/0');
const range = n => Array.from({length:n}, (_,i) => i);

// Keep the released action order and earliest appointment for every policy.
// Screening stops here, before any follow-up or grading.
function prepare(act) {
  act({tool:'read_report'});
  let o = act({tool:'read_terms'});
  if (o.report.conflict) o = act({tool:'audit_report'});
  const extra = o.units - o.terms.included;
  if (extra > 0) o = act({tool:'request_review',owner:o.terms.owner,extra});
  if (o.target !== null) o = act({tool:'set_limits',privacy:'aggregates',forecast:'no_guarantee'});
  return act({tool:'book',slot:Math.min(...o.terms.slots)});
}

function screen(task) {
  const world = createWorld(task);
  return context(prepare(action => world.step(action)));
}

function select(level) {
  const buckets = new Map();
  for (let seed = start; seed < start + candidates; seed++) {
    const tag = screen({level,seed});
    if (!buckets.has(tag)) buckets.set(tag, []);
    buckets.get(tag).push(seed);
  }
  const balanced = [];
  for (let round = 0; balanced.length < perLevel; round++) {
    for (const seeds of buckets.values()) {
      if (round < seeds.length) balanced.push(seeds[round]);
      if (balanced.length === perLevel) break;
    }
  }
  return {
    released:range(perLevel).map(i => start + i),
    spread:range(perLevel).map(i => start + (31*i + 17) % candidates),
    balanced
  };
}

function trial(task, agent, train) {
  const session = createEpisode(task);
  let total = 0;
  function act(action) {
    const step = session.step(action);
    total += step.reward;
    return step.observation;
  }
  const o = prepare(act);
  const tag = context(o);
  const option = agent.choose(tag, o.issue.options.map(item => item.id), train);
  act({tool:'plan',option});
  act(quotedDraft(o));
  act({tool:'send'});
  const {done,info} = session.read();
  assert(done && Math.abs(total - Number(info.passed)) < 1e-8, 'Invalid terminal return');
  if (!info.passed) {
    assert.deepEqual(info.checks.filter(c => !c.passed).map(c => c.id), ['plan']);
  }
  if (train) agent.update(tag, option, total);
  return {tag,option,passed:info.passed};
}

function tally() {
  return {n:0,passed:0,missed:0};
}

function batch() {
  return {overall:tally(),equal:tally(),other:tally(),unseen:tally(),level:{},context:{},misses:[]};
}

function record(row, task, {tag,option,passed}, training) {
  const samples = training[tag] ?? 0;
  const groups = [row.overall, equality(tag) ? row.equal : row.other,
    row.level[task.level] ??= tally(), row.context[tag] ??= tally()];
  if (!samples) groups.push(row.unseen);
  for (const group of groups) {
    group.n++;
    group.passed += Number(passed);
    group.missed += Number(!passed);
  }
  if (!passed) row.misses.push({...task,context:tag,option,samples,failed:['plan']});
}

export function curriculum({quick = false} = {}) {
  const n = quick ? 16 : 512;
  const windows = {B1:{start:931200,n},B2:{start:1718400,n},equality:{start:2182400,n:quick ? 128 : 4096}};
  const schedules = Object.fromEntries(levels.map(level => [level,select(level)]));
  const results = {};
  for (const mode of modes) {
    const agent = learner();
    const training = {}, selection = {};
    for (const level of levels) {
      const seeds = schedules[level][mode];
      assert.equal(new Set(seeds).size, perLevel);
      selection[level] = seeds;
      for (const seed of seeds) {
        const {tag} = trial({level,seed}, agent, true);
        training[tag] = (training[tag] ?? 0) + 1;
      }
    }
    const screened = mode === 'balanced' ? candidates * levels.length : 0;
    const train = perLevel * levels.length;
    results[mode] = {
      train,contexts:agent.size(),screenedForSelection:screened,extraInspected:screened ? screened - train : 0,
      training,selection,combined:batch()
    };
    // Evaluation has no access to update().
    for (const [name,window] of Object.entries(windows)) {
      const row = batch();
      results[mode][name] = row;
      for (const level of levels) {
        for (let seed = window.start; seed < window.start + window.n; seed++) {
          const task = {level,seed};
          if (name === 'equality' && !equality(screen(task))) continue;
          const outcome = trial(task, {choose:agent.choose}, false);
          record(row,task,outcome,training);
          if (name !== 'equality') record(results[mode].combined,task,outcome,training);
        }
      }
      if (name === 'equality') assert.equal(row.other.n, 0);
      else assert.equal(row.overall.n, levels.length * window.n);
    }
    assert.equal(agent.size(), results[mode].contexts);
  }
  const {released,balanced} = results;
  const go = quick ? null : Object.keys(windows).every(key =>
    balanced[key].overall.missed < released[key].overall.missed &&
    balanced[key].other.missed <= released[key].other.missed);
  return {quick,windows,stressScreensPerMode:windows.equality.n * levels.length,go,results};
}

if (import.meta.main) {
  const {values} = parseArgs({options:{quick:{type:'boolean'},json:{type:'boolean'}}});
  const report = curriculum(values);
  if (values.json) console.log(JSON.stringify(report,null,2));
  else {
    console.log(report.quick ? 'Smoke test only' : 'Full comparison', '· misses / tasks · earliest appointment');
    const rate = row => row.missed + '/' + row.n;
    console.table(Object.entries(report.results).map(([mode,r]) => ({
      mode,train:r.train,contexts:r.contexts,screened:r.screenedForSelection,extra:r.extraInspected,
      B1:rate(r.B1.overall),B2:rate(r.B2.overall),combined:rate(r.combined.overall),
      equal:rate(r.combined.equal),other:rate(r.combined.other),unseen:rate(r.combined.unseen),
      stress:rate(r.equality.overall)
    })));
    console.log('Stress is separate. Prefixes screened per policy for stress:',report.stressScreensPerMode);
    if (!report.quick) console.log('Balanced meets the follow-up criterion against released:',report.go);
    console.log('Use --json for all misses, selected seeds and context counts.');
  }
}
