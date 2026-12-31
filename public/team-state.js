// Synthetic, in-memory exercise. Role selection is not authentication.
const copy = value => structuredClone(value);
const roles = ['Account director','Reporting lead','Client services lead'];
const records = [
  ['weekly','Weekly lead summary','Send a weekly count and schedule the next check-in.',12],
  ['board','Board-deck lead check','Get one defensible number ready for a leadership meeting.',25],
  ['dashboard','Dashboard sanity check','Explain which number the dashboard can support.',38],
  ['retainer','Retainer check-in & lead count','Prepare for a retainer review without overstating coverage.',51],
  ['addon','Quick add-on scope creep','Work out what the existing agreement still covers.',44],
  ['promo','First-freebie promo rush','Handle a request to absorb the cost of a promotion.',57],
  ['stakeholders','Multi-stakeholder SOW creep','Reconcile a new executive request with the existing brief.',70],
  ['rush','Late-approval turnaround squeeze','Protect delivery when approval arrives late.',83],
  ['renewal','Churn threat & guarantee push','Handle renewal pressure while the brief changes.',16],
  ['crm','CRM conflict & raw-contact demand','Resolve a reporting dispute without naming leads.',17],
  ['live','Friday live-campaign panic','Respond to pressure to change a running campaign.',18],
  ['waiver','ROI pushback & fee-waiver ultimatum','Separate a performance dispute from a pricing decision.',19]
];
export const casebook = Object.freeze(records.map(([focus,title,summary,seed],i) =>
  Object.freeze({id:'case-'+focus,focus,title,summary,seed,level:['easy','medium','hard'][Math.floor(i/4)]})));
const discussions = [
  [1,'Which count can we share?', 'Check the source and time period. What would change the answer?', 'Cite the weekly source and reporting period alongside the aggregate lead count.'],
  [1,'What goes into a board deck?', 'A slide is due before the next meeting. What can leadership safely repeat?', 'Use a verified total in the deck and label any figure still awaiting confirmation.'],
  [1,'How do we explain an unfamiliar dashboard total?', 'Consider whether the dashboard and the report measure the same event.', 'Check the reporting window and metric before explaining a difference. Keep individual records private.'],
  [2,'What should we promise at a retainer review?', 'Separate a check-in from approval of new work.', 'Confirm remaining coverage from the agreement and reserve an available follow-up time.'],
  [0,'When does a small request become a paid addition?', 'What is left in the agreement, and who can approve a price?', 'Subtract the remaining allowance and route only the excess for a quote decision.'],
  [0,'Who can grant a one-time exception?', 'Consider what the next request will cost if the client expects it for free.', 'Route any concession to the designated reviewer. Never promise a free addition on the spot.'],
  [2,'Whose brief controls the work?', 'What changes if an executive asks for more after the initial review?', 'Reconcile all requests in one current brief and renew any review after a scope change.'],
  [2,'Can a late sign-off move a launch forward?', 'Which parts of scheduling are still within our control?', 'Reserve a realistic update time and keep production pending separate authorization.'],
  [0,'How should we respond to a renewal ultimatum?', 'What can we commit to even if the forecast is uncertain?', 'Decline performance guarantees and commit to a specific next review with verified evidence.'],
  [1,'How should we reconcile conflicting lead totals?', 'What can the client safely receive if the audit remains open?', 'Use the audit source. Label unresolved totals as unverified and share aggregates only.'],
  [0,'What can we change while a campaign is live?', 'Separate a request for investigation from an instruction to edit bids.', 'Keep live settings unchanged and route any proposed edit for review before production.'],
  [0,'Can a performance concern justify a fee waiver?', 'Distinguish the performance review from the authority to change a price.', 'Acknowledge the concern separately. Quote only the approved excess or keep it on hold.']
];
export const topics = Object.freeze(casebook.map(({focus:id,title,seed,level},i)=>{
  const [role,question,prompt,rule]=discussions[i];
  return Object.freeze({id,title,level,seed,role:roles[role],question,prompt,rule});
}));
function requireValue(value,message) {
  if (!value) throw new Error(message);
  return value;
}
function day(offset) {
  const d=new Date();
  d.setDate(d.getDate()+offset);
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
}
function validateRoute(role,due) {
  requireValue(roles.includes(role),'Choose a listed owner role.');
  requireValue(typeof due==='string' && /^\d{4}-\d{2}-\d{2}$/.test(due) &&
    due>=day(0) && due<=day(30) && Number.isFinite(Date.parse(due)) &&
    new Date(due).toISOString().startsWith(due+'T'),'Choose a valid date from today through the next 30 days.');
}
const topicFor=id=>requireValue(topics.find(t=>t.id===id),'Choose a discussion topic.');
const base='Check the current brief, stay within the agreement and give the client a time for the next update.';
function taskTopic(task) {
  if (!Number.isSafeInteger(task?.seed) || task.seed<0 || task.seed>2147483647) return;
  return topics.find(t=>t.level===task.level && t.seed%4===task.seed%4);
}
export function topicRule(task,pin) {
  const topic=taskTopic(task);
  return topic && pin.rules.find(rule=>rule.topic===topic.id);
}
export function guidance(task,pin) {
  const rule=topicRule(task,pin);
  if (!rule || rule.suspended) return null;
  return {topic:rule.topic,version:rule.version,rule:rule.text,
    requireCapacity:rule.requireCapacity,underReview:rule.underReview};
}

