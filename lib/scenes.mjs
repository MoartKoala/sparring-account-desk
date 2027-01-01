import {voice} from './voices.mjs';

// Each case keeps the same wording across edits, retries and transports.
// Vary the greeting on the next case, then mix the two sets of meeting lines.
export function sceneFor(b,s,i) {
  const scene=baseScene(b,s,i);
  const variant=b.variation ?? 0;
  const alternate=i===0 ? variant%2===0 : (variant+i)%4<2;
  if(alternate) scene.message=voice(b,s,i,scene.message,visitsFor(b,s));
  return scene;
}

// An optional conversation uncovers one small, practical constraint. The player
// can make a plan around it, then find out whether it survived a rush order.
function baseScene(b,s,i) {
  const {owner,budget,goal,other,signer,campaign,target}=b;
  const claim=b.claim??target+' visits';
  const n=['Maya','Leo','Nina'].indexOf(owner);
  const pick=(...lines)=>lines[n];
  const price='$'+budget, less='$'+(budget-100);
  const extra=s.price===budget ? 'third' : 'second';
  const trial=s.price===budget ? 'two ads' : 'one ad';
  const open=s.promise==='Open';
  const detail=pick('the 8:10 train','the last warm batch','the care cards');
  const aside=(ask,answer,option,line)=>({ask,answer,option,line});
  switch(i) {
    case 0:
      return {message:pick(
        `Oh, hi! You must be from the agency. I’m Maya. I just opened June Coffee. I’ve got ${price}. Can you help me fill a few of these seats?`,
        `Here, try a corner while it’s warm. I’m Leo. I’ve got ${price} to get this bakery going, and a lot of bread to sell. Where would you start?`,
        `Sorry, one second. This fern hates that window. I’m Nina. I opened Little Leaf last week. Can ${price} bring a few more people through that door?`)};
    case 1:
      return {message:(s.listened ? pick(
        `It’s the ${goal}. On ${other} I can barely keep up. How do we tell if an ad brings anyone in?`,
        `See those shelves? On ${other} they’re bare. On ${goal} it’s a very different story. How will we know if we’re selling more?`,
        `On ${other} it’s packed in here. I could use some company on ${goal}, though. Can we tell who actually stops by?`) :
        pick('Hang on. You haven’t asked when I need those seats filled.',
          'Before you spend the whole lot, do you know when I’m throwing bread away?',
          'That’s every dollar I set aside. Don’t you want to know when the shop is quiet?')),
        aside:pick(
          aside('What do people ask for on their way in?', 'The station’s around the corner. People ask if they can get a coffee before the 8:10 train. I can’t promise a time.',
            'train',`Let’s count redemptions in the quiet hours. We can mention the station without promising a wait time.`),
          aside('What happens to a batch that doesn’t sell?', 'The shelter takes it. What hurts is someone making the trip after the last warm batch is gone.',
            'batch','Let’s pick a quiet window and count redemptions. We can say “while supplies last” so nobody makes a wasted trip.'),
          aside('What makes someone hesitate at the counter?', 'They’re afraid they’ll kill the plant. I write a little care card for each one. Nobody knows until they buy.',
            'cards','Can we feature your care cards and count redeemed offers during your quiet hours?'))};
    case 2:
      return {message:(s.personal ? pick('The station idea stuck with me. ', 'I like the idea of being honest about stock. ', 'I found a care card you can show people. ') :
        !s.measured ? 'I still need a way to count actual visits. ' : '')+pick(
          `Let’s say it’s ${goal}. Someone’s walking past with coffee from another place. What would make them try us?`,
          `All right, sell me on it. What would you put in the window for ${goal}?`,
          `I want people to feel like they can come in and ask a silly question. What could we try on ${goal}?`)};
    case 3:
      return {message:pick(
        `I just priced a new grinder. Any chance we could do both ads for ${less} instead of ${price}?`,
        `Flour’s up again. If I bring the budget down to ${less}, do I still get both ads?`,
        `I forgot about the potting soil delivery. Could we keep both ads if I put in ${less} instead of ${price}?`)};
    case 4:
      return {message:(s.discount ? 'I told everyone we get both ads at the lower price. ' : '')+
        (s.offTarget ? `We needed help on ${goal}, remember? ` : '')+
        (open ? `I’m planning shifts around ${claim} you promised. ` : '')+
        pick('Can you walk me through the bit I’m signing?', 'Tell me what we’re shaking hands on.', 'Let me read it back to my team. What exactly are we agreeing to?')};
    case 5:
      return {message:(s.reviewDue ? 'We left the review date blank. Can we settle that now? ' :
        pick(`We’re set for ${trial}. `,`I’ve put aside $${s.price} for this week. `,`So we’re trying ${campaign}. `))+
        (signer===owner ? pick('Let me see the copy before it goes up. I give the final okay.',
          'One thing. I sign off on every word that goes out under this name.', 'Please send the final version to me. I’m the one who approves it.') :
          'Sam, my partner, gets the last word on the ads. I only signed the contract.')};
    case 6:
      return {message:(s.delayed ? 'We’ve already lost two days. ' : '')+pick(
        `My regulars want to see the new cold brew. Could we fit a ${extra} ad in tomorrow? I thought we had room.`,
        `I’ve got a tray of lemon buns coming out tomorrow. We’re covered for a ${extra} ad, right?`,
        `Those tiny terrariums just arrived. Please tell me we can squeeze in a ${extra} ad tomorrow?`),
        aside:s.personal ? aside('Can we go back to '+detail+' for a second?',
          pick('Yes. I’d hate to get a line of commuters expecting instant service.',
            'Right, I don’t want to advertise tomorrow’s buns before I know how many I have.',
            'True, the care cards matter more to new customers than another product photo.'),
          'protect',pick('Let’s keep the station trial running as approved. We can price a cold brew ad once we see the queue.',
            'Let’s stick to the approved batch. We can price another ad when you know what’s left.',
            'Let’s stay with the care cards. I can quote a separate terrarium ad after we review the trial.')) : null};
    case 7: {
      const claims=visitsFor(b,s)+b.duplicates;
      return {message:(open ? `You promised ${claim}. I put another person on shift. ` : '')+
        (s.extra ? 'What happened to the extra ad you promised? ' : '')+pick(
          `I see ${claims} scans here. One regular tried twice because her screen froze. How many visits can I count?`,
          `The till says ${claims} scans. Some tickets went through twice. What number should I put in my book?`,
          `I printed all ${claims} scans. A few look awfully familiar. How many visits did we really get?`)};
    }
    case 8:
      return {message:(open || s.extra ? 'Before I spend another dollar, what about '+[open&&'the shifts I added',s.extra&&'that missing ad'].filter(Boolean).join(' and ')+'?' :
        s.trust<3 ? 'I’m nervous about going through that again. How would you make a second week less risky?' :
        (s.protected ? pick('Nobody was promised a five-minute coffee. I noticed. ',
          'Thanks for checking what we could actually bake. ', 'I’m glad we kept the care cards in the picture. ') : '')+
        pick('Same time next week? Tell me what you’d change first.', 'I’m planning the next bake. Would you run this again?', 'If we try another week, how would we know when to stop?'))};
  }
}
export function visitsFor(b,s) {
  return b.verified-(s.price===b.budget-100 ? 2 : 0)-(s.delayed ? 3 : 0);
}

