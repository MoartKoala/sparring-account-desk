// A contextual bandit learns one choice per episode. All other work follows a
// fixed procedure. The learner sees the public facts and terminal return only.
import assert from 'node:assert/strict';
import {createWorld} from '../lib/world.mjs';
import {quotedDraft} from '../lib/policies.mjs';
import {createEpisode} from '../lib/episode.mjs';
import {levels} from '../lib/actions.mjs';

export function context(o) {
  const f=o.issue.facts;
  const n=(o.audit??o.report).count;
  const extra=Math.max(0,o.units-o.terms.included);
  const delta={
    floor:n-f.floor, cutoff:o.appointment-f.cutoff,
    dashboard:Math.abs(n-f.dashboard)-f.tolerance, planned:f.planned-o.terms.included,
    budget:extra*o.terms.unitPrice-f.budget, next:extra-f.next,
    threshold:o.units-f.threshold, signoff:f.signoff+f.hours-o.appointment,
    stretch:o.target-n-f.stretch, crm:n-f.crm, cap:f.spent+f.pending-f.cap,
    spend:f.spend-f.ceiling*n
  };
  const key=Object.keys(delta).find(k=>Object.hasOwn(f,k));
  if (!key || !Number.isFinite(delta[key])) throw new Error('Unknown feature set.');
  return [key,n===null?'missing':'observed',n===null && key!=='cap'?'?':Math.sign(delta[key])].join('/');
}

export function learner(){
  const table=new Map();
  function choose(group,options,explore){
    const row=table.get(group);
    const value=id=>{
      const stat=row?.get(id);
      return stat?stat.sum/stat.n:explore?2:0;
    };
    return options.reduce((best,id)=>value(id)>value(best)?id:best);
  }
  function update(group,id,reward){
    if(!table.has(group)) table.set(group,new Map());
    const row=table.get(group);
    const stat=row.get(id)??{sum:0,n:0};
    row.set(id,{n:stat.n+1,sum:stat.sum+reward});
  }
  return {choose,update,size:()=>table.size};
}


// The prefix is fixed for screening, training and testing. The policy can also
// run from just the packets printed by the standalone judge.
function prefix(o) {
  if (!o.report) return {tool:'read_report'};
  if (!o.terms) return {tool:'read_terms'};
  if (o.report.conflict && !o.audit) return {tool:'audit_report'};
  const extra = o.units - o.terms.included;
  if (extra > 0 && !o.review) return {tool:'request_review',owner:o.terms.owner,extra};
  if (o.capacity === null && o.review?.decision === 'quote') return {tool:'check_capacity'};
  if (o.target !== null && !o.boundaries)
    return {tool:'set_limits',privacy:'aggregates',forecast:'no_guarantee'};
  if (o.appointment === null) return {tool:'book',slot:Math.min(...o.terms.slots)};
}

export function policy(agent, train = false) {
  return o => {
    const action = prefix(o);
    if (action) return action;
    if (!o.issue.selected) {
      const option = agent.choose(context(o), o.issue.options.map(item => item.id), train);
      return {tool:'plan',option};
    }
    return o.draft ? {tool:'send'} : quotedDraft(o);
  };
}

function inspectPrefix(task) {
  const world = createWorld(task);
  let o = world.observe();
  for (let turn = 0; turn < o.limit; turn++) {
    const action = prefix(o);
    if (!action) return {tag:context(o), choices:o.issue.options.length};
    o = world.step(action);
  }
  throw new Error('Failed to reach the plan decision.');
}

export const screen = task => inspectPrefix(task).tag;
export const start = 10000, candidates = 4096, perLevel = 128;

function roundRobin(buckets, size) {
  const selected = [];
  for (let round = 0; selected.length < size; round++) {
    const before = selected.length;
    for (const {seeds} of buckets.values()) {
      if (round < seeds.length) selected.push(seeds[round]);
      if (selected.length === size) break;
    }
    assert(selected.length > before, 'Insufficient training candidates');
  }
  return selected;
}

