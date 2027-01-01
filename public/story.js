const app=document.querySelector('#story');
const url=new URL(location.href);
const storageKey='sparring.story.1';
const labels={renewed:'Contract renewed',lost:'Deal lost',cancelled:'Trial cancelled',churned:'No renewal'};
const shops=['June Coffee','Flour & Fold','Little Leaf'];
let active, previous, busy=false, saved=true, illustrated=false;
try { illustrated=sessionStorage.getItem('sparring.art')==='on'; } catch {}
const objectives=[
  'Get to know the owner before offering a package.',
  'Find the quiet hours and agree on what counts as a visit.',
  'Explain what the shop gets and what you can realistically deliver.',
  'Work out which services fit the budget and your authority.',
  'Settle price, scope, promises and the review date before signing.',
  'Identify who can approve the work and what data you need.',
  'Handle a new request without losing track of the agreement.',
  'Explain the numbers and address any commitments still open.',
  'Use the results to propose a next step the owner can accept.'
];

function el(tag,cls,value) {
  const node=document.createElement(tag);
  if(cls) node.className=cls;
  if(value!=null) node.textContent=value;
  return node;
}
function button(label,run,cls='subtle') {
  const node=el('button',cls,label);
  node.type='button';
  node.onclick=()=>{ if(!busy) run(); };
  return node;
}
function link(label,href) {
  const node=el('a','desk-link',label);
  node.href=href;
  return node;
}

function start(seed,actions=[],compare=null) {
  return request({level:'story',seed,actions},compare);
}
async function request(task,compare,resume) {
  if(busy) return;
  busy=true;
  app.setAttribute('aria-busy','true');
  const prior=active;
  try {
    const speaking=task.actions.at(-1)?.text && prior && task.actions.length===prior.trace.length+1;
    if(speaking) {
      const field=app.querySelector('#own-reply');
      if(field) field.readOnly=true;
      const btn=app.querySelector('.compose button');
      if(btn) btn.textContent='Waiting for '+prior.observation.account.owner+'…';
    }
    const response=await fetch('./api/lab',{method:'POST',headers:{'Content-Type':'application/json',...(speaking?{'x-story-reaction':'1'}:{})},
      body:JSON.stringify(task),signal:AbortSignal.timeout(22000)});
    if(response.status===400 || response.status===413) {
      const error=el('p','story-error',(await response.json()).error);
      error.setAttribute('role','alert');
      app.querySelector('.story-error')?.remove();
      app.querySelector('.compose')?.append(error);
      if(!error.isConnected) app.prepend(error,button('Fresh case',()=>start(0)));
      return;
    }
    if(!response.ok) throw Error();
    const packet=await response.json();
    if(packet.observation.turn!==task.actions.length || packet.observation.level!=='story') throw Error();
    const old=prior?.trace??[];
    if(speaking && packet.reaction && (packet.reaction===prior.reaction||old.some(t=>t.voice===packet.reaction)))
      packet.reaction=null;
    for(const [n,entry] of packet.trace.entries()) {
      if(prior?.observation.seed!==task.seed || JSON.stringify(entry.action)!==JSON.stringify(old[n]?.action)) break;
      if(old[n].voice) entry.voice=old[n].voice;
    }
    if(resume) {
      packet.reaction=resume.reaction;
      packet.trace.forEach((entry,i)=>entry.voice=resume.voices?.[i]);
    } else if(!speaking && old.length>packet.trace.length && packet.trace.length) packet.reaction=old[packet.trace.length]?.voice;
    if(prior?.reaction && packet.trace.length===old.length+1) packet.trace.at(-1).voice=prior.reaction;
    active=packet;
    previous=compare;
    try {sessionStorage.setItem(storageKey,JSON.stringify({task,compare,reaction:packet.reaction,voices:packet.trace.map(t=>t.voice)}));saved=true;} catch {saved=false;}
    render();
    if(prior) {
      app.querySelector('h1').focus({preventScroll:true});
      window.scrollTo(0,0);
    }
    return true;
  } catch {
    app.querySelector('.story-error')?.remove();
    const error=el('div','story-error','Could not load this meeting. Check the server or start a fresh case. ');
    error.setAttribute('role','alert');
    error.append(button('Retry',()=>request(task,compare)),button('Fresh case',()=>start(0)));
    app.prepend(error);
  } finally {
    const btn=app.querySelector('.compose button');
    if(btn) btn.textContent='Send reply  →';
    const field=app.querySelector('#own-reply');
    if(field) field.readOnly=false;
    busy=false; app.removeAttribute('aria-busy'); }
}
function restart(seed) {
  const draft=app.querySelector('#own-reply')?.value.trim();
  if(active.done || (!active.trace.length&&!draft) || confirm('Leave this attempt and start a new one?')) start(seed);
}
async function retry(index) {
  const {observation:o,trace,done,info}=active;
  const compare=done ? {status:info.status,score:info.score,stage:trace[index].stage,reply:trace[index].reply} : previous;
  const oldText=trace[index].action.text;
  const existing=app.querySelector('#own-reply')?.value.trim();
  if(existing&&!confirm('Discard the unsent draft and revisit this reply?')) return;
  if(!await start(o.seed,trace.slice(0,index).map(t=>t.action),compare)||!oldText) return;
  const draft=app.querySelector('#own-reply');
  if(draft) {
    draft.value=oldText;
    draft.dispatchEvent(new Event('input'));
    draft.focus();
    draft.select();
  }
}

