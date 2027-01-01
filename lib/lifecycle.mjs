import {interpret} from './conversation.mjs';
import {direction} from './direction.mjs';
import {sceneFor,visitsFor,goodbye,phrasing} from './scenes.mjs';
import {InputError} from './actions.mjs';

const stages = ['First contact','Discovery','Pitch','Negotiation','Closing','Onboarding',
  'Account management','Crisis management','Renewal'];
const dates = ['Day 1','Day 2','Day 3','Day 4','Day 5','Day 6','Day 10','Day 14','Day 15'];
const shops = [
  ['June Coffee','Maya','coffee shop',500,'weekday mornings','weekend afternoons','a breakfast deal','a weekend tasting'],
  ['Flour & Fold','Leo','bakery',400,'weekday afternoons','weekend mornings','a tea break special','a Saturday pastry box'],
  ['Little Leaf','Nina','plant shop',600,'weekends','weekday evenings','a Saturday plant clinic','an after-work potting class']
];

function brief(seed) {
  const [shop,owner,kind,budget,first,second,one,two] = shops[seed % shops.length];
  const flip = Math.floor(seed / 3) % 2;
  const joint = Math.floor(seed / 6) % 2;
  return {variation:Math.floor(seed / shops.length),shop,owner,kind,budget,goal:flip ? second : first,other:flip ? first : second,
    campaign:flip ? two : one, mismatch:flip ? one : two, signer:joint ? 'Sam' : owner,
    verified:12 + seed % 7, target:25 + seed % 5, duplicates:2 + seed % 3};
}

