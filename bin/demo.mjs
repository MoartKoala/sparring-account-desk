// Run the same brief in three isolated judge processes. No replay API or
// shared session state. Only public observations go to the decision function.
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {createInterface} from 'node:readline';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {getTask} from './args.mjs';
import {policy,trainPolicy,start,candidates} from './learn.mjs';

const judge = fileURLToPath(new URL('./judge.mjs',import.meta.url));

async function run({level,seed}, decide) {
  const child = spawn(process.execPath,[judge,level,String(seed)],{timeout:15000,stdio:['pipe','pipe','inherit']});
  const closed = once(child,'close');
  const lines = createInterface({input:child.stdout});
  let last, total = 0, peak = 0;
  const actions = [];
  try {
    for await (const line of lines) {
      assert(!last?.done);
      last = JSON.parse(line);
      const {observation:o,info,reward,done} = last;
      assert.equal(o.turn,actions.length);
      assert.equal(o.seed,seed);
      assert.equal(o.level,level);
      total += reward;
      if (done) continue;
      peak = Math.max(peak,info.score);
      const action = decide(o);
      actions.push(action);
      child.stdin.write(JSON.stringify(action)+'\n');
    }
    const [code] = await closed;
    assert.equal(code,0);
    assert(last?.done && Math.abs(total - Number(last.info.passed)) < 1e-8);
    const {passed,status,score,checks,reason} = last.info;
    const issue = last.observation.issue;
    const plan = issue?.options.find(item=>item.id === issue.selected)?.label;
    return {passed,status,score,peak,reason,actions,plan,failed:checks.filter(c=>!c.passed).map(c=>c.id)};
  } finally {
    lines.close();
    if (child.exitCode === null) child.kill();
  }
}

export async function demo(task, agent = trainPolicy()) {
  const choose = policy(agent);
  const valid = await run(task,choose);
  const idle = await run(task,()=>({tool:'wait'}));
  const altered = await run(task,o=>{
    const a = choose(o);
    if (a.tool === 'draft') a.leads = a.leads === null ? o.report.count : a.leads + 1;
    return a;
  });
  assert(valid.passed && valid.score === 100);
  assert(!idle.passed && idle.score === 0 && idle.status === 'expired');
  assert(!altered.passed && altered.score === 0 && altered.status === 'failed');
  assert.deepEqual(altered.failed,['accuracy']);
  const draft = actions => actions.find(a => a.tool === 'draft');
  const correct = draft(valid.actions).leads;
  const changed = draft(altered.actions).leads;
  assert.notEqual(correct,changed);
  const copy = structuredClone(altered.actions);
  draft(copy).leads = correct;
  assert.deepEqual(copy,valid.actions);
  return {valid,idle,altered,correct,changed};
}

if (import.meta.main) {
  const task = getTask(process.argv.slice(2));
  console.log('Sparring  |  '+task.level+'  |  Seed '+task.seed);
  if (task.seed >= start && task.seed < start + 4*candidates)
    console.log('This seed is within the training pool. Use a different seed for a separate test.');
  console.log('Training one decision on synthetic briefs...');
  const agent = trainPolicy();
  console.log(agent.train+' graded episodes  |  '+agent.screened+' candidates screened  |  '+agent.contexts+' contexts');
  const {valid,idle,altered,correct,changed} = await demo(task,agent);
  console.log('Learned choice: '+valid.plan);
  console.table([['Trained plan',valid],['No action',idle],['False count',altered]].map(([run,r])=>({
    run,turns:r.actions.length,progress:r.peak,final:r.score,verdict:r.status
  })));
  console.log('Only the lead count changed. Record: '+(correct ?? 'unverified')+'. Submitted: '+changed+'.');
  console.log('Failed check: '+altered.failed.join(', ')+'. '+altered.reason);
}
