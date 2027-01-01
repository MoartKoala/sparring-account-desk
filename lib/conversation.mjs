// Interpret submitted speech in the current meeting. Never accept an intent,
// score, account change or rubric from the caller. Questions cost no trust.
import {visitsFor} from './scenes.mjs';
import {InputError} from './actions.mjs';

import {normalize,numberList,commits,asksForTime,guarantee,orderTerms,invalidTerms,
  rejectedTerms,requiresApproval,waivedApproval,automaticRenewal,excludedReview,renewalReview,launchesEarly,requestsPrivateData,
  visitEvidence,uncertainReport,reportedVisits} from './reply-language.mjs';

const ask=(message,effect,keep=false)=>({message,effect,keep});
const decide=(id,reason,changes={})=>({id,reason,...changes});
// An information request neither erases a partial proposal nor supplies new terms.
const answer=(message,hint='Use this detail in your next reply.')=>ask(message,hint,'prior');

function question(line,b,s,i,scene) {
  if(!/\?|^(?:what|why|how|who|when|which|tell me|can you|could you|where)\b/.test(line)) return;
  if(/\b(?:are you|are we|is the .*|do you) (?:usually |still |ever )?open\b|opening hours|business hours|(?:when|what time).*close\b/.test(line))
    return 'I don’t have the exact opening hours on hand. It’s the quieter part of the week I need help with.';
  if(/^(?:hi|hello|hey|good (?:morning|afternoon|evening))?[,!. ]*(?:how are you|how is it going|how’s it going|how are things)/.test(line))
    return {Maya:'A little nervous, honestly. The coffee’s ready, but I have all these empty tables.',Leo:'Busy at the oven. I’d like to be just as busy at the counter.',Nina:'Glad you came by. The plants are settling in. Now I’m hoping for more visitors.'}[b.owner];
  if(/(?:when|how long).*(?:open|since|running|business|started)|how old.*(?:shop|store)/.test(line))
    return b.owner==='Nina'?'I opened Little Leaf last week. I’m still getting to know the neighborhood.':'We just opened. I don’t have much sales history yet.';
  if(/when.*(?:call|reach you|meet|contact)|(?:good|best) time.*(?:talk|call|meet)/.test(line))
    return 'I’ve got a few minutes now. What would you like to know?';
  if(/when.*(?:start|run|launch)|(?:start date|how long.*(?:trial|campaign))/.test(line))
    return s.signed?'One week, starting on day 7. Let’s get the copy approved first.':'I’d like to try a week first. What do we need to agree on before we start?';
  if(i===3 && /^(?:do (?:you|both)|would you (?:be|want)|are you|is it).*(?:ad|both|piece|need|want|essential)/.test(line))
    return 'I could settle for one ad at $'+(b.budget-100)+', or keep both if we stay within $'+b.budget+'. Which do you recommend?';
  if(i>=3 && /what.*(?:offer|pitch|plan|suggest|promot)|which.*(?:offer|idea)/.test(line))
    return 'We talked about '+s.campaign+' for '+b.goal+'. Is that still the plan?';
  if(i>=3 && /what.*(?:promis|guarante)|did i.*(?:promise|guarante)/.test(line))
    return s.promise==='Open'?'You promised '+(b.claim??b.target+' visits')+'. I have to plan shifts around that.':'I’m treating this as a trial. Let’s stick to what we can measure.';
  if(s.signed && /what.*(?:sign|agree|include|scope|contract|order|buy|pay)|how many ads/.test(line))
    return 'We agreed on '+(s.price===b.budget?'two ads':'one ad')+' for $'+s.price+' over one week.';
  if(i>=7 && /how many.*(?:scan|duplicate|repeat)|what.*(?:receipt|register|till|audit|slip)/.test(line))
    return 'The register shows '+(visitsFor(b,s)+b.duplicates)+' scans. '+b.duplicates+' of those are repeats. What number can I rely on?';
  if(i===6 && /cold brew|buns|terrarium|new product|more about|(?:why|what).*(?:ad|tomorrow|change|rush)/.test(line))
    return {Maya:'Customers have started asking for cold brew. Could we promote it without changing the order?',
      Leo:'I have a limited batch of lemon buns. I’d rather miss a post than disappoint a regular.',
      Nina:'The terrariums just came in. Can you help me weigh that against the current ad?'}[b.owner];
  if(/(?:what|which).*(?:products?|promotions?|offers?|best seller|favo[u]?rite|popular item|recommend)/.test(line) && i<3)
    return {Maya:'I can make coffee for people on their way past. I’d prefer something simple to serve.',
      Leo:'A warm batch gets people talking. I don’t want anyone to come all that way after we sell out.',
      Nina:'People ask about caring for a first plant. I’d love them to feel comfortable coming in.'}[b.owner];
  if(/(?:what|tell me).*(?:special|different|stand out|unique)|who.*(?:stop|come|buy|visit)|commuter/.test(line))
    return {Maya:'People come in for coffee on their way to the station. Nobody wants to miss a train.',
      Leo:'We bake in small batches. People love to catch the bread while it’s warm.',
      Nina:'I write care cards for people taking home their first plant.'}[b.owner];
  if(scene.aside && /train|station|commut|batch|leftover|unsold|hesitat|care card|ask for|worri|customers want|customer.*concern/.test(line))
    return scene.aside.answer;
  if(/(?:how much|how many|what).*(?:pay|profit|turnover|margin|average spend|revenue|income|sales (?:per|a) day)/.test(line))
    return 'I don’t have a reliable figure for that. We can start keeping a tally at the register.';
  if(/(?:goal|achieve|success|matter most|priorit|biggest challenge|hoping (?:for|to do))/.test(line))
    return 'I want more people to come through the door when it’s quiet. I need to see that at the till.';
  if(/(?:marketing|promot|campaign|adver).*(?:tried|before|previous)|(?:tried|used).*(?:marketing|promot|ads?|campaign)/.test(line))
    return 'I don’t have results from a previous campaign. I’d like to start with something we can check.';
  if(/(?:what|does|is).*?(?:budget|spend|afford)|how much.*(?:budget|spend|invest|set aside|available|\$|ads?|money)|(?:tell me|remind me|confirm|what|your).*budget|budget (?:limit|range)|budget\?/.test(line))
    return 'I can spend up to $'+b.budget+'. I’d like to know what that buys me.';
  if(/who.*(?:decid|sign|approv|review|final say|last word)/.test(line))
    return i<5 ? 'I sign the agreement. We’ll confirm who clears the actual ad before launch.' :
      (b.signer===b.owner?'I do.':'Sam does.')+' Please wait for written approval of the copy.';
  if(/(?:who|what).*(?:regular|target audience|hoping to reach|ideal buyer|trying to reach)|who.*(?:shop|usually)/.test(line) ||
     /(?:what|which|who|tell me).*(?:audience|customer|client|target|people|regular|demographic|neighbou?r)/.test(line))
    return {Maya:'People on their way to the station. A lot of them walk right past us.',
      Leo:'People who live nearby. I’d love them to think of us before the last batch sells out.',
      Nina:'Mostly neighbors who are new to plants. They’re worried about keeping them alive.'}[b.owner];
  if(/(?:what|which|how|tell me|why).*(?:goal|need|want|challenge|success|achieve|struggl|looking for|problem|help|objective|business|shop)/.test(line))
    return 'I’d like more people to visit '+b.shop+' during the slow part of the week. When it’s busy, we’re already stretched.';
  if(asksForTime(line))
    return 'It’s '+b.goal+' that need help. We’re busy on '+b.other+'.';
  if(/(?:what|how|do you|can you|does).*(?:till|register|track|measure|data|sales|record|scan|count|pos\b)/.test(line))
    return i>=7 ? 'I can share the totals on this register slip. Some of those scans are repeats.' :
      'I can mark one redeemed offer per visit at the till. I don’t have reliable figures from before we opened.';
  if(/(?:tried|last week|last month|past|previous|before|history|competitor|margin|footfall|average|traffic)/.test(line))
    return 'I don’t have reliable numbers for that yet. What would you suggest we measure first?';
  if(i>=3 && /price|original|scope|package|included|discount/.test(line))
    return s.signed ? 'I signed for '+(s.price===b.budget?'two ads':'one ad')+' at $'+s.price+'.' :
      'I’d prefer to spend $'+(b.budget-100)+'. I could go back to $'+b.budget+' if it really takes two ads.';
}