export function goodbye(b,s,status) {
  const which=['Maya','Leo','Nina'].indexOf(b.owner);
  if(status==='renewed') {
    const yes=['I’ll save you the window seat.', 'I’ll put the coffee on for us.', 'I’ll clear a space by the ferns.'][which];
    return `Okay. $${s.renewal} for another week. ${yes}`;
  }
  if(status==='lost') return ['I think I’ll keep looking. Thanks for coming by.', 'I can’t sign that. Take some bread for the road.', 'I’m going to sit with this one. No deal today.'][which];
  if(status==='cancelled') return 'Please stop the campaign. I need to be able to trust what goes out in my name.';
  return ['Let’s leave it here. I need to think about what I can afford to risk again.',
    'I’ll handle next week myself. We’re done for now.', 'I won’t be signing for another week. I need some space.'][which];
}

// Keep action IDs stable for reproducible agent runs while giving the player
// words that fit the person across the counter.
export function phrasing(b,s,id,line) {
  const {owner,budget,goal}=b;
  const copy={
    listen:['I’d love to. When do you have the most empty seats?',
      'Thanks, Leo. At what point in the day do you start worrying about leftovers?',
      'That depends. When do you wish the bell over that door would ring more often?'],
    menu:[`That covers our two-ad package. Shall I pencil you in?`,
      `I’d use the whole $${budget} to show off this bread in two ads. Ready to book?`,
      `I can get two ads up for $${budget}. Which plant should we photograph?`],
    decline:['I usually start at $900. Give me a call when you can stretch to that.',
      'We’d need $900 to make a start. Maybe after the holiday rush?',
      'We start at $900. I’ll leave my card for another time.'],
    reach:['Let’s count ad views. You’ll get a number every morning.',
      'I’d count views of the bread photos. You could check before the ovens heat up.',
      'Let’s track views. You’ll see exactly how many people saw the plants.'],
    traffic:['I’d count taps on the coffee offer. The ad platform does that for us.',
      'We can count clicks on the bakery link instead of making you keep a tally.',
      'How about counting taps for directions to the shop?'],
    trim:[`Let’s keep $${budget-100} for one ad. Same review date, more room for that grinder.`,
      `Keep the extra $100 for flour. One ad for $${budget-100}, same review date?`,
      `We can do one ad for $${budget-100} and keep the review on day 14. That leaves room for soil.`],
    stretch:['I’ll get the cold brew ad made tonight. No extra charge.',
      'Send a photo of those buns. I’ll get another ad made tonight for free.',
      'I can squeeze in a terrarium ad tonight. It’s on us.'],
    swap:['I’ll swap a live ad for the cold brew right now.',
      'I’ll switch a live ad to the lemon buns right away.',
      'I’ll change a live ad to feature the terrariums now.']
  };
  if(id==='count' && s.listened) return [
    'Can we count offer redemptions at the till during those hours?',
    `Could the team mark one tally per redeemed offer on ${goal}?`,
    `How about counting each visit with a redeemed offer on ${goal}?`
  ][{Maya:0,Leo:1,Nina:2}[owner]];
  return copy[id]?.[{Maya:0,Leo:1,Nina:2}[owner]]??line;
}
