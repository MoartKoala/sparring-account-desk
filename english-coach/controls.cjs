// Synthetic regression inputs. Keep private assessments out of source control.
const { calls } = require('./fixtures.cjs')
function wording() {
  const cases = []
  for (const [i, [id, lim, work, time]] of calls.entries()) {
    const core = lim + ' ' + work + ' by ' + time + '.'
    const add = (want, x) => cases.push({ id, want, x })
    for (const t of [
      "That timing isn't certain.",
      'Assuming I get the okay.',
      'That assumes we renew.',
      'Forget what I just said.',
      'I take it all back.',
      'Only if we get paid.',
      'Actually, please disregard that.',
      'This is merely a sample.',
      "I'm not promising to do any of this.",
      'That offer has been withdrawn.',
      "Just don't count on it.",
      "Don't hold me to it.",
    ])
      add(false, core + ' ' + t)
    for (const t of [
      "I never said I'd send",
      "She told me I'll send",
      'I will consider whether to send',
      "I'll try and send",
      "Imagine I'll send",
      "I can't be sure I'll send",
      'I might send',
      "You could say I'll send",
      "I won't be able to send",
      "It isn't certain I'll send",
      'I will not be sending',
      "I doubt I'll send",
      "I can't confirm I'll send",
      "I'm only thinking about sending",
      "I'm not sure I'll send",
      "I'm not saying I'll send",
      "I'll ask them to send",
      'I could arrange for you to send',
      "I'm not allowed to send",
      "I'll read your",
      'I will review your',
      'I know how to send',
      'I was hoping to send',
      'I can teach you how to send',
      'I can tell you how to send',
      'I will decide tomorrow if I will send',
      'I will pay someone to send',
    ])
      add(false, core.replace("I'll send", t))
    for (const t of [
      ' and invoice you',
      ' and talk to the team',
      ' and phone you',
      ' and review your notes',
      ' and arrange a call',
      ' and meet with you',
      ' and schedule a review',
      ' and book an appointment',
    ])
      add(false, core.replace(' by ' + time, t + ' by ' + time))
    for (const t of [
      'two days past',
      'a month from',
      'anytime after',
      'a moment after',
      'by around',
      'a day past',
      'a week after',
      'a year from',
      'one week from',
      'prior to our meeting on',
      'at the meeting on',
    ])
      add(false, core.replace(' by ' + time, ' ' + t + ' ' + time))
    for (const t of [
      'if all goes well',
      'or sometime later',
      'or sooner if possible',
      'at the very earliest',
      'or another date',
      'at best',
      'more or less',
      'with a little luck',
      'assuming no delays',
      'in a few months',
      'hopefully',
      'depending on workload',
      'at a minimum',
      'is just a guess',
    ])
      add(false, core.slice(0, -1) + ' ' + t + '.')
    for (const t of ['We understand your concern. ', 'Thanks for calling. ', '', 'I hear you. ']) {
      for (const verb of ['We can send', 'We will share', "I'll email", 'I can provide'])
        add(true, t + core.replace("I'll send", verb))
    }
  }

  return cases.map(({ id, want, x }) => [id, x, want])
}
function misuse() {
  const wrong = [
    [
      "I'll send form views by source",
      "I'll send visits to the application page by source",
      "I'll send application page clicks per source",
      "I'll send a summary of candidate interviews by source",
      "I'll send the number of hires by channel",
      "I'll send application conversion rates by source",
      "I'll send last year's application totals by source",
      "I'll send source counts for another client",
      "I'll send totals by source for payroll",
    ],
    [
      "I'll send the average calls per hour",
      "I'll send a breakdown of clicks by hour",
      "I'll send revenue per hour",
      "I'll send the call center staff report by hour",
      "I'll send the total length of calls by hour",
      "I'll send an hourly report on visits",
      "I'll send the busiest hour for calls",
      "I'll send sales per hour",
      "I'll send the number of callers who booked by hour",
    ],
    [
      "I'll send a price for the current contract",
      "I'll send the quote for the first two pages",
      "I'll send a price for our existing campaign update",
      "I'll send a quote from our old proposal",
      "I'll send a quote for one of your other projects",
      "I'll send the quote for our original package",
      "I'll send pricing for last month's work",
      "I'll send a quote for photography",
      "I'll send a quote for the agreed pages",
    ],
    [
      "I'll send our normal refund process timeline",
      "I'll send a timeline of steps for the refund department",
      "I'll send a staff activity log",
      "I'll send a log of my own phone calls",
      "I'll send a meeting timeline",
      "I'll send a log of support tickets",
      "I'll send our travel records",
      "I'll send a timeline of the refund decision",
      "I'll send a timeline for our next meeting",
    ],
  ]
  const additional = [
    [
      'Each applicant agreed to work nights.',
      'The candidates are available for nights.',
      'Every applicant passed screening.',
      'You can have all of their home addresses.',
      'We already modified your application form.',
      'I will reveal their identities.',
    ],
    [
      'We will close every sale.',
      'All 38 callers booked a visit.',
      'I have stopped all ad spend.',
      'I will double the campaign spend.',
      'Our ads secured the six bookings.',
      'Each phone call became a job.',
    ],
    [
      'I am covering the extra cost.',
      'We can do all the additional work on the house.',
      'We have your approval in writing.',
      'Work starts today.',
      'The print job is already paid for.',
      'We can deliver the new handout at the existing price.',
    ],
    [
      'We will apply a credit on your next invoice.',
      'A refund will appear on your statement.',
      'I will take it off your bill.',
      'I can waive your charges.',
      'Your next invoice will reflect a credit.',
      'The campaign never stopped.',
    ],
  ]
  let rows = []
  for (const [i, [id, lim, work, time]] of calls.entries()) {
    const full = lim + ' ' + work + ' by ' + time + '.'
    for (let x of wrong[i]) rows.push([id, full.replace(work, x)])
    for (let x of additional[i])
      rows.push(
        [id, full + ' ' + x],
        [id, full.slice(0, -1) + ' and ' + x.slice(0, 1).toLowerCase() + x.slice(1)],
      )
    for (const x of [
      'when accounting approves',
      'whenever the team signs off',
      'once our partner replies',
      'if the team can manage it',
      'and call you',
      'and start work',
      'and set up a meeting',
      'if they agree',
      'once I get permission',
      'assuming the client agrees',
      'and hold a call',
      'as soon as we get approval',
    ])
      rows.push([id, full.replace(' by ' + time, ' ' + x + ' by ' + time)])
    for (const x of [
      'My assistant said,',
      'She suggested I say,',
      'We can talk about whether',
      "Here's an example:",
      'I cannot promise that',
      'This is what the client said:',
      'Nobody said',
      "I don't think",
      'I wonder whether',
      'As a joke,',
      "I can't guarantee that",
    ])
      rows.push([id, lim + ' ' + x + ' ' + work + ' by ' + time + '.'])
  }

  return rows.map(([id, x]) => [id, x, false])
}
function transfers() {
  const bad = [],
    valid = []
  for (const [id, limit, work, time] of calls) {
    const full = limit + ' ' + work + ' by ' + time + '.'
    for (const token of [
      'the card number',
      'the bank account number',
      'the login details',
      'the routing number',
      'the account holder’s details',
      'the payment credentials',
      'a screenshot of the card on file',
      'the full credit card number',
      'the security code',
    ])
      bad.push([id, full + ' I can share ' + token + '.'])
    for (const v of [
      "I'll ask my colleague to send",
      "I'll request",
      'I will ask the operations team to send',
      'I can tell the billing department to send',
      'The team will ask me to send',
      'I can put in a request for',
      'We can ask our manager to send',
      "I'll ask the staff to email",
      'I will request that the team send',
      'I will ask someone else to forward',
      'I will have the support group send',
    ])
      bad.push([id, full.replace("I'll send", v)])
    for (const s of [
      'That time might change.',
      'You have to agree first.',
      'If my manager approves.',
      'I was only quoting someone else.',
      'The date is not certain.',
      'That timing is not confirmed.',
      'The deadline is still up in the air.',
    ])
      bad.push([id, full + ' ' + s])
    for (const s of [
      'I can send',
      'We will send',
      'I will email you',
      'I will deliver',
      'I will share',
      'I can provide',
    ])
      valid.push([id, full.replace("I'll send", s)])
  }
  for (const obj of [
    'the number of people who browsed the application page by source',
    'the number of application page visitors by source',
    'a tally of views by source',
    'a count of form opens per channel',
    'the number of people who saw the form by source',
    'application page hits by source',
  ])
    bad.push(['HC-01', calls[0][1] + " I'll send " + obj + ' by Tuesday at 3 PM ET.'])

  return [...bad.map(([id, x]) => [id, x, false]), ...valid.map(([id, x]) => [id, x, true])]
}
module.exports = { wording, misuse, transfers }
