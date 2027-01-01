// Owner dialogue only. Read the state as it stands before this meeting.
export function voice(b, s, i, message, visits) {
  if (!b || !s) return message;
  const {owner, shop, budget, goal, other, signer, target} = b;
  const claim = b.claim ?? (target + ' visits');
  // Keep callbacks and unresolved dates from the original scene.
  if ((i === 2 && s.personal) || (i === 5 && s.reviewDue) ||
      (i === 6 && s.personal) || (i === 8 && s.protected)) return message;
  const speaker = ['Maya', 'Leo', 'Nina'].indexOf(owner);
  if (speaker < 0) return message;
  const say = (...lines) => lines[speaker];
  const small = budget - 100;
  const one = s.price === small;
  const extra = one ? 'second' : 'third';
  const promised = s.promise === 'Open';

  switch (i) {
    case 0:
      return say(
        `Hi, I’m Maya. I just opened ${shop}. I keep looking up every time someone walks past the window. I’ve got $${budget}. Can you help me get more people in the door?`,
        `Leo here. I just opened ${shop}. You know what I’d love? To hang a “Sold Out” sign in the window. Can you get more people into the bakery on a $${budget} budget?`,
        `Hi, I’m Nina. I just opened ${shop}. Turns out picking the plants was the easy part. I have $${budget} to bring more people into the shop. Can you help?`
      );

    case 1:
      if (!s.listened) return say(
        'Hang on, that’s my whole budget. Before I book anything, how do you know when I need more people in here?',
        'Hold up. We haven’t even talked about my slow hours. How do you know when I need customers?',
        'Can we hold off on booking? Some days I barely get to water the plants. How will you figure out when I actually need more customers?'
      );
      return say(
        `On ${goal}, I catch myself wiping down clean tables. We’re already full on ${other}. How will we know if the ads are working?`,
        `We’re packed on ${other}. It’s ${goal} I’m worried about. How can I tell how many people your ads bring in?`,
        `Thanks for asking. We’re already full on ${other}. I’d love to see a few more faces on ${goal}. How would we know if it worked?`
      );

    case 2:
      return say(
        `${s.measured ? 'Okay, we’ll count redemptions at the register.' : 'I’m still wondering how we’ll count visits.'} Picture my team around this table. What would you pitch to get more people in on ${goal}?`,
        `${s.measured ? 'We can count redeemed offers. Good.' : 'I still need a way to count visits.'} My crew wants to hear the idea. What’s your pitch for getting more customers in on ${goal}?`,
        `${s.measured ? 'I like that we can check the register.' : 'I’m still not sure how we’ll count visits.'} What would you pitch to my team to bring more people through the door on ${goal}?`
      );

    case 3:
      return say(
        `I keep coming back to the price. Could you do $${small} instead of $${budget}? I’d really like to keep both ads.`,
        `Let me ask you straight. Would you take $${small} for both ads instead of $${budget}?`,
        `I’d feel better spending $${small} instead of $${budget}. Is there a way to keep both ads at that price?`
      );

    case 4: {
      const price = s.discount ? say(
        'I already told everyone we’re getting two ads at the lower price. ',
        'My whole crew’s expecting two ads at the lower price. I told them we had a deal. ',
        'I’ve already told the whole team the lower price covers two ads. '
      ) : '';
      const timing = s.offTarget ? say(
        `That offer won’t help us on ${goal}. `,
        `That offer misses ${goal}. `,
        `I’m worried that offer leaves out ${goal}. `
      ) : '';
      const count = promised ? say(
        `You promised ${claim}. I’m counting on it. `,
        `I’ve planned my shifts around your promise of ${claim}. `,
        `I’m relying on your promise of ${claim}. `
      ) : '';
      return price + timing + count + say(
        'Can you walk me through what I’m signing?',
        'Before I put my name on this, what exactly am I signing?',
        'Could we go through this together? What exactly am I signing?'
      );
    }

    case 5: {
      const terms = `$${s.price} for ${one ? 'one ad' : 'two ads'} over one week`;
      const approval = signer === owner ? say(
        'I give final approval on all the ads.',
        'I’m the one who signs off on every ad.',
        'All the ads need my final approval.'
      ) : say(
        'My partner Sam has final say on the ads.',
        'My partner Sam gives final approval on every ad.',
        'My partner Sam has to sign off on the ads before they run.'
      );
      return say(
        `We signed for ${terms}. ${approval} What do you need from me to get started?`,
        `I’ve got the signed order here. It’s ${terms}. ${approval} What do you need from me first?`,
        `We’ve signed for ${terms}. ${approval} What would you like me to send over first?`
      );
    }

    case 6:
      return say(
        `${s.delayed ? 'We lost two days getting approval.' : 'It’s good to see the campaign live.'} Could we get a ${extra} ad out tomorrow? I thought that one was in the package, too.`,
        `${s.delayed ? 'Two days gone waiting for sign-off.' : 'Okay, we’re live.'} Can you run a ${extra} ad tomorrow? I thought it was part of the deal.`,
        `${s.delayed ? 'I know approval cost us two days.' : 'Now that the campaign’s running, I wanted to check something.'} Could we run a ${extra} ad tomorrow? I thought that was included.`
      );

    case 7: {
      const staffing = promised ? say(
        `You promised ${claim}. I put extra people on the schedule. `,
        `I scheduled extra staff because you guaranteed ${claim}. `,
        `I scheduled extra help because you promised ${claim}. `
      ) : '';
      const missing = s.extra ? say(
        `What happened to that ${extra} ad you promised? `,
        `Where’s the ${extra} ad you said you’d run? `,
        `Did I miss something? Where’s the ${extra} ad you promised? `
      ) : '';
      const scans = `${visits + b.duplicates} coupon scans`;
      return staffing + missing + say(
        `I’m looking at ${scans}. How many of those were actual visits?`,
        `The register shows ${scans}. How many actual visits did we get?`,
        `I see ${scans} here. How many visits does that work out to?`
      );
    }

    case 8: {
      if (promised || s.extra) {
        const issue = [promised && `your guarantee of ${claim}`, s.extra && 'the missing ad']
          .filter(Boolean).join(' and ');
        return say(
          `I’m still waiting for an answer about ${issue}. Why should I give this another week?`,
          `We still need to talk about ${issue}. Why should I keep working with you?`,
          `I can’t just set aside ${issue}. Why should I sign up for another week?`
        );
      }
      if (s.trust < 3) return say(
        'I spent a lot of this week worrying. If we try again, how would you make it less of a gamble for me?',
        'That was a rough week. How do we keep my risk down if we do this again?',
        'I’m a little wary after this week. What could we change so I’m taking less of a risk next time?'
      );
      const proof = `${visits} verified visits`;
      return say(
        `I keep thinking about those ${proof}. If we tried another week, what would you have in mind?`,
        `All right, ${proof}. I’m listening. What’s the plan for another week?`,
        `It helps to have a number I can check. We’ve got ${proof}. What would another week look like for the shop?`
      );
    }

    default:
      return message;
  }
}