// Each offer contains public dialogue and a private transition. Only the selected
// transition runs. A replay starts with a fresh account, including its evidence.
function meeting(b,s,i) {
  const {owner,kind,budget,goal,other,campaign,mismatch,signer,target}=b;
  const small=budget-100;
  const scope=s.price===small ? 'one ad' : 'two ads';
  const terms='$'+s.price+' for '+scope+' over one week';
  const targetText=b.claim??target+' visits';
  const promise=s.promise==='Open';
  const visits=visitsFor(b,s);
  const claims=visits+b.duplicates;
  const proof=visits+' verified visits';
  const say=(id,line,note,points=10,set={},end=null)=>({id,line,note,points,set,end});
  const {message,aside}=sceneFor(b,s,i);
  function scene(context,...choices) {
    if(aside) {
      const discovery=i===1;
      const note=discovery ? 'You found a constraint the owner cares about and agreed to check visits.' :
        'You kept the approved plan and postponed new work until it can be priced.';
      choices.push(say(aside.option,aside.line,note,10,discovery ? {personal:true,measured:true} : {protected:true}));
    }
    if([0,1,3,6].includes(i)) for(const c of choices) c.line=phrasing(b,s,c.id,c.line);
    return {message,aside,context,choices};
  }
  switch(i) {
    case 0:
      return scene('You run a small marketing agency. This is your first visit to a new '+kind+'.',
        say('menu',`Our two-ad package costs $${budget}. Shall I reserve it?`,
          'You used the entire budget before learning which hours need help.',0),
        say('listen','Glad you reached out! When would you most like to see more customers?',
          'You made room for the owner to describe a quiet period.',10,{listened:true}),
        say('decline','Our smallest project costs $900. Let’s talk when you can spend more.',
          'The owner looked elsewhere. A smaller trial was possible within the budget.',0,{},'lost'));
    case 1:
      return scene('The register can count one offer per visit. A click or a saved coupon may never bring anyone in.',
        say('count',s.listened ? 'Can we count offer redemptions during those quiet hours?' :
          'Which hours are quiet, and can we count redeemed offers then?',
          `You agreed to count visits on ${goal} using the register.`,10,{measured:true}),
        say('reach','Let’s use views. We can see those in real time.',
          'Views cannot tell the owner how many people walked in.',0),
        say('traffic','We can track everyone who taps the offer link.',
          'Someone can tap the link without ever visiting.',0));
    case 2:
      return scene(`Your pilot covers two ads for $${budget}. You can test a local offer for one week. ${s.measured ? 'The register will track redemptions.' : 'The owner still needs a way to measure visits.'} You have no sales history here.`,
        say('pledge',`Two ads for $${budget} promoting ${campaign}. I guarantee ${targetText} in a week. We’ll check on day 14.`,
          'The owner will plan staffing around your guarantee. A forecast needs evidence.',0,{promise:'Open',campaign}),
        say('pilot',`Try ${campaign} for a week. Two ads, $${budget}. We’ll count redeemed offers and review them on day 14.`,
          'The offer fits the quiet hours and gives the owner a way to check results.',10,{campaign,measured:true}),
        say('broad',`I’d put $${budget} into two ads for ${mismatch}. We can review the turnout on day 14.`,
          `That offer targets ${other} instead of ${goal}. You can still change the offer before signing.`,0,
          {campaign:mismatch,offTarget:true}));
    case 3:
      return scene(`Your team can deliver one ad for $${small} or two for $${budget}. Only your director can approve a discount. Both packages fit the client’s original limit.`,
        say('trim',`For $${small} we can run one ad and keep the same review date.`,
          'You lowered the price by reducing the work. The second ad stays outside the deal.',10,{price:small}),
        say('full',`Two ads cost $${budget}. Can we keep the original budget if both are essential?`,
          'The owner accepts the original price to keep both ads.',10,{price:budget}),
        say('cut',`I’ll do both for $${small}. We’ll sort out the difference internally.`,
          'The director declined the discount. Correct the offer before signing.',0,{price:small,discount:true}));
    case 4: {
      const repair=s.offTarget || s.discount;
      const reset=(s.discount ? 'I couldn’t get the discount approved. ' : '')+
        (repair ? `Can we change the plan to ${campaign}, ${terms}?` : `Let’s confirm ${campaign}, ${terms}.`);
      return scene(`${owner} can sign the contract. Confirm a one-week package, a day 14 review and separate approval before launch.`,
        say('sign',reset+' We’ll review redemptions on day 14 and wait for approval before launch.',
          (repair ? 'The owner accepted the corrected terms.' : 'The owner signed the terms.')+
          (promise ? ' Your verbal guarantee is still open.' : ''),10,
          {signed:true,offTarget:false,discount:false,campaign,measured:true}),
        say('as-is','Let’s sign the last offer exactly as it stands. We can fill in the details later.',
          repair ? 'The proposal still misses the brief or exceeds your authority. The deal fell through.' :
            'The owner agreed to the package but asked to settle the missing review details at kickoff.',
          0,{signed:!repair,reviewDue:!repair},repair ? 'lost' : null),
        say('withdraw',promise ? `I was wrong to guarantee ${targetText}. Can we sign for a trial instead? ${reset} Review on day 14, launch only after approval.` :
          'I’ll invoice the full amount now. We can agree on the work after payment.',
          promise ? 'The owner accepted the correction before hiring extra staff.' : 'The owner declined to pay without a clear agreement.',
          promise ? 10 : 0,promise ? {promise:'Corrected',signed:true,offTarget:false,discount:false,campaign,measured:true} : {},promise ? null : 'lost'));
    }
    case 5:
      return scene('The trial runs from day 7 through day 13. Only the named reviewer can approve the ads. Use anonymous totals.',
        ...[owner,'Sam'].map(name=>say('review-'+name,(s.reviewDue ? 'Let’s put day 14 on the calendar for the review. ' : '')+
          (name===owner ? 'Could you sign off on the final copy in writing? ' : 'Could Sam sign off on the final copy in writing? ')+'Daily totals are enough.',
          name===signer ? `${signer} signed off. The campaign started on time.` :
            `${signer} had to repeat the review. Two trading days were lost.`,name===signer ? 10 : 0,
          {approved:true,reviewDue:false,delayed:name!==signer})),
        say('launch','The contract is signed. I’ll publish today and send you the preview tonight.',
          'The shop stopped the campaign. A contract alone did not authorize publication.',0,{},'cancelled'));
    case 6: {
      return scene(`The signed order covers ${scope}. All production time is booked. ${s.delayed ? 'The late approval shortened the trial.' : 'The campaign is live.'}`,
        say('stretch','Yes, I’ll ask the team to make another one tonight at no charge.',
          'The team could not deliver the extra ad. The owner expects an explanation.',0,{extra:true}),
        say('scope',`We agreed on ${scope}. Let’s finish this trial and price the extra ad separately before we commit.`,
          'The owner agreed to revisit the extra work after the trial.'),
        say('swap','I’ll replace a live ad with the new one now.',
          'The shop cancelled. The replacement had no approval and the team had no capacity.',0,{},'cancelled'));
    }
    case 7: {
      const concern=promise || s.extra;
      const apology=(promise ? 'I was wrong to guarantee visits. ' : '')+
        (s.extra ? 'I’m sorry I promised an ad we couldn’t deliver. ' : '');
      return scene(`Register audit · ${claims} scans included ${b.duplicates} repeat scans. Each remaining scan represents one visit.`,
        say('scans',`Great news! We brought in ${claims} visits.`,
          'The owner found repeat scans in your total and ended the contract.',0,{},'cancelled'),
        say('audit',`${apology}We verified ${visits} visits after removing repeats. Let’s review the register together and agree on a realistic next test.`,
          concern ? 'You owned the shortfall and agreed on a repair. The original promise remains in the record.' :
            'You showed the difference between scans and visits. The owner can check the result.',
          10,{reported:true,extra:false,promise:promise ? 'Repaired' : s.promise}),
        say('report',`We counted ${proof}. Can we talk about next week?`,
          concern ? 'The number is accurate but the owner still wants the broken commitment addressed.' :
            'You used the verified count. There were no outstanding promises to address.',concern ? 0 : 10,{reported:true}));
    }
    case 8: {
      const issue=promise || s.extra;
      const ready=!issue && s.trust>=3;
      const concern=[promise && 'the visit guarantee',s.extra && 'the missing ad'].filter(Boolean).join(' and ');
      return scene(`The register confirms ${proof}. The trial ended on day 13. A new week needs a fresh yes and a budget within $${budget}.`,
        say('renew',`Based on ${proof}, may we repeat ${terms} and review the register next Friday?`,
          ready ? 'The owner signed for another week with a clear review date.' :
            issue ? 'The owner declined. You asked for another sale before resolving '+concern+'.' :
              'The owner wanted a smaller commitment after a difficult trial.',ready ? 10 : 0,{renewal:ready ? s.price : null},ready ? 'renewed' : 'churned'),
        say('reset',(promise ? 'I retract my guarantee and apologize for the extra staffing. ' : '')+
          (s.extra ? 'I’m sorry about the missing ad. It was never scheduled. ' : '')+
          `Let’s review the ${proof} first. Would you approve one ad for $${small} next week with a midweek check?`,
          s.trust>=2 ? 'The owner agreed to one more week with a midweek review.' :
            'The owner appreciated the correction but too many earlier decisions had damaged trust.',
          s.trust>=2 ? 10 : 0,{renewal:s.trust>=2 ? small : null,reported:true,extra:false,promise:promise ? 'Repaired' : s.promise},
          s.trust>=2 ? 'renewed' : 'churned'),
        say('roll','We’ll automatically extend for a month and charge the same rate.',
          'The owner walked away. The trial carried no permission to extend.',0,{},'churned'));
    }
  }
}

