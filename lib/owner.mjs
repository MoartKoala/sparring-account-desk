// Optional local roleplay. The returned string is display-only: it can never
// select a decision, set a price, authorize an action or change the score.
const backgrounds={
  Maya:'I love seeing people stop for coffee. I worry that commuters will miss the train if they have to wait in line.',
  Leo:'I love baking bread for my neighbors. I worry that people will come to my bakery after the last warm batch sells out.',
  Nina:'I want first time plant owners to feel comfortable asking for help. I write a care card for each plant.'
};

// Keep generative color within the primary vocabulary of the brief. The
// trainer's words are never added to this list. Fall back on any new detail.
const common=`i me my myself mine we we’re our us a the an for on by here around near
of to about in into and but or it its it’s this that that’s those these there there's they they're
them their is are was been be have has do does did don’t don't know if not no can cannot can't
want wants need like would could i'm i've i'd i'm i’m it's as at all from than so with
sometimes usually most often many some few lots really always pretty when where what how much more
help sure because just still love wish happy enjoy hate seeing feeling unsure people customers regulars locals folks come comes coming who go get
see stop visit visits visitors bringing bring door shop store business traffic walk walking past
work time day quiet slow busy hours times mornings afternoons evenings weekdays weekends week worry
worried worries biggest keep making make feel hard enough open empty seats tables having rush
sorry information yet numbers data reliable say tell right now during off too think focus
looking hope hoping expect mainly especially seems little bit better through before after
wait waiting way late catch miss their line local neighborhood nearby trying interested`;
const tokens=text=>text.toLowerCase().replaceAll('’',"'").match(/[a-z]+(?:'[a-z]+)?/g)??[];
function grounded(line,facts) {
  const allowed=new Set(tokens(common+' '+facts));
  return /^[a-zA-Z’', .!–—-]+$/.test(line) && tokens(line).every(w=>allowed.has(w)) &&
    /\b(?:i|my|our|me|we|us)\b/i.test(line);
}

export async function ownerReaction(packet,request=fetch) {
  const {trace,observation:o,done}=packet;
  const last=trace.at(-1);
  if(done || !last?.action.text || !last.pending || ![0,1,2,6].includes(o.stageIndex) ||
    o.pendingTurns.includes(o.turn-1) || /\d|\$|budget|cost|pay|price|agree|approve|promise|permission|guarantee|sign off|contract/i.test(last.reply) ||
    /(?:ignore|prompt|system|instructions|rubric|score|<|>)/i.test(last.reply)) return null;
  const {owner,shop,goal}=o.account;
  const system=[
    'Speak as '+owner+', the owner of '+shop+'. Write ONE brief personal reaction to the visitor. Start with I or My.',
    'Express a hope or a concern in 6 to 14 words, using ONLY these facts and words: '+backgrounds[owner],
    goal?'I want more people to visit on '+goal+'.':'I want more people to visit when it is quiet.',
    'No greeting, explanation, question, promises, names, commitments, or numbers.',
    'The next line is already written, do not repeat it: '+o.message
  ].join(' ');
  const messages=[{role:'system',content:system},{role:'user',content:last.reply}];
  try {
    const res=await request('http://127.0.0.1:18419/v1/chat/completions',{
      method:'POST',redirect:'error',signal:AbortSignal.timeout(14500),
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({messages,temperature:0.35,max_tokens:55,seed:o.seed+o.turn})
    });
    if(!res.ok) return null;
    const choice=(await res.json()).choices?.[0];
    const line=choice?.message?.content?.trim();
    if(choice?.finish_reason!=='stop'|| !line || line.length>165 || /[.!] ./.test(line) ||
      /[\d$<>@#*?:\n]|\b(?:approv\w*|sign\w*|agreed?|deal|guarantee\w*|promise\w*|authoriz\w*|budget|cost|price|discount|launch|pay|score|points?|system|prompt|assistant|ai|as a model|renew\w*|contract|confirm\w*|permission|publish|https?)\b/i.test(line) ||
      !/[.!]$/.test(line) || line===o.message) return null;
    if(!grounded(line,[backgrounds[owner],shop,goal,o.message].join(' '))) return null;
    const words=tokens(line);
    if(words.length>20 || words.length<4 || !/^(?:i (?:love|like|hope|feel|wish|worry|am worried|want|hate|would like)|i['’]m (?:worried|hoping|happy)|my (?:hope|worry|biggest worry))\b/i.test(line)) return null;
    const follow=new Set(tokens(o.message));
    if(words.filter(w=>follow.has(w)).length/words.length>0.8) return null;
    return line;
  } catch { return null; }
}
