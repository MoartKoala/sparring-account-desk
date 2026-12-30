import {getTask} from './args.mjs';
import {evaluateRequest} from '../lib/service.mjs';
const task=getTask(process.argv.slice(2));
const runs=(await evaluateRequest({...task,compare:true})).runs;
console.log('Sparring | '+task.level+' | seed '+task.seed);
console.log(runs[0].client+' · '+runs[0].title);
console.table(runs.map(r=>({policy:r.policy,turns:r.turn,result:r.status,points:r.score})));
for (const r of runs) {
  console.log(r.label+' • '+r.reason);
  if (r.message) console.log(r.message);
}
if (!runs.every(r=>r.passed===(r.policy==='careful'))) process.exitCode=1;