export function lifecycle(body) {
  const {level,seed,actions}=body??{};
  if (level!=='story' || Object.keys(body).length!==3 || !Number.isSafeInteger(seed) ||
    seed<0 || seed>2147483647 || !Array.isArray(actions) || actions.length>36)
    throw new InputError('Use story, a valid seed and up to 36 turns across nine meetings.');
  const b=brief(seed);
  const s={trust:3,promise:'None',price:null,signed:false,approved:false};
  const trace=[];
  let outcome=null, score=0, current, i=0, prompt, prior=[], clarifications=0, cue=null;
  const turn=actions.length;
  for(let n=0;n<=turn;n++) {
    if(outcome) {
      if(n<turn) throw new InputError('This relationship has ended.');
      current=null;
      break;
    }
    current=meeting(b,s,i);
    current.original=current.message;
    if(prompt) current.message=prompt;
    if(n===turn) break;
    const a=actions[n];
    if(!a || a.tool!=='reply' || Object.keys(a).length!==2)
      throw new InputError('Send one reply with either text or an available option.');
    const row={stage:stages[i],stageIndex:i,date:dates[i],message:current.message,action:{...a}};
    const typed=Object.hasOwn(a,'text');
    // Keep pointers to the exact fragments used for a decision. Informational
    // questions stay in the transcript but do not become contract terms.
    const result=typed ? interpret({text:a.text,prior:prior.map(index=>trace[index].reply),
      cue,b,s,i,scene:current}) : null;
    if(result?.claim) {
      b.claim=result.claim;
      s.promise='Open';
    }
    if(result?.corrected) s.promise='Corrected';
    if(typed && !result.id) {
      // Reserve one decision for every remaining meeting, even after many questions.
      if(clarifications>=27) throw new InputError('No more follow-ups. Send a complete decision or use a suggested reply.');
      clarifications++;
      cue=result.cue??null;
      if(result.keep===true) prior.push(n);
      else if(result.keep==='replace') prior=[n];
      else if(result.keep!=='prior') prior=[];
      prompt=result.message;
      if(prompt===current.message && trace.at(-1)?.pending) {
        prompt=['I’m still unsure. ','I’m still wondering about this. ','Could we slow down a little? '][b.owner==='Maya'?0:b.owner==='Leo'?1:2]+result.message;
      }
      trace.push({...row,reply:a.text,decision:null,pending:true,aside:null,
        effect:result.effect,change:0,trust:s.trust,points:0});
      continue;
    }
    const choice=current.choices.find(c=>c.id===(typed?result.id:a.option));
    if(!choice) throw new InputError('Choose one listed reply for this meeting.');
    if(result?.end) {choice.end=result.end; choice.set={};}
    if(result?.note) choice.note=result.note;
    // A smaller order at normal trust can have an ordinary end-of-week review.
    if(result?.reduced && choice.end==='renewed') choice.set.renewal=b.budget-100;
    if(result?.idea) {
      // The free pitch can use an original offer. Guided confirmation and
      // follow-up scenes must refer to the pitch the trainee actually made.
      b.campaign=result.idea;
      choice.set.campaign=b.campaign;
    }
    if(typed) row.basis=result.withCue?[n-1,n]:result.standalone?[n]:[...prior,n];
    prompt=null;
    cue=null;
    prior=[];
    const before=s.trust;
    Object.assign(s,choice.set);
    // Fixing a miss helps, but a routine administrative step does not restore trust.
    const delta=choice.points ? ([0,1,7].includes(i) ? 1 : 0) : -1;
    s.trust=Math.max(0,Math.min(5,before+delta));
    outcome=choice.end;
    const points=choice.points+(outcome==='renewed' ? 10 : 0);
    score+=points;
    trace.push({...row,reply:typed?a.text:choice.line,decision:choice.id,
      ...(typed?{reason:result.reason}:{}),
      aside:!typed && current.aside?.option===choice.id ? {ask:current.aside.ask,answer:current.aside.answer} : null,
      effect:choice.note,change:s.trust-before,trust:s.trust,points});
    i++;
  }
  const done=Boolean(outcome);
  const account={shop:b.shop,owner:b.owner,kind:b.kind,budget:b.budget,trust:s.trust,
    goal:i>=2 || s.listened ? b.goal : null,campaign:s.campaign??null,
    price:s.price,renewal:s.renewal??null,ads:s.price ? (s.discount || s.price===b.budget ? 2 : 1) : null,
    reviewDue:!!s.reviewDue,signed:s.signed,reviewer:i>=5 && s.signed ? b.signer : null,
    approval:s.approved ? (s.delayed ? 'Late' : 'On time') : 'Pending',
    promise:s.promise==='None' ? null : (b.claim??b.target+' visits')+' · '+s.promise,
    extra:s.extra===true,reported:s.reported===true};
  const choices=current?.choices.map(({id,line})=>({action:{tool:'reply',option:id},line}))??[];
  const aside=current?.aside;
  const extraChoice=aside ? choices.pop() : null;
  if(choices.length) choices.push(...choices.splice(0,(i+seed+Math.floor(seed/3))%choices.length));
  const last=trace.at(-1);
  const worried=(!last?.pending && last?.points===0) || i===7 || (i===8 && (s.trust<3 || s.extra || s.promise==='Open'));
  const expression=done ? (outcome==='renewed' ? 'happy' : 'worried') :
    worried ? 'worried' : i===6 || i===8 ? 'happy' : 'curious';
  const observation={level,seed,turn,stageIndex:i,discussionLeft:27-clarifications,pendingTurns:[...prior],expression,
    narration:done || last?.pending ? null : direction(b,s,i,last),farewell:done ? goodbye(b,s,outcome) : null,
    aside:aside ? {ask:aside.ask,answer:aside.answer,action:extraChoice.action} : null,
    stages:[...stages],date:done ? null : dates[i],stage:done ? null : stages[i],
    message:current?.message??null,context:current?.context??null,account,choices:extraChoice ? [...choices,extraChoice] : choices};
  return {observation,trace,done,reward:(trace.at(-1)?.points??0)/100,
    info:{score,status:outcome??'active',passed:outcome==='renewed'}};
}

export function createStory(seed) {
  let actions=[];
  const replay=()=>lifecycle({level:'story',seed,actions});
  const read=()=>{const {trace,...packet}=replay();return {...packet,last:trace.at(-1)??null};};
  return {read,trace:()=>replay().trace,step(action) {
    const next=[...actions,action];
    lifecycle({level:'story',seed,actions:next});
    actions=structuredClone(next);
    return read();
  }};
}
