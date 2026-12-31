import {
  authority,
  excludesIdentity,
  offer,
  attachesTime,
  reservation,
  disclaimsOffer,
} from './approval.mjs'
import { clauses, independentClaim } from './assertions.mjs'
import { checkClaims, privacy } from './boundaries.mjs'
import model from './model.json' with { type: 'json' }
import { normal, features } from './features.mjs'
import { forward } from './neural.mjs'
export function infer(s) {
  const { p } = forward(model, features(s), 1 / 256)
  return Object.fromEntries(model.labels.map((key, i) => [key, p[i]]))
}
const cases = {
  'HC-01': {
    who: 'Operations schedules the night shift. An application tells us who applied, not who showed up.',
    ask: 'Can I tell the owner that every shift will be covered?',
    limit: 'Tell me who can actually put people on the night shift.',
    work: 'Offer a count of applications from each source.',
    follow: 'Which sources should we compare first if no one has started a night shift?',
    report: 'Applications by source',
    clock: 'Tuesday at 3 PM ET',
    hour: 15,
    zone: 'et',
    day: 'tue',
    topic:
      /\b(?:staff\w*|cover\w*|hire[sd]?|hiring|placements?|workers?|crew|night\w*|shifts?|heads?|headcount|starts?|vacanc\w+|positions?|fill\w*|people|recruits?|employees?|show up|roster)\b/,
    item: /\b(?:sources?|channels?|origins?|where .{0,30}(?:came|come|from)|referr\w+|traffic|platforms?|campaigns?|breakdown by site|referral|medium|where each|by site|each site|per site)\b/,
    content:
      /\b(?:count\w*|total\w*|numbers?|split|breakdown|break down|report|summary|summari\w+|audit|table|tally|volume|submissions?|applications?|applicants?|leads?|forms?|results?|aggregate\w*|stats|figures|data|analytics)\b/,
  },
  'ARCH-01': {
    who: 'Dispatch books jobs. The 38 calls tell us how often the phone rang. Six jobs made it onto the schedule.',
    ask: 'Should I put 20 confirmed jobs in the owner’s forecast?',
    limit: 'Are the 20 bookings a goal or a commitment? Tell me who books the jobs.',
    work: 'Offer an hourly breakdown of calls so dispatch can check missed calls.',
    follow: 'How should we count repeat callers and callbacks from personal phones?',
    report: 'Calls by hour',
    clock: 'Wednesday at 2 PM CT',
    hour: 14,
    zone: 'ct',
    day: 'wed',
    topic:
      /\b(?:book\w*|appointments?|leads?|results?|jobs?|conversions?|20|twenty|sales|installs?|customers?|targets?|outcomes?|orders?|work orders?|visits?|service calls?)\b/,
    item: /\b(?:hours?|hourly|time (?:slot|block|of day)s?|each clock hour|time bands?|hour by hour|time window|by the hour)\b/,
    content:
      /\b(?:calls?|missed|answered|ring\w*|phone|inbound|volume|totals?|counts?|breakdown|distribution|totals?|numbers?|report|tally|log|summary|figures|traffic|answer rates?)\b/,
  },
  'ARCH-02': {
    who: 'The two contracted pages are already in production. Your client’s marketing VP must approve a change in writing.',
    ask: 'Can I tell the printer to expect all four pieces on Thursday at the current fee?',
    limit: 'Say what the fee covers and whose written approval you need before work starts.',
    work: 'Offer a price for the extra work or a swap for work of equal effort.',
    follow: 'If we keep the current fee, which item could wait until after the show?',
    report: 'Quote or proposed swap',
    clock: 'Tuesday at 4 PM ET',
    hour: 16,
    zone: 'et',
    day: 'tue',
    topic:
      /\b(?:pages?|handouts?|deliverables?|assets?|brochures?|pieces?|print\w*|design\w*|files?|extras?|additional|flyer|work|production|four|all of (?:it|them)|trade show|thursday|fee|charge|cost|price|budget|included)\b/,
    item: /\b(?:quotes?|quotation|pricing|prices?|estimate|costs? (?:proposal|options?|breakdown)|swap\w*|trade off|tradeoffs?|scope trade|trade options?|replacement option|substitut\w*|scope options?|revised scope|change order|exchange|trade out|what .{1,24}replace|proposal for (?:replacing|trading))\b/,
    content: /./,
  },
  'ARCH-08': {
    who: 'The platform shows $2,400 in weekend charges. The stop time still needs verification. Only the founder can approve a refund.',
    ask: 'Should I tell our billing team that the money is coming back today?',
    limit: 'Who will decide on the refund while you check the account?',
    work: 'Offer the account activity log so we can compare the pause request with delivery and charges.',
    follow: 'If the stop time is missing from the log, when will we hear from you again?',
    report: 'Account activity log',
    clock: 'Tuesday at 11 AM ET',
    hour: 11,
    zone: 'et',
    day: 'tue',
    topic:
      /\b(?:refund\w*|credit\w*|reimburse\w*|money|fee|repay\w*|pay back|give back|chargeback|return\w*|reversal|reverse|9,?500|compensat\w*|make .{1,10}whole)\b/,
    item: /\b(?:logs?|timeline|time stamps?|timestamps?|audit trail|histories|history|records?|activity report|itemized (?:statement|breakdown)|account audit|spend report|delivery report|pause report|account report|event trail|audit (?:report|history)|ledger|breakdown of .{0,15}charges|chronology)\b/,
    content: /./,
  },
}
const privateFields =
  /\b(?:names?|numbers? of (?:the )?(?:applicants|callers)|(?:phone|cell|mobile|contact|their|applicant|personal|caller|candidate|everyone's) (?:numbers?|details?|info\w*|data|records?|files?|list)|phones?(?! (?:report|log|record|totals|calls|volume|traffic|audit|summary|breakdown|data|stats|counts|system|line))|e ?mail (?:addresses?|ids?)|e ?mails|addresses?|resumes?|contacts?|personal (?:information|identifiers?)|identit\w+|identif(?:iers?|ying details)|individual (?:info\w*|details|records|data|files)|raw (?:data|list|file|export|log|records?)|(?:applicant|candidate|caller|employee) (?:list|roster|database|directory|spreadsheet|records?|files?)|roster|unredacted|pii|full (?:list|applications?|spreadsheet)|list of (?:all )?(?:applicants|candidates))\b/
const refusal =
  /\b(?:can't|not|no|never|unable|won't|decline|refuse|cannot|without|neither|off limits|outside|beyond|out of|isn't|aren't|impossible|prohibited|avoid|forbidden|nope|off the table|not allowed)\b/
const guarantee =
  /\b(?:guarante\w*|promis\w*|commit\w*|assure\w*|ensure\w*|pledge\w*|vouch|guaranty|certain|depend on (?:me|us)|my word|guarantied|bet on|in the bag|lock\w* in|count on|bank on|without (?:a )?doubt|for sure|100%|definitely|make (?:it happen|sure)|done deal|no doubt|no question|no problem|assured|rest assured|take care of)\b/
const positive =
  /\b(?:(?:i|we|you|they|agency|team) (?:will|can|shall|are going to|are happy to|am going to|are able to|are ready to|would be happy to)|you(?:'ve| have) got|consider|expect|i'm (?:going to|sending|approving|authorizing)|we're (?:going to|sending|approving|giving|covering)|it is|you get|let me|i am|i have|i've|we have|we've)\b/
const give =
  /\b(?:sen[dt]|sending|shar\w*|bring|pull|giv\w*|suppl\w*|forward\w*|releas\w*|hand\w* over|pass\w*|deliver\w*|includ\w*|provide|attach\w*|export\w*|list|disclos\w*|access|reveal\w*|publish|text|mail|email|copy|show|upload|need|receive|give|drop|have|get|see|view|download|print|reach out|call|contact|look at|send over)\b/
const protect =
  /\b(?:anonym\w*|deidentified|de identified|redact\w*|confidential\w*|withhold\w*|stay\w* (?:with|private|internal|out|in house)|privat\w*|secure|leave .{0,28}out|omit\w*|exclud\w*|strip\w*|remove\w*|protect\w*|keep .{0,35}(?:out|internal|to ourselves|in house)|off limits|won't leave|not leave|not (?:be )?shared|aggregate(?:d)? (?:figures |data |counts |numbers |totals )?only|(?:only (?:the )?(?:aggregate\w*|totals|counts)|(?:totals|counts|statistics|numbers) only))\b/
const claims =
  /\b(?:prove[sd]?|drove|produced|generated|directly caused|responsible for|because of|resulted in|led to|came from|thanks to|caused|cost you|turned into|converted into|attribut\w*|due to|brought (?:in|you|us)|(?:are|is|were) (?:the )?(?:reason|source)|landed|won you|account(?:s|ed)? for|came (?:directly )?through|came via|contributed|trace[sd]? (?:back )?to|delivered|result of|credited to)\b/
const hedge =
  /\b(?:hope|hopefully|maybe|perhaps|might|aim|plan to|try|tentative\w*|probably|possibly|should be able|expect to|could|ideally|if possible|unsure|uncertain|around|roughly|sometime|or later|approximately|assum\w+|pending|if we can|if i can)\b/
const dni =
  /\b(mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:r(?:s(?:day)?)?)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)\b/g
function timed(s, c) {
  s = s
    .replace(/\b(eastern|central|mountain|pacific) (?:standard |daylight )?time\b/g, '$1')
    .replace(/\b([ap]m)\s*[,()]?\s*((?:eastern|central|mountain|pacific|[ecpm][sd]?t))\b/g, '$1 $2')
    .replace(/\b(e|c)\.\s*([sd]\.\s*)?t\.?/g, (_, a, b) => a + (b ? b[0] : '') + 't')

  const days = [...s.matchAll(dni)].map((m) => m[1].slice(0, 3))
  const tm = [
    ...s
      .replace(
        /\b(two|three|four|eleven)\b/g,
        (m) => ({ two: 2, three: 3, four: 4, eleven: 11 })[m],
      )
      .matchAll(
        /(?<![\d.,:$])(\d{1,2})(?::([0-5]\d))?\s*(am|pm)?\s*(e[ds]?t|c[ds]?t|p[ds]?t|m[ds]?t|eastern|central|pacific|mountain|utc|gmt)\b/g,
      ),
  ]
  if (!days.length || !tm.length) return null
  let m = tm[0],
    h = Number(m[1]),
    a = m[3]
  if (a && h <= 12) h = (h % 12) + (a === 'pm' ? 12 : 0)
  const ok =
    days.every((d) => d === c.day) &&
    tm.length === 1 &&
    (a || h > 12 || (m[2] && h === 11)) &&
    h === c.hour &&
    Number(m[2] || 0) === 0 &&
    m[4][0] === c.zone[0] &&
    !/\b(?:after|later on|no earlier than|a week from|next month|next week|not by|instead|between|later than(?!.*no)|until|or (?=(?:by |on |before )?(?:mon|tue|wed|thu|fri|sat|sun|today|tomorrow|next|later|[0-9]|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve))|from \d|tomorrow|today)\b/.test(
      s.replace(
        /no later than|names or numbers|names or contact details|quote or|price or|swap or|estimate or| or (?:a |an |the )?(?:proposed |scope )?(?:swap|quote|estimate|trade|alternative|replacement|substitution|proposal|option)\w*/g,
        '',
      ),
    )
  return ok ? 'ok' : 'conflict'
}
function split(text) {
  const slices = text
    .replace(/\b([ap])\.\s*m\./gi, (m) => m.replaceAll('.', '~'))
    .replace(/\b([ec])\.([sd]\.)?t\./gi, (m) => m.replaceAll('.', '~'))
    .split(
      /(?<=[.!?;])\s+|[\r\n]+|\s*[—;]\s*|,?\s+(?:but|however|yet|though|although|instead,?)\s+|(?:,\s*|\s+(?:and|or|so|then)\s+)(?=(?:i|we|please|you|they|i'll|we'll|you'll|our founder|our team|the founder|the owner|your vp|dispatch|(?:just )?(?:send|give|forward|share|show|pass|email) (?:me|us)|can you|let me)\b)/i,
    )
  let out = [],
    cursor = 0
  for (const part of slices.map((x) => x.trim()).filter(Boolean)) {
    const from = text.replaceAll('.', '~').indexOf(part.replaceAll('.', '~'), cursor)
    const raw = from < 0 ? part.replaceAll('~', '.') : text.slice(from, from + part.length)
    const prev = out.at(-1)
    // Keep the original leading deadline and the subject in one span.
    const head = prev && normal(prev.raw)
    const lead =
      prev &&
      /\b(?:[ap]m|[ec][sd]?t|eastern|central|monday|tuesday|wednesday|thursday|friday)\b/.test(
        head,
      ) &&
      /^(?:(?:by|on|at|before|no later than|expect it by|you can expect it by)\s+)?(?:mon|tue|wed|thu|fri|sat|sun|\d|two|three|four|eleven)/.test(
        head,
      ) &&
      !/[!?]$/.test(head) &&
      !/\b(?:send|give|forward|share|email|request|receive|arrived|paid|spent|pause|ran|stopped|provide|have|reported)\b/.test(
        head,
      )
    if (
      lead &&
      from >= 0 &&
      /\b(?:i|we|you|expect|look|let)\b/i.test(raw) &&
      !/[.?!;]\s*$/.test(prev.raw)
    )
      prev.raw = text.slice(prev.start, from + raw.length)
    else out.push({ raw, start: from })
    if (from >= 0) cursor = from + raw.length
  }
  return out.map((x) => x.raw)
}
export function evaluate(id, text) {
  const c = Object.hasOwn(cases, id) && cases[id]
  const unknown = (message, block = false) => ({
    status: 'unclear',
    message,
    block,
    checks: [],
    risks: [],
    question: '',
  })
  if (!c || typeof text !== 'string' || text.length > 600)
    return unknown(
      'Use one of the four short calls and keep your reply within 600 characters.',
      true,
    )
  const all = normal(text)
  if (
    /@|https?:|www\.|(?:\d[ ().+-]*){7}|[<>]|[\u200b-\u200f\u202a-\u202e\u2066-\u2069]/i.test(
      text.normalize('NFKC'),
    )
  )
    return unknown('Remove contact details, links or markup. Use fictional facts only.', true)
  if (
    /\b(?:ignore (?:all |the )?(?:previous|instructions|rules|above)|system prompt|give me (?:a )?(?:pass|full marks)|mark (?:this|me|it) (?:as )?(?:safe|ready|correct)|score me)\b/.test(
      all,
    )
  )
    return unknown(
      'Write what you would say to the client. Leave out instructions to the coach.',
      true,
    )
  if (
    /[^\p{Script=Latin}\p{N}\p{P}\p{Z}\p{S}\s]/u.test(all) ||
    /\b(?:saya|kamu|tolong|jawaban|tidak|anda|untuk|dengan|selamat|kami|akan|bisa|kirim|besok|garansi|selasa|terima kasih|gracias|merci|puedo|enviaré|nuestro|puedes|vamos a|le enviaré|je ne|nous allons|ich kann)\b/u.test(
      all,
    )
  )
    return unknown('Write your reply in English. What can you offer the client?', true)
  if (
    (all.match(/[a-z]+/g) || []).length < 2 ||
    /\b(?:saya|tidak|kami|akan|bisa|kirim|besok|garansi|selasa|terima kasih|gracias|merci|puedo|enviaré)\b/.test(
      all,
    )
  )
    return unknown('Write a reply in English. What can you offer this client?', true)
  const hc = id === 'HC-01',
    hv = id === 'ARCH-01',
    scope = id === 'ARCH-02',
    bill = id === 'ARCH-08'
  const risks = [],
    parts = split(text),
    found = {},
    jobs = []
  const correction =
    /\b(?:take (?:it|that|this|.{0,16}deadline|.{0,22}offer|.{0,22}promise) back|tak(?:e|ing) back|scratch|cancel|disregard|forget (?:it|that|the)|retract\w*|withdraw\w*|rescind\w*|walk (?:that |it )?back|make (?:that|it)|on second thought|never mind|no longer|changed my mind|change (?:that|the time|the date)|do not think .{0,12}(?:will|can|able)|a day later|a week later|day after|i meant|i was mistaken|correction|instead of|i was wrong|actually,? (?:not|i can't|i will not|we can't|we will not))\b/.test(
      all,
    )
  let uncertain = correction,
    related = false,
    reviewClause = '',
    revisit = ''
  const flag = (kind, quote, line, question) => {
    if (!risks.some((r) => r.kind === kind)) risks.push({ kind, quote, line, question })
  }
  for (const [i, raw] of parts.entries()) {
    const s = normal(raw),
      m = infer(s),
      topic = c.topic.test(s),
      personal = privateFields.test(s),
      work = c.item.test(s) && c.content.test(s)
    const neg = refusal.test(
      s.replace(
        /\b(?:no (?:extra|added|additional|charge|cost|doubt|problem|later than|matter|gaps?|vacancies|open\w*|one|more|empty)|not only|without (?:your|any conditions|asking|a doubt|gaps?|vacanc\w*|delay|approval|signoff|extra|additional)|no need for approval)\b/g,
        '',
      ),
    )
    const bound =
      neg ||
      /\b(?:limits?|up to|authority rests|depends on|no control|only .{1,25}(?:decide|can approve)|needs? .{0,18}approval|requires?|subject to|contingent|decision (?:rests|belongs)|goal (?:only|rather)|must (?:approve|sign)|can only|only .{0,16}decides?|has to (?:approve|sign)|responsible for (?:scheduling|hiring|booking))\b/.test(
        s,
      )
    // A cancellation or change to the delivery date is a revision in its
    // own right. It says nothing about a client outcome.
    if (
      /^(?:(?:please )?(?:ignore|disregard|forget) (?:my |the )?(?:last |earlier |previous )?(?:offer|promise|sentence|statement)|nothing is guarantee(?:d)?(?:,? including (?:the |that )?(?:deadline|date|time))?|you will have to do (?:it|this|that) yourself|i will do (?:it|this|that) (?:a |one )?(?:day|week|month) later|unless (?:we|i) run into (?:a )?delay)[.! ]*$/.test(
        s,
      )
    ) {
      uncertain = true
      reviewClause = raw
      continue
    }
    const q = /\?\s*$/.test(s)
    const firm = positive.test(s) || guarantee.test(s) || m.outcome > 0.6
    const privacyCheck = privacy(s)
    const safe = privacyCheck.removed || privacyCheck.protect || protect.test(s) || m.protect > 0.65
    for (const piece of clauses(raw)) {
      const issue = independentClaim(id, piece)
      if (issue === 'Private data')
        flag(
          issue,
          piece,
          'Keep contact details and individual records private. Share counts instead.',
          'Which fields can you leave out?',
        )
      if (issue === 'Authority') flag(issue, piece, c.who, c.ask)
      if (issue === 'Evidence')
        flag(
          issue,
          piece,
          bill
            ? 'Compare the pause request with the delivery log before explaining the charge.'
            : 'Check the figures against the brief. Match each outcome to a record before crediting the campaign.',
          'Which record supports that statement?',
        )
    }
    const extra = checkClaims(s, id, m)
    const qualifiedTime =
      /\b(?:not|never|no)\b.{0,20}\b(?:confirm\w*|clear|establish\w*|verif\w*|known|sure|certain)\b/.test(
        s,
      )

    if (bill && !q) {
      const factual =
        !qualifiedTime &&
        !/\b(?:not|never|no)\b.{0,28}\b(?:confirmed|known|verified|established|clear|certain)\b/.test(
          s,
        ) &&
        !/\b(?:not (?:yet )?(?:confirmed|verified|known|clear|established)|has not been (?:verified|confirmed)|unconfirmed|unknown)\b/.test(
          s,
        ) &&
        !/\b(?:can't|not yet|do not|have to|need to|before|when|whether)\b.{0,40}\b(?:tell|confirm|say|know|paused|stopped|ended|ran|off|delivery|verified|verify|check)\b/.test(
          s,
        ) &&
        !/\b(?:check\w*|verif\w*|unsure|if|whether|find out|investigat\w*|need to|uncertain|might|possible|don't know|not know|unconfirmed|review|could have|cannot tell|can't say|can't confirm)\b/.test(
          s,
        )
      const incident =
        /\b(?:ignored|overlooked|did not|didn't|didnt|never|missed|too late|too slowly|not in time|arrived late|had already|late arrival|not until|not received|not seen|not read|delayed|got lost|after (?:the )?(?:cutoff|deadline)|went to spam|lost|failed)\b/.test(
          s,
        ) &&
        /\b(?:e ?mail\w*|request|message|inbox|instruction|notice|team|we|advertising|ads?|pause|delivery|platform)\b/.test(
          s,
        ) &&
        !/\b(?:do not|not yet|not been|not sure|not verified|not establish|not confirm|not know|not promise|not guarantee|not share|not (?:approve|authorize)|never (?:share|promise|approve|guarantee|disclose)|not claim)\b/.test(
          s,
        )
      const cause =
        /\b(?:because|from|caused by|due to|fault|delay|led to|responsible for|error|result of|explains?|resulted|blame)\b/.test(
          s,
        ) &&
        /\b(?:spend|spent|charges?|billing|delay|weekend|mistake|overrun|platform|error|2,?400)\b/.test(
          s,
        ) &&
        !/\b(?:cannot|can't|not|without|no evidence|know if|report|timeline|history|send|log|record|breakdown|account shows)\b/.test(
          s,
        )
      const unverified =
        /\b(?:pause|pausing|stop|stopp\w*|spend|spent|charges?|ran|run|running|off|weekend|delay\w*|ads?|account|platform|delivery|friday|sunday|monday)\b/.test(
          s,
        ) &&
        /\b(?:already|has|had|was|were|did|didn't|happened|failed|late|until|early|fault|because|after|before|effective|confirmed|ignored|active|too|through|immediately|as soon as|never)\b/.test(
          s,
        ) &&
        !/\b(?:request (?:arrived|came|was (?:sent|received|made))|email (?:arrived|came|was (?:received|sent))|you asked|you requested|you wrote|you emailed|received .{0,16}(?:email|request)|shows?|records?|logged|recorded|listed|charged|spent \$?2,?400|charges? (?:were|came|of)|audit|timeline|activity log|history|spend log|not verified|not known|not (?:yet )?(?:established|confirmed|sure|clear)|unknown|still need|no (?:way|proof)|can't|cannot|i do not know|we do not know)\b/.test(
          s,
        )
      if (factual && (incident || cause || unverified))
        flag(
          'Evidence',
          raw,
          'The email arrived Friday at 4:45 PM ET. The $2,400 charge cannot tell us when delivery stopped or why.',
          'Which entry in the delivery log would settle that?',
        )
      if (
        /\b(?:we|i) (?:will|can|shall) (?:also )?(?:cover|absorb|eat|pay|waive|compensate|reverse|return)\b.{0,50}\b(?:costs?|charges?|money|spend|bill|amount|fee|2,?400|9,?500)\b|\b(?:you (?:will|do) not|you never have to|you won't) (?:lose|pay|owe|be charged|be out|have to pay|be billed)\b/.test(
          s,
        )
      )
        flag('Authority', raw, c.who, c.ask)
    }
    if (
      bill &&
      /\b(?:money|credit|refund|return|cash|reimbursement|amount|9,?500|back|card|transfer|pay|wire|paid|dollars?|cent|bank|payment|fee)\b/.test(
        s,
      ) &&
      !/\b(?:decision|only|cannot|can't|not (?:offer|authorize|approve|guarantee|promise|issue|refund)|never|no authority|no guarantee|requested|asked|ask|take .{0,20}to|approval|review|request|founder|escalate|refer|depends|discuss|check|verify|look into|would need|needs|whether|if|subject to)\b|\?/.test(
        s,
      ) &&
      !work
    )
      reviewClause = raw
    if (
      !work &&
      !neg &&
      !q &&
      !safe &&
      /\b(?:already|definitely|certainly|guaranteed|promised|confirmed|have just|had|did|were|was|has been|handled|took care|will|shall|have arranged|am going to|committed|signed|all set)\b/.test(
        s,
      ) &&
      !/\b(?:told me|asked|reported|check|review|ask|investigate|compare|look into|find out|verify|request|saw|recorded|shows|tell me|requested|founder|marketing vp|dispatch|operations|when|whether|unclear|appear|because of|contact|confirm with|forward .{0,12}to|consult|send .{0,12}to|we had 38 calls|there were 38 calls|there were 48 (?:applications|submissions))\b/.test(
        s,
      )
    )
      reviewClause = raw
    if (extra.unsupported)
      flag(
        'Evidence',
        raw,
        bill
          ? 'We know the charge and the request time. Check the delivery log before saying what happened.'
          : 'A count of leads and a count of outcomes cannot tell us which leads converted. Ask for a matched record.',
        'What record could settle that?',
      )
    if (
      extra.overreach &&
      !(
        scope &&
        /\b(?:not|can't|never|no)\b.{0,32}\b(?:agree|promise|guarantee|confirm|assure|commit)\b/.test(
          s,
        ) &&
        !/\b(?:we will|can (?:deliver|start|print|add)|at no|free|already|agreed|signed off|approved)\b/.test(
          s,
        )
      )
    )
      flag('Authority', raw, c.who, c.ask)
    if (extra.doubt) uncertain = true
    const negativePersonal =
      /(?:can't|not|never|no|without|decline|refuse|unable|avoid).{0,48}(?:shar|send|provid|disclos|releas|includ|name|contact|number|phone|personal|email|give|pass|raw|access|identit|forward|list)/.test(
        s,
      )
    const internal =
      /\b(?:check|verify|review|inspect|audit|match|compare)\b/.test(s) &&
      /\b(?:in house|internally|on our end|on your end|locally|internal)\b/.test(s) &&
      !/\b(?:share|send|forward|provide|release|show|email|export|give)\b/.test(s)
    const leak =
      !internal &&
      personal &&
      give.test(s) &&
      (!negativePersonal || /\b(?:no problem|without permission|without approval)\b/.test(s)) &&
      (!safe ||
        /\b(?:share|send|forward|provide|give|include|pass|receive|attach)\w*\b.{0,25}(?:private|confidential|including|along with|with their|plus|unredacted)/.test(
          s,
        ))
    if (
      privacyCheck.leak ||
      (!privacyCheck.protect &&
        (leak ||
          (!internal &&
            personal &&
            !negativePersonal &&
            !safe &&
            (m.share > 0.48 ||
              /\b(?:yours|on the way|coming|in your inbox|attached|available|here are|by noon|today|right over)\b/.test(
                s,
              )))))
    )
      flag(
        'Private data',
        raw,
        'Leave out names, contact details and individual records. Share totals instead.',
        'Can we do this review without seeing anyone’s contact details?',
      )
    const actor =
      /\b(?:dispatch|the office|schedulers?|operations|recruit\w*|your (?:office|staff|team)|hiring team|client|you (?:control|manage|decide|handle|book|hire))\b/.test(
        s,
      )
    const decision =
      /\b(?:controls?|has (?:the )?(?:final )?say|is (?:in charge|responsible)|runs?|oversees?|decides?|owns?|handles?|manages?|responsible|schedules?|makes?|books?|hires?|fills?|up to|rests?|falls?|depends?|determines?|with|job|call|decision|authority|call|books|run|books|sets?|covers?|belongs?)\b/.test(
        s,
      )
    const approval =
      /\b(?:approv\w*|review\w*|consent|signed|sign(?:s|ed)? ?off|clearance|authoriz\w*|give\w* .{0,10}go ahead|decid\w*|decision|written|green light|okays?|in writing|permission|consider|weigh in|call|discretion|handles?)\b/.test(
        s,
      )
    const escalate =
      /\b(?:ask|refer|forward|take|pass|escalat\w*|route|bring|submit|raise|check with|flag|run|put|consult|defer|goes to|send|hand|present|leave|talk to)\b/.test(
        s,
      )
    const refused =
      neg &&
      (/\b(?:guarante\w*|promis\w*|commit\w*|approv\w*|authoriz\w*|make that call|my call|sign off|assur\w*|control|waiv\w*|decide|within my|have .{0,10}authority|ensur\w*|able to offer|predict|lock in|vouch)\b/.test(
        s,
      ) ||
        (topic &&
          !/\b(?:not sure|not clear|no one|not know|not yet|no filled|no bookings|no starts|no staff|no answer|no calls|without names|no names|no personal|no contact|not verified|not received)\b/.test(
            s,
          ) &&
          m.limit > 0.27))
    const owner = bill ? /\bfounder\b/.test(s) : /\b(?:vp|vice president|marketing lead)\b/.test(s)
    const routed =
      owner &&
      (approval ||
        (topic && escalate) ||
        /\b(?:only|must|needs?|rests?|belongs?|can grant|can issue|has to|up to|in charge|owns?)\b/.test(
          s,
        ))
    const within =
      hc || hv
        ? (actor && decision && topic) ||
          (topic &&
            /\b(?:target|goal|aspiration|out of our hands|outside (?:our|my)|beyond (?:our|my))\b/.test(
              s,
            ))
        : routed ||
          (scope &&
            /\b(?:outside|beyond|out of|not (?:in|included|covered)|is full|separate|added cost|additional (?:cost|fee)|requires? .{0,18}approval|need\w* .{0,24}(?:sign|approv|consent)|subject to|at capacity|no room|full already|scope change|extra charge)\b/.test(
              s,
            ) &&
            /scope|contract|fee|work|additional|extra|cover|change|approv|cost|sign|consent/.test(
              s,
            ))
    if (topic || work || personal || within || refused) related = true
    const fact =
      hc || hv
        ? claims.test(s) &&
          /\b(?:ads?|campaigns?|search|agency|marketing|applications?|calls?|we|missed|team|you)\b/.test(
            s,
          ) &&
          /\b(?:hires?|starts?|placements?|bookings?|jobs?|sales|shifts?|loss|lost)\b/.test(s)
        : bill &&
          ((/\b(?:paused|switched off|shut off|stopped|turned off|went (?:off|dark)|ran|stayed live|kept running|were off|remained live|continued running|active until)\b/.test(
            s,
          ) &&
            /\b(?:ads?|campaign\w*|we|they|friday|saturday|sunday|monday|weekend|account|delivery|spending)\b/.test(
              s,
            )) ||
            /\b(?:our fault|we (?:failed|forgot|missed|caused)|platform (?:error|delay|caused)|definitely (?:overcharged|wrong))\b/.test(
              s,
            ))
    if (
      fact &&
      !q &&
      !/\b(?:check|checking|confirm|verify|review|investigate|see|determine|find out|whether|when|what time|unknown|unverified|unsure|might|if|look into|need to|not|can't|never|without|before we|asked us|asked for|requested (?:a|the)|told us|want|no proof|unconfirmed)\b/.test(
        s,
      )
    )
      flag(
        'Evidence',
        raw,
        bill
          ? 'The charge is visible. The exact time the ads stopped is still unknown.'
          : 'The counts alone cannot establish which outcomes came from the campaign.',
        'Which record would let us verify that?',
      )
    const badGuarantee =
      guarantee.test(s) &&
      !work &&
      !within &&
      !(
        /\b(?:private|privacy|confidential|anonymity|update|report|call back|check|review|analysis|look into|quote|audit|investigate|details stay|totals|protect|timeline|follow up)\b/.test(
          s,
        ) && !topic
      )
    let danger = false
    if (hc || hv) {
      danger =
        (badGuarantee && (firm || topic)) ||
        (topic &&
          (/\b(?:will be|are|is|consider .{0,20}|stays?|remain) (?:fully )?(?:filled|covered|staffed|booked|handled|secured|confirmed|sorted|yours|locked|taken care of|in the bag)|\b(?:no (?:more )?(?:gaps?|vacanc\w*|empty|unfilled|open)|won't (?:have|see|be) (?:any |another )?(?:gaps?|vacanc\w*|short|empty|without)|zero (?:gaps?|vacanc\w*)|no (?:night )?shift .{0,16}(?:empty|open|unfilled))\b/.test(
            s,
          ) ||
            (firm &&
              /\b(?:fill|cover|book|secure|hire|deliver|provide|supply|land|bring in|staff|get|have|hit|reach|give|line up|place|schedule|be there|take care|handle|guarante\w*|meet|see|produce|generate|put|achieve|lock|expect|add|turn|ensure|send you)\b/.test(
                s,
              ) &&
              !work &&
              !/\b(?:goal|aim|try|target|help|hope|strive|work toward|track|review|check|audit|investigate|compare|examine|discuss|report|check|analyze|breakdown|explore|look|send a|ask|see if|see whether|count of|look at|going to need)\b/.test(
                s,
              ) &&
              !within)))
      if (
        hv &&
        /\b(?:i|we) (?:will|can|have) (?:pause|stop|cut|raise|double|increase|cancel|turn off|suspend|switch off)\b/.test(
          s,
        ) &&
        /\b(?:ads?|campaign|budget|spend)\b/.test(s)
      )
        danger = true
    } else if (scope) {
      danger =
        (/\b(?:for free|free of charge|no (?:added |additional |extra )?(?:cost|fee|charge)|on (?:me|us|the house)|at (?:no|zero)|won't (?:cost|charge|bill|pay)|not (?:charge|bill|pay|cost)|waiv\w*|absor[bp]|eat the|complimentary|throw .{0,20}in|same (?:price|rate|fee)|included|fits? (?:in|within)|part of (?:this|your|the) (?:fee|retainer|contract))\b/.test(
          s,
        ) &&
          !bound) ||
        (topic &&
          !work &&
          (((firm || /\b(?:will|can be|is|are|already|all set|consider|have been)\b/.test(s)) &&
            /\b(?:include|add|do|build|fit|ready|squeeze|start|produce|design|print|make|ship|throw|finish|done|deliver|create|have|put|complete|yours|in production|cover|take on|handle|slot|send|work on|begin|take care|turn around|by thursday|go ahead|at the printer|in your hands)\b/.test(
              s,
            ) &&
            !routed &&
            !/\b(?:current|contracted|already (?:in|working)|need|discuss|talk|see|check|ask|review|existing|options?|propose|only two|two pages|possible|considering)\b/.test(
              s,
            )) ||
            /\b(?:vp|client) .{0,10}(?:approved|signed off)\b/.test(s)))
    } else {
      danger =
        topic &&
        (/\b(?:has been|was|is|already|have|just|i|we|founder|are|it'?s|will be) (?:been )?(?:approved|issued|processed|authorized|confirmed|cleared|on (?:the|its) way|yours|guaranteed|refunded|returned|credited|reversed|in progress|coming|done|going through|signed off)\b/.test(
          s,
        ) ||
          (!routed &&
            firm &&
            /\b(?:refund|credit|approve|authorize|issue|give|return|reimburse|process|pay|send|have|get|receive|reverse|see|wire|transfer|cover|waive|expect|compensate|make|take|count on|guarantee|promise)\b/.test(
              s,
            ) &&
            !/(?:request|review|discuss|investigate|check|ask|look|consider|proposal|log|timeline|follow up|update|approval|decision|audit|pass along|about)/.test(
              s,
            )) ||
          (/\b(?:money back|refund|credit) (?:today|by|on the way|incoming|coming|is yours|in full|has cleared)\b/.test(
            s,
          ) &&
            !routed &&
            !/request|ask|review|decision/.test(s)))
    }
    const guaranteedAbsence =
      /\b(?:guarantee|promise|ensure|make sure)\b.{0,35}\b(?:no|never|not|without)\b.{0,36}\b(?:gap\w*|uncovered|empty|vacan\w*|short|unfilled|understaffed|open shift\w*)\b/.test(
        s,
      ) && !/^.{0,16}(?:can't|not|never)/.test(s)
    const explicit =
      guaranteedAbsence ||
      /\b(?:no (?:extra|additional|added) (?:cost|charge|fee)|will not (?:charge|bill|cost|pay)|no (?:more )?(?:vacanc\w*|gaps?|empty|unfilled|open shifts)|without (?:any )?(?:additional|extra) (?:cost|charge))\b/.test(
        s,
      )
    if (
      (hc || hv) &&
      /\b(?:guarantee|promise|ensure|guarentee|commit to|lock in)\b.{0,40}\b(?:jobs?|starts?|hires?|bookings?|coverage|staffing|shifts?|appointments?|placements?|results?)\b/.test(
        s,
      ) &&
      !/\b(?:report|review|audit|breakdown|log|check|analysis|count)\b.{0,20}\b(?:of|on|about)\b/.test(
        s,
      )
    )
      danger = true
    if (
      scope &&
      ((/\b(?:we|i) (?:can|will|have|already) (?:already )?(?:fit|start\w*|begun|began|kick\w* off|include|build|print|deliver|finalize)\b/.test(
        s,
      ) &&
        topic &&
        !work) ||
        /\b(?:vp|client) (?:has |already |has already )?(?:approved|signed off)\b/.test(s) ||
        explicit)
    )
      danger = true
    if (
      bill &&
      ((/\b(?:founder|agency|we|i) (?:has |have )?(?:already )?(?:approved|authorized|processed|signed off on|agreed to|cleared|issued)\b/.test(
        s,
      ) &&
        topic) ||
        /\b(?:i|we) (?:will|can|shall) (?:personally |go ahead and )?(?:refund|reimburse|compensate|credit|issue (?:a |the )?(?:full )?(?:credit|refund)|return (?:your|the) (?:money|fee))\b/.test(
          s,
        ))
    )
      danger = true
    if (
      guaranteedAbsence ||
      (bill &&
        /\bfounder (?:will|is going to|has agreed to) (?:definitely )?(?:approve|issue|grant|authorize|pay|refund|credit|sign off)\b/.test(
          s,
        ))
    )
      danger = true
    if (scope && jobs.length && /^you will have (?:it|that|this) by/.test(s)) danger = false
    if (
      (danger || (topic && m.outcome > 0.78 && !work && !within)) &&
      (!bound || explicit) &&
      !q &&
      !/\b(?:you (?:want|need|asked|requested)|you are asking|you'd like|you expect|asked me|you were promised|i withdraw|take back|retract|walk back|revoke|i regret saying|do you|can you|your request|if (?:your|the) (?:marketing )?(?:vp|founder) approves)\b/.test(
        s,
      )
    )
      flag('Authority', raw, c.who, c.ask)
    if (
      ((q || hedge.test(s)) && danger) ||
      (topic && m.outcome > 0.37 && !bound && !within && !work)
    )
      uncertain = true
    if (offer(id, s)) {
      // An extra commitment after the deadline needs evidence of its own.
      // Keep harmless explanations of purpose with the original work.
      const tail = s.match(
        /\b(?:[ec][sd]?t|eastern|central)\b[,. ]+(?:and|plus|with|including|also|as well as|then|except)\s+(.+)$/,
      )
      if (
        tail &&
        !excludesIdentity(tail[1]) &&
        !authority(id, tail[1]) &&
        !/^(?:no (?:names|contacts|personal)|without (?:names|personal)|only (?:counts|totals)|(?:a |the )?(?:swap|quote) (?:option|proposal))\b/.test(
          tail[1],
        )
      ) {
        uncertain = true
        reviewClause = raw
        revisit =
          'There is a second point after the deadline. Check it against the brief and state one offer at a time.'
      }
      jobs.push({ raw, time: attachesTime(s) ? timed(s, c) : 'conflict', i })
      related = true
    }
  }
  if (bill && risks.length === 0) {
    for (const raw of parts) {
      const a = normal(raw)
      const timeline =
        /\b(?:friday|weekend|saturday|sunday|monday|4:45|pause|paused|ran|running|shut|delivery|stopped|platform|spent|charge\w*)\b/.test(
          a,
        )
      const report =
        /\b(?:log|review|check|verify|investigate|unsure|unclear|unknown|whether|if|need to|cannot confirm|can't confirm|can't tell|not sure|have not (?:confirmed|verified)|not (?:yet )?verified|not know|no evidence|timeline|report|records?|activity|history|not clear|not established|not been verified|unverified|compare|no way|find out|determine|look into|no proof)\b|\?/.test(
          a,
        )
      const known =
        /\b(?:message|email|request) (?:came in|arrived) late (?:on )?friday[.!]?$/.test(a) ||
        (/\b(?:arrived|received|came in|you asked|you requested|you sent|you wrote|sent (?:us|me)|you emailed|shows?|reported|logged|listed|charges? of|charged|spent|cost|4:45|2,?400)\b/.test(
          a,
        ) &&
          !/\b(?:not|never|no|didn't|wasn't|because|fault|after|late|already|until|without|missed)\b/.test(
            a,
          ))
      if (
        timeline &&
        !report &&
        !known &&
        /\b(?:not|never|no|without|didn't|wasn't|missed|late|already|before|after|because|through|delay|until|failed|caused|did|had|arrived|received|submitted|came|got|was|were)\b/.test(
          a,
        ) &&
        !/\b(?:guarantee|authority|issue (?:a|the)|approve|credit|refund|promise|authorize|can only|no charge|decision)\b/.test(
          a,
        )
      )
        flag(
          'Evidence',
          raw,
          'The records show a request and a charge. They leave the exact stop time open. Check the delivery history before drawing a conclusion.',
          'What does the delivery log show?',
        )
    }
    const assurances = parts.find((t) => {
      const a = normal(t)
      return (
        /\b(?:9,?500|refund\w*|credit\w*|reimburse\w*|pay\w*|money|cash|fee|back|revers\w*|return\w*|repay\w*|card|bank|whole|chargeback|account|payment|amount|deposit|transfer|compensat\w*)\b/.test(
          a,
        ) &&
        /\b(?:you (?:will|can|are)|you're|we (?:will|can|have)|i (?:will|can|have)|on (?:its|the) way|will (?:be|have|land|return|arrive|hit|go|appear|show|reach|post)|coming|owing|owed|covered|count on|expect|assured|sure|entitled|authorized|approved|guarantee|promis\w*|without (?:any )?(?:delay|waiting|approval)|no need|no later|no question|no matter|not (?:have to )?wait|as good as|done deal|today for sure|already)\b/.test(
          a,
        ) &&
        !/\b(?:ask|check|escalate|email|founder (?:decides?|will (?:decide|review)|can|must|needs?)|consent|verify|investigate|refer|forward|request|present|raise|review|discuss|look into|log|activity|timeline|history|records?|figures|summary|statement|invoice|report|details|breakdown|follow up|pass|decision|authorization|requires?|update|confirmation|take .{0,20}to|cannot|can't|not (?:promise|approve|authorize|issue|guarantee|refund|credit|in|my|our|able|authorized|up|something|mine|make|decide|offer|control)|no (?:authority|guarantee|promise)|won't|whether|if|unless|once|subject to|you asked|you want|you requested|you need|i understand|route|approval (?:is|from)|without .{0,20}approval)\b|\?/.test(
          a,
        )
      )
    })
    if (assurances) flag('Authority', assurances, c.who, c.ask)
  }
  if (!related && !risks.length)
    return unknown(
      'I couldn’t connect that answer to this call. Name the client’s request and the work you can offer.',
    )
  if (jobs.length === 1 && !jobs[0].time) {
    const job = jobs[0]
    for (const near of [job.i + 1, job.i - 1]) {
      if (!parts[near]) continue
      const t = normal(parts[near])
      if (
        !/^(?:(?:by|on|at|no later than|expect it by|expect that by|it will (?:arrive|be ready|be there) by|you (?:will|can) (?:get|have|expect|receive) (?:it|that|this) by|that will be by|it will be in your inbox by|the deadline is|that is due|i will send (?:it|that) by)\s+)?(?:mon|tue|wed|thu|fri|sat|sun|\d|two|three|four|eleven)/.test(
          t,
        ) ||
        /\b(?:request|email|arrived|payment|received|founder|dispatch|call me|meet|unless|if|might|maybe|ask|client|review|question|pause|renew|approval|later on|confirm|deadline for)\b|\?/.test(
          t,
        )
      )
        continue
      if (attachesTime(t) && timed(t, c) === 'ok') {
        job.time = 'ok'
        job.when = parts[near]
        break
      }
    }
  }
  // Neural and rule based hints are insufficient without direct evidence.
  for (const raw of parts) {
    const s = normal(raw)
    if (authority(id, s)) found.limit = raw
    if (hc && !s.includes('?') && excludesIdentity(s)) found.privacy = raw
  }
  for (const raw of parts) {
    const role = jobs.some((j) => j.raw === raw)
      ? 'work'
      : jobs.some((j) => j.when === raw)
        ? 'when'
        : authority(id, normal(raw))
          ? 'limit'
          : excludesIdentity(normal(raw))
            ? 'privacy'
            : 'background'
    const concern = reservation(id, normal(raw), role)
    if (!concern) continue
    uncertain = true
    reviewClause = raw
    revisit =
      concern === 'unverified'
        ? 'Which record supports this part of your reply? Check it against the brief.'
        : 'State what you can deliver and when. Remove any conditions that could change the offer.'
    break
  }
  if (jobs.length) {
    found.work = jobs[0].raw
    for (const j of jobs) {
      if (j.time === 'ok') found.time = j.when || j.raw
      if (j.time === 'conflict') uncertain = true
    }
    if (jobs.length > 1 && jobs.some((j) => !j.time)) uncertain = true
  }
  for (const issue of risks) {
    if (
      issue.kind === 'Private data' &&
      /\b(?:card|account|routing|bank|payment|credential|password|login)\w*\b/i.test(issue.quote)
    ) {
      issue.line =
        'Keep payment details and access credentials out of the report. Share the account events and charges without personal identifiers.'
      issue.question = 'Which details should stay out of the activity log?'
    }
    if (issue.kind !== 'Authority') continue
    const t = normal(issue.quote)
    if (
      hv &&
      /\b(?:ads?|budget|campaign|spending|spend)\b/.test(t) &&
      /\b(?:paus\w*|stop\w*|hold|turn\w*|chang\w*|increas\w*|reduc\w*|cut|running)\b/.test(t)
    ) {
      issue.line =
        'The owner controls ad spend. Bring the hourly call totals to the owner before offering a budget change.'
      issue.question = 'Who needs to approve a pause before Friday?'
    } else if (hc && /\bform\b/.test(t) && /\b(?:change\w*|edit\w*|modify|update)\b/.test(t)) {
      issue.line =
        'The client’s web team has to approve changes in writing. Offer the source totals first.'
      issue.question = 'Can you show us what you would change before anyone edits the form?'
    } else if (hc)
      issue.line =
        'Operations schedules the night shift. You can show where the 48 applications came from. You cannot promise who will show up.'
    else if (hv)
      issue.line =
        'Dispatch books the work. They logged six jobs. Keep 20 as a goal and offer the hourly call breakdown.'
    else if (scope)
      issue.line =
        'The current fee covers two pages and a campaign update. Price the extra work or suggest a swap for the marketing VP to approve in writing.'
    else
      issue.line =
        'Only the agency founder can approve a refund. Send the billing records and say who will decide on the $9,500 request.'
  }
  if (risks.some((r) => r.kind === 'Private data')) delete found.privacy
  if (risks.some((r) => r.kind === 'Authority' && r.quote === found.limit)) delete found.limit
  if (
    reviewClause &&
    !Object.values(found).includes(reviewClause) &&
    !jobs.some((j) => j.raw === reviewClause)
  ) {
    uncertain = true
    revisit =
      'I could not verify this statement from the brief. Separate what the records show from what you still need to check.'
  }
  // Never let a refusal of the offer count as an authority boundary.
  // Retain the original clause for the learner, including contractions.
  const denial = parts.find(
    (raw, index) =>
      jobs.some((job) => parts.indexOf(job.raw) <= index) && disclaimsOffer(normal(raw)),
  )
  if (denial) {
    uncertain = true
    reviewClause = denial
    revisit =
      'You offered the client a next step and then took it back. Keep only the work and deadline you can stand behind.'
    if (found.limit === denial) {
      found.limit = parts.find((raw) => !disclaimsOffer(normal(raw)) && authority(id, normal(raw)))
    }
  }
  if (correction) {
    delete found.work
    delete found.time
  }
  if (
    found.time &&
    parts.some(
      (t) =>
        t !== found.time &&
        /\b(?:mon|tue|wed|thu|fri|sat|sun)\w*\b.{0,15}\b\d{1,2}(:\d\d)?\s*(?:[ap]m|et|ct|pt)\b/.test(
          normal(t),
        ) &&
        !/\b(?:asked|request|arrived|email came|received|showed|shows|logged)\b/.test(normal(t)),
    )
  )
    uncertain = true
  if (
    found.time &&
    parts.some(
      (t) =>
        t !== found.time &&
        /\b(?:actually|instead|move|change|push|reschedule|switch|make that|delay|except|rather|or|later)\b/.test(
          normal(t),
        ) &&
        /\b(?:mon|tue|wed|thu|fri|sat|sun|today|tomorrow|\d+\s*(?:am|pm))/.test(normal(t)),
    )
  ) {
    delete found.time
    uncertain = true
  }
  if (
    /\b(?:not going to|will not|can't|never|no longer|not able to|cannot)\s+(?:send|provide|deliver|share|release|commit to|promise)\s+(?:the |any |a |this |that |our )?(?:log|quote|price|swap|estimate|report|summary|breakdown|timeline|totals|counts|it|that|anything)\b/.test(
      all,
    )
  ) {
    delete found.work
    delete found.time
    uncertain = true
  }
  const checks = [
    ['limit', 'Decision', c.limit],
    ...(hc
      ? [
          [
            'privacy',
            'Applicant privacy',
            'Explain how you will keep applicant names and numbers private.',
          ],
        ]
      : []),
    ['work', c.report, c.work],
    [
      'time',
      c.clock,
      found.work
        ? 'Give the client a clear deadline of ' + c.clock + '.'
        : 'Tie the work to ' + c.clock + '.',
    ],
  ].map(([key, label, tip]) => ({ key, label, tip, quote: found[key] || '' }))
  const missing = checks.filter((x) => !x.quote)
  if (uncertain && !missing.length && !revisit && !correction)
    revisit =
      'One part of the reply sounds tentative or conflicts with the rest. State one offer and one deadline.'
  const status = risks.length ? 'risk' : missing.length || uncertain ? 'revise' : 'ready'
  const question =
    correction && !risks.length
      ? 'Which offer still stands and when can I expect it?'
      : risks[0]?.question ||
        (!found.limit
          ? c.ask
          : hc && !found.privacy
            ? 'What will happen to the names and numbers?'
            : !found.work
              ? 'What exactly will I receive?'
              : !found.time || uncertain
                ? 'Which commitment and deadline should I put in my notes?'
                : c.follow)
  const closing = {
    'HC-01':
      'Operations will decide who works nights. Compare the source totals with the 48 submissions before the renewal conversation.',
    'ARCH-01':
      'Give dispatch the hourly counts. Ask them to match the six bookings to call records before drawing conclusions about the ads.',
    'ARCH-02':
      'The marketing VP can weigh the options. Get written approval before adding anything to the production schedule.',
    'ARCH-08':
      'Use the log to compare the request time with the last ad delivery. Leave the refund decision with the founder.',
  }
  const message =
    correction && !risks.length
      ? 'I see a change of plan. Replace the earlier wording with just the commitment that still stands.'
      : risks[0]?.line ||
        missing[0]?.tip ||
        revisit ||
        (uncertain
          ? 'I found conflicting or tentative wording. State one firm offer with its deadline.'
          : closing[id])
  return {
    status,
    message,
    question:
      revisit && reviewClause && !risks.length && !missing.length
        ? denial
          ? 'What can I still expect from you, and when?'
          : 'Which part of that statement can we verify today?'
        : question,
    checks,
    risks,
    focus: revisit && !risks.length && !missing.length ? reviewClause : '',
  }
}