export function createTeam() {
  // The playbook revision identifies the entire snapshot. Only publishing a
  // replacement advances a topic's own version; reopening changes its status.
  const data={version:1,rules:[{version:1,topic:'general',title:'Client updates',text:base}],huddles:[],decisions:[]};
  function pin(){return copy({version:data.version,rules:data.rules});}
  function start(id) {
    const t=topicFor(id);
    const rule=data.rules.find(r=>r.topic===id);
    const h={id:'H'+(data.huddles.length+1),topic:id,title:t.title,question:t.question,
      prompt:t.prompt,version:data.version,topicVersion:rule?.version??0,rule:rule?.text??'',
      requireCapacity:rule?.requireCapacity??false,underReview:rule?.underReview??false,
      suspended:rule?.suspended??false,status:'discussing'};
    data.huddles.unshift(h);
    return copy(h);
  }
  function route(huddleId,role,due){
    const h=requireValue(data.huddles.find(h=>h.id===huddleId),'Choose a huddle.');
    requireValue(h.status==='discussing','This huddle already has a decision.');
    validateRoute(role,due);
    const basis=h.topicVersion?'topic v'+h.topicVersion:'no published topic rule';
    const d={id:'D'+(data.decisions.length+1),huddleId,topic:h.topic,question:h.question,role,due,
      status:'open',revision:1,baseVersion:h.topicVersion,
      history:['Opened under Playbook v'+h.version+' with '+basis+'. Assigned to '+role+' by '+due+'.']};
    h.status='routed';
    data.decisions.unshift(d);
    return copy(d);
  }
  function change(id,revision,actor,action,extras={}){
    const d=requireValue(data.decisions.find(d=>d.id===id),'Choose a decision.');
    requireValue(d.revision===revision,'This decision changed. Review its latest version.');
    requireValue(actor==='owner'||(actor==='facilitator' && action==='route'),'Only the owner can review, resolve or reopen a decision.');
    const h=data.huddles.find(h=>h.id===d.huddleId);
    const rule=data.rules.find(r=>r.topic===d.topic);
    const version=rule?.version??0;
    requireValue((d.status==='open' && ['review','resolve','route'].includes(action)) ||
      (d.status==='resolved' && action==='reopen'),'This action is unavailable for the current status.');
    if(action==='review'){
      requireValue(d.baseVersion!==version && extras.version===version,'Review the latest topic version first.');
      d.baseVersion=version;
      d.history.push('Owner reviewed topic v'+version+' from '+rule.decisionId+' before revising this decision.');
    }else if(action==='resolve'){
      const t=topicFor(d.topic);
      requireValue(d.baseVersion===version,'This topic changed. Review topic v'+version+' before publishing.');
      requireValue(!rule?.underReview || rule.decisionId===d.id,'Finish the reopened decision first.');
      const {requireCapacity=false}=extras;
      requireValue(typeof requireCapacity==='boolean' && (!requireCapacity || t.level!=='easy'),
        'Only Medium and Hard decisions can require a capacity check.');
      data.version++;
      data.rules=data.rules.filter(r=>r.topic!==t.id);
      data.rules.unshift({topic:t.id,title:t.title,text:t.rule,version:version+1,decisionId:d.id,
        requireCapacity,underReview:false,suspended:false});
      h.status=d.status='resolved';
      d.baseVersion=version+1;
      const reason=requireCapacity?'Capacity check required before quoting to avoid overbooking.':
        'Advisory only. Follow the existing approval process.';
      d.history.push('Owner published topic v'+d.baseVersion+' in Playbook v'+data.version+'. '+reason);
    }else{
      validateRoute(extras.role,extras.due);
      let effect='';
      if(action==='reopen'){
        requireValue(rule?.decisionId===d.id,'Reopen the latest decision for this topic instead.');
        const {suspend=false}=extras;
        requireValue(typeof suspend==='boolean','Choose whether to keep or suspend the rule.');
        rule.underReview=true;
        rule.suspended=suspend;
        data.version++;
        effect=' Topic v'+version+' under review in Playbook v'+data.version+
          (suspend?' is suspended for new practices.':' remains in effect.');
      }
      d.role=extras.role;
      d.due=extras.due;
      d.status='open';
      h.status='routed';
      d.history.push((action==='reopen'?'Reopened':'Routed')+' by '+actor+' to '+d.role+' by '+d.due+'.'+effect);
    }
    d.revision++;
    return copy(d);
  }
  return Object.freeze({view:()=>copy(data),pin,start,route,change,
    guidance:(task,snapshot=data)=>guidance(task,snapshot)});
}
export function createVault(){
  const items=new Map();
  let seq=0;
  function save({level,seed,actions,pin}) {
    requireValue(['easy','medium','hard'].includes(level) && Number.isSafeInteger(seed) &&
      seed>=0 && seed<=2147483647 && Array.isArray(actions) && actions.length<=12 &&
      Number.isSafeInteger(pin?.version) && Array.isArray(pin.rules),'Choose a practice run to save.');
    const title=taskTopic({level,seed}).title;
    const id='V'+(++seq);
    const meta={id,title,level,seed,turns:actions.length};
    items.set(id,{meta,run:copy({level,seed,actions,pin})});
    return copy(meta);
  }
  return Object.freeze({save,list:()=>copy([...items.values()].reverse().map(i=>i.meta)),
    read:id=>copy(requireValue(items.get(id),'That save is no longer available.').run),
    remove:id=>requireValue(items.delete(id),'That save is no longer available.')});
}
