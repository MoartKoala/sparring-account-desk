// A contextual bandit learns one choice per episode. All other work follows a
// fixed procedure. The learner sees the public facts and terminal return only.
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

function trial(level,seed,agent,train,misses){
  const session=createEpisode({level,seed});
  let total=0;
  function act(tool,args={}){
    const packet=session.step({tool,...args});
    total+=packet.reward;
    return packet.observation;
  }
  act('read_report');
  let o=act('read_terms');
  if(o.report.conflict) o=act('audit_report');
  const extra=o.units-o.terms.included;
  if(extra>0) o=act('request_review',{owner:o.terms.owner,extra});
  if(o.target!==null) o=act('set_limits',{privacy:'aggregates',forecast:'no_guarantee'});
  o=act('book',{slot:Math.min(...o.terms.slots)});
  const group=context(o);
  const option=agent.choose(group,o.issue.options.map(item=>item.id),train);
  act('plan',{option});
  const report=o.audit??o.report;
  const route=o.review?.decision??'summary';
  act('draft',{source:report.source,leads:report.count,route,slot:o.appointment,
    amount:route==='quote'?extra*o.terms.unitPrice:0});
  act('send');
  if(!session.read().done) throw new Error('Incomplete trial.');
  if(train) agent.update(group,option,total);
  const {info}=session.read();
  if (Math.abs(total-Number(info.passed))>1e-8) throw new Error('Return and verdict disagree.');
  if (misses && !info.passed) misses.push({level,seed,context:group,option,
    failed:info.checks.filter(check=>!check.passed).map(check=>check.id)});
  return Number(info.passed);
}
export function experiment(trainSize=128,testSize=64) {
  const fresh=learner(),adapted=learner();
  for(const level of levels) for(let i=0;i<trainSize;i++) trial(level,10000+i,adapted,true);
  const result={train:trainSize*levels.length,contexts:adapted.size(),test:testSize*levels.length,before:0,after:0,levels:{},misses:[]};
  for(const level of levels){
    let before=0,after=0;
    for(let i=0;i<testSize;i++){
      before+=trial(level,50000+i,fresh,false);
      after+=trial(level,50000+i,adapted,false,result.misses);
    }
    result.before+=before;
    result.after+=after;
    result.levels[level]={before,after,total:testSize};
  }
  return result;
}
if(import.meta.main){
  const result=experiment();
  console.log(JSON.stringify(result,null,2));
  if(result.after<=result.before) process.exitCode=1;
}