function supportingMessages(turns) {
  const list=el('ol','supporting');
  for(const n of turns) {
    const row=el('li');
    row.append(el('b','','Message '+(n+1)),el('p','',active.trace[n].reply));
    list.append(row);
  }
  return list;
}

function breakdown(trace) {
  const card=el('section','scorecard');
  card.append(el('h2','','Decision review'));
  for(const [n,entry] of trace.entries()) {
    if(entry.pending) continue;
    const item=el('details',entry.points?'':'missed');
    const line=el('summary');
    const award=entry.points-(entry.points===20?10:0);
    line.append(el('span','',entry.stage),el('strong','',award+' / 10'));
    item.append(line,el('p','',entry.reason??entry.effect));
    if(entry.reason) item.append(el('p','',entry.effect));
    item.append(supportingMessages(entry.basis??[n]),
      button('Replay this decision',()=>retry(n)));
    card.append(item);
  }
  const bonus=el('div','bonus-line');
  bonus.append(el('span','','Renewal bonus'),el('strong','',active.info.passed?'+10':'+0'));
  card.append(bonus);
  return card;
}

function history() {
  const box=el('section','story-log');
  const {trace,done}=active;
  if(!trace.length) return box;
  const list=el('details');
  list.open=done;
  list.append(el('summary','',`Meeting notes · ${trace.length}`));
  trace.forEach((entry,i)=>{
    const item=el('article',entry.pending?'pending':entry.points?'positive':'negative');
    item.append(el('b','','#'+(i+1)+'   ·   '+entry.date+'  /  '+entry.stage+(entry.pending?'   ·   Discussion':'   ·   +'+entry.points+' pts')),
      el('p','',entry.message));
    if(entry.voice) item.append(el('p','','Local AI · '+entry.voice));
    if(entry.aside) item.append(el('p','quote',entry.aside.ask),el('p','',entry.aside.answer));
    item.append(el('p','quote','“'+entry.reply+'”'));
    if(entry.reason) item.append(el('p','',entry.reason));
    if(entry.basis?.length>1) item.append(el('p','basis-note','Based on messages '+entry.basis.map(n=>'#'+(n+1)).join(', ')+'.'));
    item.append(el('p','feedback',entry.effect));
    if(done) item.append(button('Try again from here ↗',()=>retry(i)));
    list.append(item);
  });
  box.append(list);
  return box;
}
function render() {
  const {observation:o,done,trace,info}=active;
  const a=o.account;
  const step=o.stageIndex;
  const last=trace.at(-1);
  const head=el('header','story-head');
  const brand=el('div','wordmark','Sparring');
  const logo=document.querySelector('#classic .brand svg').cloneNode(true);
  brand.prepend(logo);
  brand.append(el('span','','Account desk'));
  const tools=el('nav','story-tools');
  tools.setAttribute('aria-label','Practice modes');
  tools.append(link('Advanced desk ↗','?mode=desk'));
  const menu=el('details','more-tools');
  menu.append(el('summary','','Training tools'));
  const links=el('div','shortcuts');
  for(const [key,text] of Object.entries({cases:'12 advanced cases',team:'Team room',book:'Agency Playbook',vault:'Private Vault',journey:'Client series',compare:'Compare policies · TraceAI'}))
    links.append(link(text,'?mode=desk&open='+key));
  menu.append(links);
  tools.prepend(menu);
  head.append(brand,tools);
  const layout=el('main','story-layout');
  const rail=el('article','story-rail owner-'+o.seed%3);
  const conversation=el('section','conversation');
  const art=el('div','portrait '+o.expression);
  const switchArt=button('',()=>{
    illustrated=!illustrated;
    try { sessionStorage.setItem('sparring.art',illustrated?'on':'off'); } catch {}
    showArt();
  });
  function showArt() {
    art.hidden=!illustrated;
    switchArt.textContent=illustrated?'Hide illustrations':'Show illustrations';
    switchArt.setAttribute('aria-pressed',String(illustrated));
    rail.classList.toggle('text-only',!illustrated);
  }
  showArt();
  art.setAttribute('role','img');
  art.setAttribute('aria-label',a.owner+' looks '+o.expression+' at '+a.shop);
  const chat=el('div','story-chat');
  chat.append(el('h2','speaker',a.owner));
  if(active.reaction) chat.append(el('small','','Local AI · roleplay only'),el('blockquote','',active.reaction));
  chat.append(el('blockquote','',o.message??o.farewell));
  chat.id='owner-line';
  if(last && !done) {
    const you=el('div','last-reply');
    you.append(el('b','','You · '+last.stage),el('p','',last.reply));
    conversation.append(you);
  }
  rail.append(art,chat);
  conversation.append(rail);
  if(o.narration) {
    const scene=el('p','narration',o.narration);
    conversation.append(scene);
  }
  if(!done) {
    const file=el('article','evidence');
    file.append(el('h2','',step===7?'Register evidence':'Account notes'),el('p','',o.context));
    conversation.append(file);
  }
  conversation.append(switchArt);
  if(done) {
    const typed=trace.filter(entry=>!entry.pending&&entry.action.text).length;
    const decisions=trace.filter(entry=>!entry.pending).length;
    const summary=el('section','evidence session-summary');
    summary.append(el('h2','','Your conversation'),
      el('p','',typed+' of '+decisions+' decisions in your own words · '+(trace.length-decisions)+' follow-ups'),
      el('p','','The score reflects business decisions. Tone and grammar are outside the rubric.'));
    conversation.append(summary);
  }
  const body=el('section','story-body');
  const top=el('div','story-controls');
  const choose=el('select','pick');
  choose.setAttribute('aria-label','Choose a client');
  shops.forEach((name,i)=>choose.add(new Option(name,i)));
  choose.value=o.seed%3;
  choose.onchange=()=>{
    const n=Number(choose.value);
    choose.value=o.seed%3;
    restart(n);
  };
  top.append(choose,button('New variation',()=>restart((o.seed+3)%36)),button('Restart',()=>restart(o.seed)));
  const line=el('div','story-title');
  const title=el('h1','',done?labels[info.status]:o.stage);
  title.tabIndex=-1;
  title.setAttribute('aria-describedby','owner-line');
  line.append(el('p','caption',done?'RESULT  /  '+step+' MEETINGS':o.date.toUpperCase()+'   /   STAGE '+(step+1)+' OF 9'),title);
  const path=el('ol','story-path');
  path.setAttribute('aria-label','Relationship stages');
  o.stages.forEach((stage,i)=>{
    const li=el('li',i<step?'past':i===step&&!done?'now':'');
    li.title=stage;
    li.append(el('span','sr-only',stage));
    if(li.className==='now') li.setAttribute('aria-current','step');
    path.append(li);
  });
  line.append(path);
  const facts=el('div','story-facts');
  function fact(label,value) {
    const pair=el('div');
    pair.append(el('span','',label),el('strong','',value));
    facts.append(pair);
  }
  fact('Score',info.score+' / 100');
  fact('Budget','$'+a.budget);
  fact('Trust',a.trust+' / 5');
  if(a.goal) fact('Quiet hours',a.goal);
  if(a.campaign) fact('Offer',a.campaign);
  if(a.price) fact(a.signed?'Trial':'Proposal','$'+a.price+' · '+a.ads+(a.ads===1?' ad':' ads'));
  if(a.promise) fact('Guarantee',a.promise);
  if(a.reviewer) fact('Approval',a.reviewer+' · '+a.approval);
  if(a.extra) fact('Open issue','Extra ad');
  if(a.renewal) fact('Next week','$'+a.renewal);
  const meta=el('div','story-meta');
  meta.append(top,facts);
  const heading=el('div','stage-header');
  heading.append(line);
  if(!done) {
    heading.append(el('p','objective',objectives[step]));
    if(last) {
      const note=el('section','live-note'+(last.pending?' pending':last.points?'':' warning'));
      note.setAttribute('role','status');
      note.append(el('strong','',last.pending?'Still discussing · score unchanged':last.stage+'  ·  +'+last.points+' pts'),
        el('p','',last.effect));
      if(last.reason) note.title=last.reason;
      body.append(note);
    }
    const send=action=>start(o.seed,[...trace.map(t=>t.action),action],previous);
    const compose=el('div','compose');
    const label=el('label','','Reply to '+a.owner);
    const draft=el('textarea');
    draft.rows=4;
    draft.maxLength=650;
    draft.placeholder=last?.pending?'Ask a follow-up or add the missing detail…':'Write a message or ask a question in English…';
    draft.id='own-reply';
    label.htmlFor=draft.id;
    const submit=button('Send reply  →',()=>{
      if(!draft.value.trim()) return;
      send({tool:'reply',text:draft.value});
    },'main-action');
    const count=el('span','counter');
    count.setAttribute('aria-live','off');
    const refresh=()=>{
      submit.disabled=!draft.value.trim();
      count.textContent=draft.value.length+' / 650';
    };
    draft.oninput=refresh;
    draft.onkeydown=e=>{
      if(e.key==='Enter' && (e.ctrlKey||e.metaKey) && !e.isComposing) {
        e.preventDefault();
        submit.click();
      }
    };
    refresh();
    const row=el('div','send-row');
    row.append(count,el('span','keyboard-tip',/Mac|iPhone|iPad/.test(navigator.platform)?'⌘ + Enter':'Ctrl + Enter'),submit);
    draft.setAttribute('aria-describedby','data-policy');
    const privacy=el('p','story-hint','Fictional details only. Sent messages go to the practice server for automatic scoring and stay in this tab.');
    privacy.id='data-policy';
    compose.append(label,draft,row,privacy);
    if(o.discussionLeft<=4) compose.append(el('p','limit-notice',o.discussionLeft?
      o.discussionLeft+' follow-up messages left. Complete decisions can still be sent.':
      'No more follow-ups. Send a complete decision or use a suggested reply.'));
    body.append(compose);
    const examples=el('details','examples');
    examples.open=o.discussionLeft===0;
    examples.append(el('summary','','Use a suggested reply'));
    if(o.aside) {
      const side=el('details','aside-convo');
      side.append(el('summary','','Ask · '+o.aside.ask),el('p','',a.owner+'  ·  '+o.aside.answer));
      body.append(side);
      side.ontoggle=()=>{
        const bonus=body.querySelector('.bonus');
        if(bonus) bonus.hidden=!side.open;
        if(side.open) examples.open=true;
      };
    }

    const replies=el('div','story-replies');
    o.choices.forEach(({action,line},i)=>{
      const btn=button(line,()=>{
        if(!draft.value.trim() || confirm('Discard your unsent draft and send this example?')) send(action);
      },'story-reply');
      btn.prepend(el('span','',String.fromCharCode(65+i)));
      btn.append(el('span','arrow','→'));
      if(action.option===o.aside?.action.option) {
        btn.classList.add('bonus');
        btn.hidden=true;
      }
      replies.append(btn);
    });
    examples.append(replies);
    body.append(examples);
  } else {
    body.append(el('div','score',info.score+' / 100'),el('p','story-hint',last.effect));
    if(previous) body.append(el('p','recap','Previous attempt · '+labels[previous.status]+' ('+previous.score+'/100). At '+previous.stage+' you said “'+previous.reply+'”'));
    const miss=trace.findIndex(t=>!t.pending&&!t.points);
    if(miss>=0) {
      const review=el('section','evidence');
      review.append(el('h2','','First decision to revisit · '+trace[miss].stage),
        el('p','',trace[miss].effect),el('p','',objectives[trace[miss].stageIndex]));
      body.append(review);
    }
    const next=el('div','next-actions');
    if(miss>=0) next.append(button('Replay from '+trace[miss].stage,()=>retry(miss),'main-action'));
    else next.append(button('Try '+shops[(o.seed+1)%3],()=>restart((o.seed+1)%3),'main-action'));
    next.append(link('Practice advanced cases ↗','?mode=desk'));
    body.append(next,el('p','story-hint','Each decision earns up to 10 points. A renewal adds 10. Open any decision to see which messages counted.'),breakdown(trace));
  }
  if(!done && !last) body.append(el('p','story-hint','Aim for a second week of work. Your decisions carry forward to the next meeting.'));
  if(!done && last?.reason) {
    const coach=el('details','story-coach');
    coach.append(el('summary','','Coach notes · '+last.stage),el('p','',last.reason));
    if(last.basis?.length>1) coach.append(el('p','','Messages read together'),supportingMessages(last.basis));
    coach.append(button('Try this reply again',()=>retry(trace.length-1)));
    body.append(coach);
  }
  if(last?.pending) {
    const details=el('details','story-coach');
    details.append(el('summary','',o.pendingTurns.length?'Details kept for this decision':'Review your last message'));
    if(o.pendingTurns.length) details.append(supportingMessages(o.pendingTurns),el('p','','Say “scratch that” to clear these unfinished terms.'));
    else details.append(el('p','','This message is in your transcript. No decision was scored.'));
    details.append(button('Edit last message',()=>retry(trace.length-1)));
    body.append(details);
    const thread=el('details','thread');
    thread.append(el('summary','','Earlier in this meeting'));
    for(const entry of trace.filter(entry=>entry.stageIndex===step)) {
      if(entry.voice) thread.append(el('p','','Local AI · '+entry.voice));
      thread.append(el('p','',a.owner+' · '+entry.message));
      if(entry!==last) thread.append(el('p','','You · '+entry.reply));
    }
    conversation.prepend(thread);
  }
  layout.append(conversation,body);
  app.replaceChildren(head,meta,heading,layout,history(),el('p','story-foot','Simulation only  ·  '+(saved?'Saved in this tab':'Tab storage unavailable')+'  ·  Case '+o.seed));

}

if(url.searchParams.get('mode')==='desk') {
  app.hidden=true;
  document.querySelector('#classic').hidden=false;
  await import('./lab.js');
} else {
  document.title='Client journey | Sparring';
  let resume;
  try { resume=JSON.parse(sessionStorage.getItem(storageKey)); } catch {}
  if(resume?.task?.level==='story') request(resume.task,resume.compare,resume);
  else start(0);
}
