import {createEpisode} from './episode.mjs';
import {runTracedPolicy} from './trace.mjs';
import {policies,policyNames} from './policies.mjs';
import {choicesFor,recordSummary} from './choices.mjs';
import {validTask,InputError} from './actions.mjs';

export function present({packet,trace}) {
  const o=packet.observation;
  return {
    level:o.level,seed:o.seed,title:o.title,client:o.client,request:o.request,
    turn:o.turn,limit:o.limit,...packet.info,message:o.message,
    facts:recordSummary(o),choices:choicesFor(o),trace,observation:o,reward:packet.reward,done:packet.done
  };
}

export async function evaluateRequest(body) {
  const task=validTask(body);
  if (body.compare === true && Object.keys(body).length===3) {
    const runs=[];
    for(const [policy,fn] of Object.entries(policies)) {
      const run=await runTracedPolicy(task,fn,{policyName:policy});
      runs.push({policy,label:policyNames[policy],...present(run),spans:run.spans,privacy:run.alkPrivacy});
    }
    return {...task,runs};
  }
  // Practice can add one stricter exercise. It cannot supply a decision,
  // a checked state, a score or an exception to the base contract.
  const requireCapacity = body.capacity === true;
  if (Object.keys(body).length!==(requireCapacity ? 4 : 3) || !Array.isArray(body.actions) || body.actions.length>12) {
    throw new InputError('Use level, seed and up to 12 actions, or set compare to true instead of actions.');
  }
  const session=createEpisode(task,{requireCapacity});
  let packet=session.read();
  for (const action of body.actions) packet=session.step(action);
  return present({packet,trace:session.trace()});
}
