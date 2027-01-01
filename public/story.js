const app=document.querySelector('#story');
const url=new URL(location.href);
const storageKey='sparring.story.1';
const labels={renewed:'Contract renewed',lost:'Deal lost',cancelled:'Trial cancelled',churned:'No renewal'};
const shops=['June Coffee','Flour & Fold','Little Leaf'];
let active, previous, busy=false, saved=true;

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

// Original shopfront, drawn locally. Only static paths are inserted as markup.
function storefront(seed) {
  const signs=[
    '<path d="M94 53h23v7a11 10 0 0 1-23 0zM117 55q13-2 3 7h-4M102 48q-5-3 0-7m8 7q-5-3 0-7"/>',
    '<path d="M90 59q16-29 33 0l-6 7q-11-9-21 0zM99 48l4 11m10-11-4 11"/>',
    '<path d="M106 68V54Q90 57 91 42q15 1 15 12 2-13 17-12-2 15-17 12"/>'
  ];
  const box=el('div','shop-art');
  box.innerHTML=`<svg viewBox="0 0 220 152" aria-hidden="true" fill="none" stroke="#153d34" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round">
    <circle cx="164" cy="43" r="31" fill="#ffcb83" stroke="none"/>
    <path d="M16 135h188M38 135V63h139v72" fill="#fff8dd"/>
    <path d="M50 89h63v35H50zM126 89h37v46h-37z" fill="#9fd3bc"/>
    <path d="M82 89v35m52-29h21v23h-21zM133 125h3M57 112l13-13m-9 15 7-7m27-1 7-7" />
    <path d="M46 127h71M36 63l11-25h120l12 25" fill="#ffba86"/>
    <path d="M47 38V28h120v10z" fill="#fff8dd"/>
    ${Array.from({length:8},(_,i)=>`<path d="M${47+15*i} 38h15L${54+18*i} 65v4a9 9 0 0 1-18 0v-4Z" fill="${i%2?'#fff7df':'#ef9065'}"/>`).join('')}
    <path d="M36 65h144"/><circle cx="106" cy="54" r="23" fill="#def99d"/>${signs[seed%3]}
    <path d="M27 120q-20-21-2-16-2-28 8-11 14 25-6 27M187 119q-16-25 0-17 11-28 12-4 10 6-12 21" fill="#6aa77c"/>
    <path d="M16 117h23l-4 18H20zM179 117h22l-4 18h-15z" fill="#ef9065"/>
  </svg>`;
  return box;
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
      el('p','',entry.message),el('p','quote','“'+entry.reply+'”'),el('p','feedback',entry.effect));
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
  head.append(brand,link('Advanced desk  ↗','?mode=desk'));
  const layout=el('main','story-layout');
  const rail=el('aside','story-rail');
  const shop=el('div','story-shop');
  shop.append(storefront(o.seed),el('h2','',a.shop),el('p','',a.owner+'  ·  Owner'));
  const path=el('ol','story-path');
  path.setAttribute('aria-label','Relationship stages');
  o.stages.forEach((label,i)=>{
    const item=el('li',i<o.turn?'past':i===o.turn && !done?'now':'',label);
    item.prepend(el('span','',i<o.turn?'✓':String(i+1).padStart(2,'0')));
    if(item.className==='now') item.setAttribute('aria-current','step');
    path.append(item);
  });
  rail.append(shop,path);
  const body=el('section','story-body');
  const top=el('div','story-tools');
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
  line.append(el('p','caption',done?'RESULT  /  '+o.turn+' MEETINGS':o.date.toUpperCase()+'   /   STAGE '+(o.turn+1)+' OF 9'),title);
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
  meta.append(line,facts);
  body.append(top,meta);
  if(!done) {
    if(last) body.append(el('p',last.points?'recap':'recap miss',last.stage+'  ·  '+last.effect));
    const chat=el('article','story-chat');
    chat.append(el('div','caption',a.owner+'  /  '+a.shop),el('blockquote','',o.message));
    body.append(chat,el('p','story-hint',o.context),el('h2','action-heading',o.turn?'Choose your reply':'How would you reply?'));
    const replies=el('div','story-replies');
    o.choices.forEach(({action,line},i)=>{
      const btn=button(line,()=>start(o.seed,[...trace.map(t=>t.action),action],previous),'story-reply');
      btn.prepend(el('span','',String.fromCharCode(65+i)));
      btn.append(el('span','arrow','→'));
      replies.append(btn);
    });
    body.append(replies);
  } else {
    const result=el('div','story-chat');
    result.append(el('div','caption','DECISION SCORE  /  '+info.score+' OF 100'),el('blockquote','',last.effect));
    body.append(result);
    if(previous) body.append(el('p','recap','Previous attempt · '+labels[previous.status]+' ('+previous.score+'/100). At '+previous.stage+' you said “'+previous.reply+'”'));
    const miss=trace.findIndex(t=>!t.points);
    const next=el('div','next-actions');
    if(miss>=0) next.append(button('Replay from '+trace[miss].stage,()=>retry(miss),'main-action'));
    else next.append(button('Try '+shops[(o.seed+1)%3],()=>restart((o.seed+1)%3),'main-action'));
    next.append(link('Practice advanced cases ↗','?mode=desk'));
    body.append(next,el('p','story-hint','Each meeting earns up to 10 points. A renewal adds 10. Revisit a meeting below to compare outcomes.'));
  }
  body.append(history(),el('p','story-foot','Simulation only  ·  '+(saved?'Saved in this tab':'Tab storage unavailable')+'  ·  Case '+o.seed));
  layout.append(rail,body);
  app.replaceChildren(head,layout);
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