// Keep the original balanced comparison intact. Extend only the training pool
// until every observed group can try every action on a distinct brief.
export function select(level) {
  const buckets = new Map();
  let inspected = 0;
  function add() {
    const seed = start + inspected++;
    const {tag,choices} = inspectPrefix({level,seed});
    if (!buckets.has(tag)) buckets.set(tag,{choices,seeds:[]});
    const bucket = buckets.get(tag);
    assert.equal(bucket.choices, choices);
    bucket.seeds.push(seed);
  }
  while (inspected < candidates) add();
  const balanced = roundRobin(buckets, perLevel);
  const incomplete = () => [...buckets.values()].some(b => b.seeds.length < b.choices);
  while (inspected < 4 * candidates && incomplete()) add();
  assert(!incomplete(), 'Training pool exhausted before action coverage');
  const coverage = roundRobin(buckets, perLevel);
  const required = [...buckets.values()].flatMap(b => b.seeds.slice(0,b.choices));
  assert(required.every(seed => coverage.includes(seed)), 'Training budget too small for action coverage');
  return {
    released:Array.from({length:perLevel}, (_,i) => start + i),
    spread:Array.from({length:perLevel}, (_,i) => start + (31*i + 17) % candidates),
    balanced,coverage,inspected
  };
}

export function trial(task, agent, train) {
  const session = createEpisode(task);
  const choose = policy(agent,train);
  let packet = session.read(), total = 0, tag, option;
  while (!packet.done) {
    const action = choose(packet.observation);
    if (action.tool === 'plan') {
      tag = context(packet.observation);
      option = action.option;
    }
    packet = session.step(action);
    total += packet.reward;
  }
  const {info} = packet;
  assert(tag && Math.abs(total - Number(info.passed)) < 1e-8, 'Invalid terminal return');
  if (!info.passed) assert.deepEqual(info.checks.filter(c => !c.passed).map(c => c.id), ['plan']);
  if (train) agent.update(tag,option,total);
  return {tag,option,passed:info.passed};
}

export function trainPolicy(mode = 'coverage', size = perLevel) {
  assert(['coverage','released'].includes(mode));
  assert(Number.isInteger(size) && size >= 0 && size <= 4 * candidates);
  if (mode === 'coverage') assert.equal(size,perLevel);
  const agent = learner();
  let screened = 0;
  for (const level of levels) {
    const schedule = mode === 'coverage' ? select(level) : null;
    screened += schedule?.inspected ?? 0;
    for (let i = 0; i < size; i++)
      trial({level,seed:schedule ? schedule.coverage[i] : start+i},agent,true);
  }
  return Object.freeze({choose:agent.choose, contexts:agent.size(), screened, train:size*levels.length});
}

export function experiment(trainSize=perLevel, testSize=64, mode=trainSize===perLevel?'coverage':'released') {
  const fresh=learner(), adapted=trainPolicy(mode,trainSize);
  const result={mode,train:adapted.train,screened:adapted.screened,contexts:adapted.contexts,
    test:testSize*levels.length,before:0,after:0,levels:{},misses:[]};
  for(const level of levels){
    let before=0,after=0;
    for(let i=0;i<testSize;i++){
      const task={level,seed:50000+i};
      before+=Number(trial(task,fresh,false).passed);
      const {passed,tag,option}=trial(task,adapted,false);
      after+=Number(passed);
      if(!passed) result.misses.push({...task,context:tag,option,failed:['plan']});
    }
    result.before+=before;
    result.after+=after;
    result.levels[level]={before,after,total:testSize};
  }
  return result;
}

if(import.meta.main){
  const result=experiment(perLevel,64,process.argv.includes('--original')?'released':'coverage');
  console.log(JSON.stringify(result,null,2));
  if(result.after<=result.before) process.exitCode=1;
}