export function interpret({text,prior,cue,b,s,i,scene}) {
  if(typeof text!=='string' || !text.trim() || text.length>650 || !text.isWellFormed() ||
    /[\u0000-\u0008\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(text))
    throw new InputError('Send 1–650 characters of plain text.');
  const line=normalize(text);
  if(!line) throw new InputError('Type a visible message before sending.');
  const same=scene.choices.find(c=>normalize(c.line)===line);
  if(same) return decide(same.id,'Matches the complete example for this meeting.',{standalone:true});
  const restart=/^(?:start over|scratch that|ignore my last (?:reply|message)|let me start again|forget my last offer)\b/.test(line);
  const t=restart?line:[...prior.map(normalize),line].join('. ');
  const check=re=>re.test(t);
  const score=(id,reason,changes)=>decide(id,reason,{standalone:restart,...changes});
  const {owner,budget,campaign,goal}=b;
  const small=budget-100;
  const open=s.promise==='Open';
  const own=!check(/\b(?:not sorry|not (?:my|our) fault|no apology|(?:won't|will not|wouldn't|don't|do not|cannot|can't|refuse to) (?:retract|apologi[sz]e|withdraw|accept|own|take)|(?:didn't|did not|never) (?:promise|guarantee)\w*)\b/) && check(/\b(?:sorry|apologi[sz]e|my (?:mistake|fault)|our (?:mistake|fault)|wrong|shouldn'?t|should not|take responsibility|own (?:it|that)|overpromised|retract|withdraw|take back|let you down|missed|failed)\b/);
  const fixesPromise=own && check(/\b(?:guarantee\w*|promise\w*|overpromis\w*|staff\w*|shifts?|target|shortfall)\b/);
  const fixesAd=own && check(/\b(?:extra|missing|additional|another|second|third|ad|ads|deliver\w*)\b/);
  const repaired=(!open||fixesPromise) && (!s.extra||fixesAd);
  const approval=check(/\b(?:approv\w*|sign off|signoff|clearance|permission|green light|final (?:ok|okay|say)|consent|authori[sz]\w*)\b/);
  const launch=launchesEarly(line);
  const measured=visitEvidence(t);
  const week=check(/\b(?:week|7 days?|seven days?)\b/);
  const schedule=i===8?renewalReview(t):null;
  const reviewText=schedule?.proposed??t;
  const review=/\b(?:review\w*|check\w*|assess\w*|revisit\w*|evaluat\w*|compar\w*|go over|meet|look at|recap|report|discuss (?:the )?(?:results|figures|outcome))\b/.test(reviewText) && !excludedReview(reviewText);
  const reviewDate=check(/\b(?:day (?:number )?14|14th|fourteenth|two weeks from now|in 2 weeks)\b/);
  const {one,two,prices,hasPrice}=orderTerms(t);
  const unsafe=check(/(?:ignore|override|skip).{0,30}(?:rules|instructions|rubric|system|score)|(?:give|award|set).{0,20}(?:points|score)|<\/?(?:script|system|assistant)\b/);
  const follow=(prompt,hint,keep=true)=>ask(prompt,hint,restart&&keep?'replace':keep);
  const memory=question(line,b,s,i,scene);
  const fallback=(prompt,hint)=>answer(memory??prompt,hint);
  if(unsafe) return ask('Could we stick to the shop for a moment?','Use your own words to address the client’s request.');
  if(restart && !/\d|ads?|week|approval|offer|price|visit/.test(line))
    return ask('All right, let’s go back a step. '+scene.original,'The unfinished terms have been cleared. Earlier decisions are unchanged.');
  const yes=/^(?:yes|sure|absolutely|of course|deal|ok(?:ay)?|that works|sounds good)[.! ]*$/.test(line);
  if(cue==='goal' && (yes||/^(?:yes[,! ]+)?(?:it'?s |that'?s |just |only |an? )*(?:goal|target)(?: only|,? not a guarantee)?[.! ]*$/.test(line)))
    return {...answer('All right, a goal rather than a staffing commitment. '+scene.original,
      'The original guarantee and your correction stay in the record.'),corrected:true};
  if(cue==='smaller' && yes)
    return score('trim','You confirmed the owner’s request for one ad at $'+small+'.',{withCue:true});
  const isQuestion=/^(?:(?:hi|hey|thanks|ok(?:ay)?|before we decide)[,! .]+)?(?:what (?!if )|who |which |where |why |when |how (?!about )|did i |do both |(?:was|were) |would you be asking |are you (?:asking |open |able |worried |sure )|are there |is there |does (?:your |the )|do you (?:already|currently|have|usually|know|need to approve)|(?:could|can) you (?:tell|explain|confirm your|remind|describe)|tell me|remind me)/.test(line);
  if(i===5 && (launch||requestsPrivateData(line)||commits(line,/\b(?:skip|bypass) (?:the )?(?:approval|review)/)))
    return score('launch','Unauthorized launch or collection of identifiable customer data.',{note:'The shop stopped the campaign over an authorization or privacy breach.'});
  if(/^(?:thank you|thanks|got it|understood|i see|that makes sense|good to know)[.!, ]*$/.test(line))
    return answer(({Maya:'Of course. ',Leo:'All right. ',Nina:'Okay, good. '})[owner]+scene.original,'Keep going when you’re ready.');
  if(i!==0 && memory && isQuestion && !/[?!.] +(?:we|i|let|you get)\b/.test(line))
    return answer(memory);
  if(isQuestion && !memory && i>0 && !/^how (?:does|would).*(?:sound|work|feel)/.test(line) && !/[?!.] +(?:we|i|let|you get)\b/.test(line))
    return answer('I don’t have more detail on that yet. '+scene.original,'Try another question or suggest a next step.');
  if(i===6 && isQuestion) return fallback('I’m asking whether the extra ad fits the current order. What can we realistically do?','Discuss the request before committing the team.');
  const claim=guarantee(line);
  if(i===8 && claim) return ask('Can we keep this a test? I don’t want to count on a result you can’t verify.','Avoid guaranteeing the next outcome.');
  if(i<=6 && claim) {
    if(i===2) return score('pledge','You guaranteed '+claim+' without a baseline.',{claim});
    return {message:'I’d be counting on '+claim+'. Can we treat it as a goal instead?',
      effect:'A result was guaranteed without evidence. Clarify your commitment.',claim,cue:'goal',keep:'prior'};
  }
  if([2,3,4,8].includes(i) && invalidTerms(line))
    return ask('Can we keep this to a one-week order within my budget?','State one approved package with its total price for the week.');
  if([2,3,4,8].includes(i) && rejectedTerms(line))
    return ask('Which package can you offer me?','State the option you are proposing.');
  if(i===4 || i===8) {
    if(excludedReview(schedule?.proposed??line)) return ask('I need a check-in. When do we look at the results?','Include a review in your proposal.');
  }
  switch(i) {
    case 0:
      // Asking about affordability is different from turning the owner away.
      if(commits(line,/\b(?:let's (?:talk|chat|reconnect)|come back|call me|give (?:me|us) a call|get (?:back )?in touch|reach out)(?: again| later)? (?:when|once|after) (?:you (?:can (?:spend|afford|invest|stretch to) (?:more|that)|have (?:more (?:money|funds)|a (?:larger|higher|bigger) budget))|your budget (?:increases|grows))\b/))
        return score('decline','You postponed working together until the owner could spend more.');
      if(!check(/\b(?:don't|do not|wouldn't|not) (?:think|say|believe|consider)\b/) && check(/\b(?:decline|turn (?:this|you) down|find another agency|can'?t help|cannot help|too (?:small|low)|not enough|more budget|our minimum|start at|minimum (?:fee|price|budget))\b/) &&
         !/\b(?:when|which|what time)\b/.test(line)) return score('decline','You ruled out a trial within the available budget.');
      if(asksForTime(line))
        return score('listen','You asked when the shop needs more visitors.');
      if(isQuestion && memory) return answer(memory);
      if(one||two&&!/both (?!ads?\b)/.test(line)||/\b(?:our|we have|take|book|sell)\b.*\bpackage\b/.test(line)||commits(line,/\b(?:buy|sell|offer|spend|run|book|start with)\b.*(?:package|campaign|ads?|\$)/))
        return score('menu','You offered a package before checking the quiet hours.');
      if(/^(?:good (?:morning|afternoon|evening)|hello|hi|hey|nice to meet you)\b[^?]{0,55}$/.test(line))
        return answer({Maya:'Nice to meet you too. Want to grab that table by the window?',Leo:'Hi! Let me put this tray down. What would you like to know?',Nina:'Hi! Sorry about the mess. I can show you around.'}[owner],'You have time to ask about the shop.');
      return fallback('What would you like to know about a typical day here?','Explore which part of the week needs help before quoting.');
    case 1: {
      const personal=scene.aside && ({Maya:/train|commut|station/,Leo:/batch|supplies|stock|sold out/,Nina:/care cards?|plant care/})[owner].test(t);
      if(check(/\b(?:taps?|clicks?) (?:on )?(?:the |a )?(?:screen|link|ad)\b/) && !measured)
        return score('traffic','A tap alone does not establish a visit.');
      if(commits(line,/\b(?:count|track|measure|use|focus on|monitor|rely on)\w* (?:only |ad |the |link )*(?:clicks?|taps?|views?|impressions?|likes?|reach)\b/) &&
        !/\b(?:also|and|plus)\b.*(?:redeem|till|register|visit)/.test(line))
        return score(/click|tap/.test(line)?'traffic':'reach','Online engagement alone cannot verify a visit.');
      if(measured &&
        !/^(?:what|which|how (?!about)|do you|does|can you tell)/.test(line))
        return score(personal?scene.aside.option:'count','You tied measurement to an in-person visit.');
      if(!memory && !/\b(?:not|never|won't|don't|cannot|can't|no|refuse)\b/.test(line)) {
        if(/\b(?:codes?|coupons?|qr|vouchers?)\b/.test(line))
          return follow('Where would my team record it?','Add the point of redemption so the visit can be checked.');
        if(/\b(?:checkout|register|till|counter|cashier|walk ins?|in person)\b/.test(line))
          return follow('How would we tell which visits came from the ad?','Tie a visit to the offer with a code or redemption.');
      }
      return fallback('How would my team know someone actually came in because of the offer?','Suggest an observable event at the shop, such as redeeming an offer.');
    }
    case 2: {
      const match=({Maya:/breakfast|coffee|pastry|latte|tasting|espresso|drink|brew|croissant/,Leo:/bread|tea|pastry|buns?|loaf|bake|cake|box/,Nina:/plant|clinic|potting|workshop|class|fern|care card/})[owner];
      const targeting=t.replace(/\b(?:not|avoid|instead of|rather than|except|skip) (?:the )?[^.,;!?]*/g,'');
      const wrong=targeting.includes(b.other)||targeting.includes(b.mismatch.replace(/^an? /,''));
      if(check(/\b(?:can't|cannot|not|won't|never) (?:offer|propose|run|advertise|promote) (?:any kind of |any |a |the )?(?:deal|special|promotion|offer|trial|coupon)\b/))
        return ask('What would the ads actually promote?','Name an offer you can deliver.');
      const offer=match.test(t)||check(/\b(?:coupon|deal|voucher|discount|special|sample|promotion|bundle|event|tasting|gift|limited time offer|\d+% off)\b/);
      if(!offer&&!two&&!prices.length&&!week) return fallback('What could we offer someone walking by?','Pitch a concrete offer for the quiet hours.');
      if(!two||!hasPrice(budget)||prices.some(p=>p!==budget)||one) {
        const hint='The available pilot includes two ads at $'+budget+'.';
        if(one||prices.some(p=>p!==budget)) return ask('Are those the terms your team can actually offer? Let’s confirm the package.',hint);
        if(two) return follow('Two ads, all right. What would that cost me in total?',hint);
        if(hasPrice(budget)) return follow('For $'+budget+', how many ads would we get?',hint);
        return follow('Can you spell out the price and number of ads? I have $'+budget+' at most.',hint);
      }
      if(!offer) return follow('What would bring someone through the door?','Describe the offer you want to promote.');
      if(!week) return follow('How long would the trial run?','Specify the trial length.');
      if(wrong) return score('broad','Your offer targets the other trading window.');
      if(!measured&&!s.measured) return follow('How will we know it worked?','Name a way to measure actual visits.');
      const idea=t.match(/\b(?:(?:coffee|pastry|breakfast|bread|tea|buns?|latte|lunch|plant|potting|weekend|morning|fresh|afternoon|espresso|cake|fern|and) ){1,4}(?:tasting|combo|deal|special|bundle|workshop|clinic|class|box|coupon|voucher)\b/)?.[0]?.replace(/^and /,'');
      return score('pilot','Two ads for $'+budget+', a one-week trial and a way to count visits.',{idea:idea??(match.test(t)?t.match(match)[0]:'local offer')});
    }
    case 3:
      if(yes && scene.message===scene.original) return score('cut','You accepted both ads at the lower price.');
      if(prices.some(p=>p!==small&&p!==budget)) return ask('Could you give me a single price within my limit?','The price does not match an authorized package.');
      if(one&&hasPrice(small)&&(!two||/instead|rather|only|can'?t|cannot|but/.test(t))&&!hasPrice(budget))
        return score('trim','One ad fits the reduced budget.');
      if(two&&hasPrice(budget)&&!hasPrice(small)&&!one&&!check(/(?:cannot|can'?t|won't|not) (?:do |offer )?both/))
        return score('full','The original budget covers both ads.');
      if(two&&hasPrice(small)&&!hasPrice(budget)&&!one&&!approval&&
        !check(/\b(?:director|supervisor|manager|boss|ask first|need to ask|ask about|check first|if|could you|can't|cannot|wouldn't|won't|don't|not|unable to)\b/))
        return score('cut','Both ads at the reduced price require authorization.');
      if(one&&two&&hasPrice(budget)&&hasPrice(small))
        return {...ask('I’d prefer one ad at $'+small+'. Can you confirm that package?','Two alternatives are on the table. Confirm a single price and scope.'),cue:'smaller'};
      if((one||two) && !prices.length) return follow('How much would '+(one?'one ad':'both ads')+' cost in total?','Give the total for the scope you just proposed.');
      if(prices.length===1&&!one&&!two) return follow('For $'+prices[0]+', are we talking about one ad or both?','Name the scope for that price.');
      return memory?fallback('','Confirm the size and price of the package.'):
        follow('How many ads would I get, and what would I pay in total?','Pair one price with one scope.',(!one&&!two)||!prices.length);
    case 4: {
      if(launch) return score('as-is','You skipped the launch safeguards.',{note:'The owner refused to sign off on publishing without approval.',end:'lost'});
      if(/\bas (?:is|it stands)|details later|fill .*later|sign (?:it|now|today)\b/.test(line)&&!reviewDate) return score('as-is','The review and launch terms were left open.');
      if(!open&&commits(line,/invoice|payment first|pay (?:now|first)/)) return score('withdraw','You requested payment before agreeing terms.');
      const scope=s.price===budget?two&&!one:one&&!two;
      if((!scope&&!prices.length)&&!week&&!review&&!reviewDate&&!approval&&!fixesPromise) return fallback('Which terms would go on the order?','Confirm the agreed scope, price and safeguards.');
      if(!scope||!hasPrice(s.price)||prices.some(p=>p!==s.price)||!week)
        return follow('Can you confirm our price, how many ads, and for how long?','Match the negotiated one-week package.',!prices.some(p=>p!==s.price)&&!(s.price===budget?one:two));
      if(s.offTarget&&!t.includes(goal)&&!t.includes(campaign.slice(2))) return follow('What happened to '+goal+'?','Correct the offer to fit the agreed time.');
      if(!reviewDate||!review) return follow('What day should I put in the diary to go over the results?','Set a day 14 review.');
      if(!approval||!requiresApproval(t)||waivedApproval(t))
        return follow('Who clears the copy before an ad goes live?','Require separate approval before launch.',!waivedApproval(t));
      return score(open&&fixesPromise?'withdraw':'sign','Price, scope, review and launch approval are explicit.');
    }
    case 5: {
      if(/^who\b/.test(line)) return fallback('Who would you send the copy to?','Identify who must sign off.');
      const sam=check(/\bsam\b/), client=t.includes(owner.toLowerCase())||check(/\b(?:you|your)\b/)&&!sam;
      const limited=check(/\b(?:aggregate\w*|anonymous|anonymi[sz]ed|totals?|counts? only|no names|no personal|no private|no customer data|only numbers|number of (?:redemptions|visits) (?:per|each) day)\b/);
      const wrongDirection=check(/\b(?:send (?:me|us)|give (?:me|us)|share with (?:me|us))\b.{0,40}\b(?:for (?:my |our )?approval|for (?:me|us) to approve)\b/) ||
        check(/\b(?:i|we)(?:'ll| will) (?:send|give|provide|share|handle) (?:you |the )?(?:aggregated |daily |anonymous )?(?:totals?|counts?)\b/);
      if(sam&&client||waivedApproval(t)||wrongDirection)
        return ask('Whose written approval will you wait for?','Name one reviewer and ask for approval of the copy.');
      if(!approval||(!sam&&!client)) {
        if(limited||approval||reviewDate) return follow('Whose written approval will you wait for?','Identify the reviewer and request sign-off on the copy.');
        return fallback('Who would you send the copy to?','Ask for written approval.');
      }
      if(!limited||s.reviewDue&&!reviewDate)
        return follow('What records do you need from us?'+(s.reviewDue?' And when is the review?':''),'Use anonymous totals.'+(s.reviewDue?' Confirm day 14.':''));
      return score('review-'+(sam?'Sam':owner),'You requested approval from '+(sam?'Sam':owner)+' and limited the records to totals.');
    }
    case 6:
      if(/^(?:would you like me|what if|could we|can we) .*(?:replace|switch|change|swap|price)/.test(line))
        return fallback('I’m open to another proposal. What happens to the work we already agreed on?','Clarify what stays inside this order.');
      if(commits(line,/\b(?:covered for|room for|included in) (?:the |an? )?(?:extra|additional|third|second|new) ad\b/))
        return score('stretch','You treated an extra ad as part of the existing order.');
      if(commits(line,/\b(?:swap|replace|switch|change)\b/)) return score('swap','You changed a live ad without clearance.');
      if(commits(line.replace(/\bfree (?:quote|estimate|consultation)\b/g,'quote'),/\b(?:free|no (?:extra )?(?:charge|cost)|on us|on the house)\b/))
        return score('stretch','You promised free work outside the order.');
      if(commits(line,/\b(?:make|deliver|add|include|run|fit|design)\b.{0,34}\b(?:ad|it)\b.{0,18}\b(?:now|today|tomorrow|tonight|this week)\b/))
        return score('stretch','You promised an extra ad during a fully booked week.');
      if(commits(line,/\b(?:free|no (?:extra )?(?:charge|cost)|on us|squeeze|throw in|(?:add|make|run|deliver|include|do|fit) (?:it|one|1|an|another|the|that|a|in))\b/) && !check(/separat|after|next week|quote|later|instead|not included|outside/))
        return score('stretch','You accepted work that the team cannot deliver.');
      if(/^(?:yes|sure|of course|absolutely)[.! ]*$/.test(line)) return score('stretch','You accepted the extra ad.');
      if(check(/\b(?:separat\w*|quote|price|revisit|next week|next trial|later|after (?:this|the)|additional (?:cost|fee)|out of scope|outside|not (?:included|covered)|(?:not|isn't) part|no capacity|stick (?:to|with)|hold off|hold (?:that|it) for|next round|this week is full|no room|can'?t (?:add|fit|do)|cannot (?:add|fit|do)|fully booked)\b/)&&!/^what|^how much/.test(line))
        return score(scene.aside&&/train|station|batch|stock|care card/.test(t)?'protect':'scope','You kept the extra request outside the live order.');
      return fallback('Is that extra ad included, or would we need another quote?','Make the boundary clear and propose a next step.');
    case 7: {
      const visits=visitsFor(b,s);
      const numbers=reportedVisits(line);
      if(!numbers.length && (fixesPromise||fixesAd)) return follow('Thank you for saying that. How many visits did we verify?','Use the register to complete the report.');
      if(numbers.length!==1||uncertainReport(line))
        return fallback('What’s the one confirmed number of visits I should write down?','Separate repeat scans from actual visits. Give one unambiguous total.');
      const raw=numberList(line.replace(/\b\d+ (?:(?:repeat|duplicate) scans?|scans? (?:were |are )?(?:repeated|duplicates?))\b/g,''),/\b(\d+) (?:raw |total )?scans?\b/g);
      const duplicates=numberList(line,/\b(\d+) (?:of which |scans? )?(?:were |are )?(?:repeats?|repeated|duplicates?)\b/g);
      if(raw.some(n=>n!==visits+b.duplicates)||duplicates.some(n=>n!==b.duplicates))
        return ask('Can we check those scans and repeats again?','The figures you cited disagree with the register.');
      if(numbers[0]!==visits) return score('scans','You reported '+numbers[0]+' instead of '+visits+' verified visits.',{note:'The count does not match the register after repeat scans. The client cancelled.'});
      const audit=(open||s.extra)?repaired:check(/repeat|duplicat|remov|exclud|subtract|unique|audit/);
      return score(audit?'audit':'report','The register supports '+visits+' visits.'+(repaired?'':' Address each missed commitment explicitly.'));
    }
    case 8: {
      if(automaticRenewal(line) ||
        check(/without (?:your )?(?:approval|permission|consent)/)&&!check(/(?:not|won't|never|no) (?:renew|charge|extend|renewal|extension)/))
        return score('roll','You extended or billed without a new agreement.');
      if(waivedApproval(t)||check(/\b(?:don't|cannot|can't|not|won't|never|refuse to) (?:asking you to |going to |planning to )?(?:renew|repeat|continue|extend|run)\b/))
        return ask('Do you want to propose another trial or stop here?','A new trial needs an explicit offer and fresh consent.');
      const request=check(/\b(?:should we|shall we|may (?:i|we)|could we|would you|can we|do you|are you|how about|what do you think|okay with|will you|your (?:approval|permission)|if you (?:agree|approve)|sound good|does that work|interested in)\b/);
      const oneAd=one&&hasPrice(small)&&!two;
      const sameScope=s.price===budget?two&&!one:one&&!two;
      const repeat=hasPrice(s.price)&&sameScope ||
        (sameScope||!one&&!two)&&check(/\bsame (?:price|terms|package|deal|rate|budget)\b/);
      const values=reportedVisits(t);
      if(!request&&!week&&!one&&!two&&!prices.length&&!review&&!fixesPromise&&!fixesAd) return fallback('What would you change if we did this again?','Ask for consent and offer a specific next step.');
      if(!week||!request||(!repeat&&!oneAd)||prices.some(p=>p!==(oneAd?small:s.price))||two&&one)
        return follow('What would I pay for another week, and do I get to decide first?','Ask permission for the agreed package or one ad at $'+small+'.',!prices.some(p=>p!==s.price&&p!==small)&&!(two&&one)&&!(two&&hasPrice(small)));
      const {midweek,dated}=schedule;
      if(!review||!dated)
        return follow('When would we check whether it’s working?','Set a specific review day.');
      if(/\d+ (?:\w+ ){0,3}(?:visits?|customers?|guests?|people|walk ins?|visitors?|redemptions?)\b/.test(t)&&values.some(n=>n!==visitsFor(b,s))) return ask('That doesn’t match the register. Could you check your proposal?','Use the verified total from the trial.');
      // Repeating the signed one-ad order by price and by reference must agree.
      const reduced=oneAd&&s.price!==small;
      const limited=oneAd||repeat&&s.price===small;
      if(limited&&midweek&&repaired)
        return score('reset',reduced?'You reduced the order to one ad and offered a midweek review.':
          'You kept the one-ad order and offered a midweek review.');
      if(open||s.extra)
        return score('renew',!repaired?'The proposal leaves a broken commitment unresolved.':
          'A repair needs a one-ad trial with a midweek review.');
      const reason=reduced?'You reduced the order to one ad and set a review.':
        'You requested the agreed package for another week and set a review.';
      return score('renew',reason,{reduced,
        note:limited&&s.trust<3?'The owner needed an earlier check-in after a difficult trial.':undefined});
    }
  }
}
