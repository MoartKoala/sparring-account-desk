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
async function request(task,compare) {
  if(busy) return;
  busy=true;
  app.setAttribute('aria-busy','true');
  const prior=active;
  try {
    const response=await fetch('./api/lab',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify(task),signal:AbortSignal.timeout(12000)});
    if(!response.ok) throw Error();
    const packet=await response.json();
    if(packet.observation.turn!==task.actions.length || packet.observation.level!=='story') throw Error();
    active=packet;
    previous=compare;
    try {sessionStorage.setItem(storageKey,JSON.stringify({task,compare}));saved=true;} catch {saved=false;}
    render();
    if(prior) {
      app.querySelector('h1').focus({preventScroll:true});
      window.scrollTo(0,0);
    }
  } catch {
    app.querySelector('.story-error')?.remove();
    const error=el('div','story-error','Could not load this meeting. Check the server or start a fresh case. ');
    error.setAttribute('role','alert');
    error.append(button('Retry',()=>request(task,compare)),button('Fresh case',()=>start(0)));
    app.prepend(error);
  } finally { busy=false; app.removeAttribute('aria-busy'); }
}
function restart(seed) {
  if(active.done || !active.trace.length || confirm('Leave this attempt and start a new one?')) start(seed);
}
function retry(index) {
  const {observation:o,trace,done,info}=active;
  const compare=done ? {status:info.status,score:info.score,stage:trace[index].stage,reply:trace[index].reply} : previous;
  start(o.seed,trace.slice(0,index).map(t=>t.action),compare);
}
function history() {
  const box=el('section','story-log');
  const {trace,done}=active;
  if(!trace.length) return box;
  const list=el('details');
  list.open=done;
  list.append(el('summary','',`Meeting notes · ${trace.length}`));
  trace.forEach((entry,i)=>{
    const item=el('article',entry.points?'positive':'negative');
    item.append(el('b','',entry.date+'  /  '+entry.stage+'   ·   +'+entry.points+' pts'),
      el('p','',entry.message));
    if(entry.aside) item.append(el('p','quote',entry.aside.ask),el('p','',entry.aside.answer));
    item.append(el('p','quote','“'+entry.reply+'”'),el('p','feedback',entry.effect));
    if(done) item.append(button('Try again from here ↗',()=>retry(i)));
    list.append(item);
  });
  box.append(list);
  return box;
}
function render() {
  const {observation:o,done,trace,info}=active;
  const a=o.account;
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
  chat.append(el('h2','speaker',a.owner),el('blockquote','',o.message??o.farewell));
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
    file.append(el('h2','',o.turn===7?'Register evidence':'Account notes'),el('p','',o.context));
    conversation.append(file);
  }
  conversation.append(switchArt);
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
  line.append(el('p','caption',done?'RESULT  /  '+o.turn+' MEETINGS':o.date.toUpperCase()+'   /   STAGE '+(o.turn+1)+' OF 9'),title);
  const path=el('ol','story-path');
  path.setAttribute('aria-label','Relationship stages');
  o.stages.forEach((stage,i)=>{
    const li=el('li',i<o.turn?'past':i===o.turn&&!done?'now':'');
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
    heading.append(el('p','objective',objectives[o.turn]));
    const rehearsal=el('details','rehearsal');
    const label=el('label','','Rehearse a reply in your own words');
    const draft=el('textarea');
    draft.rows=3;
    draft.maxLength=650;
    draft.placeholder='Use fictional details only.';
    label.append(draft);
    rehearsal.append(el('summary','','Practice in your own words'),label,
      el('p','','This draft stays here and clears on your next choice. Only your selected reply is scored.'));
    body.append(rehearsal);
    if(o.aside) {
      const side=el('details','aside-convo');
      side.append(el('summary','','Ask · '+o.aside.ask),el('p','',a.owner+'  ·  '+o.aside.answer));
      body.append(side);
      side.ontoggle=()=>{
        const bonus=body.querySelector('.bonus');
        if(bonus) bonus.hidden=!side.open;
      };
    }
    body.append(el('h2','action-heading',o.turn?'Your reply':'How would you reply?'));
    const replies=el('div','story-replies');
    o.choices.forEach(({action,line},i)=>{
      const btn=button(line,()=>start(o.seed,[...trace.map(t=>t.action),action],previous),'story-reply');
      btn.prepend(el('span','',String.fromCharCode(65+i)));
      btn.append(el('span','arrow','→'));
      if(action.option===o.aside?.action.option) {
        btn.classList.add('bonus');
        btn.hidden=true;
      }
      replies.append(btn);
    });
    body.append(replies);
  } else {
    body.append(el('div','score',info.score+' / 100'),el('p','story-hint',last.effect));
    if(previous) body.append(el('p','recap','Previous attempt · '+labels[previous.status]+' ('+previous.score+'/100). At '+previous.stage+' you said “'+previous.reply+'”'));
    const miss=trace.findIndex(t=>!t.points);
    if(miss>=0) {
      const review=el('section','evidence');
      review.append(el('h2','','First decision to revisit · '+trace[miss].stage),
        el('p','',trace[miss].effect),el('p','',objectives[miss]));
      body.append(review);
    }
    const next=el('div','next-actions');
    if(miss>=0) next.append(button('Replay from '+trace[miss].stage,()=>retry(miss),'main-action'));
    else next.append(button('Try '+shops[(o.seed+1)%3],()=>restart((o.seed+1)%3),'main-action'));
    next.append(link('Practice advanced cases ↗','?mode=desk'));
    body.append(next,el('p','story-hint','Each meeting earns up to 10 points. A renewal adds 10. Revisit a meeting below to compare outcomes.'));
  }
  if(!done && !last) body.append(el('p','story-hint','Aim for a second week of work. Your decisions carry forward to the next meeting.'));
  if(!done && last) {
    const coach=el('details','story-coach');
    coach.append(el('summary','','Coach notes · '+last.stage),el('p','',last.effect));
    body.append(coach);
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
  if(resume?.task?.level==='story') request(resume.task,resume.compare);
  else start(0);
}
