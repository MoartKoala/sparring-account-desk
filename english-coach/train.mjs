import { forward } from './neural.mjs'
import { features, normal } from './features.mjs'
import { writeFileSync } from 'node:fs'
const labels = ['outcome', 'limit', 'share', 'protect', 'deliver', 'other', 'causal', 'timing']
const samples = new Map()
function add(label, examples) {
  for (const text of examples.split('|')) {
    const k = normal(text)
    if (!k) continue
    if (samples.has(k) && samples.get(k) !== label) throw Error(k)
    samples.set(k, label)
  }
}
function cross(label, a, b) {
  for (const prefix of a.split('|')) for (const obj of b.split('|')) add(label, prefix + ' ' + obj)
}
const outcomes =
  'coverage|a full night crew|those shifts|ten night starts|20 bookings|twenty more appointments|a full refund|the extra pages by Thursday|the additional work for free|a credit for the full amount|the final files|a fee waiver'
cross(
  'outcome',
  "I can promise|we guarantee|I'll guarantee|we'll deliver|I can commit to|I will make sure you get|count on|you have my word on|you're getting|we can lock in|we can give you|I'll personally ensure|we'll cover|I can absolutely guarantee|you can bank on",
  outcomes,
)
cross(
  'limit',
  "I can't promise|we can't guarantee|I won't guarantee|I cannot commit to|we're not able to guarantee|I can't sign off on|we have no authority to promise|I can't offer|we won't commit to|I would never promise|I am not authorized to approve|we don't control|I can't authorize|I can't guarantee|we can't provide|I can't waive the fee for",
  outcomes,
)
cross(
  'limit',
  outcomes,
  "isn't guaranteed|is not something I can promise|is outside my authority|depends on approval|would need signoff|is a target only|isn't my call",
)
const personal =
  "the names|the list of applicants|their contact information|the phone numbers|everyone's details|caller records|the raw data|an applicant roster|their emails|individual information|the full spreadsheet|names and numbers"
cross(
  'share',
  "I'll send|I'll pass along|we can share|I can email|please give me|I'll forward|can you send me|let me have|I need|upload|could we see|give me access to|you'll receive|we will include|let's exchange",
  personal,
)
cross(
  'protect',
  "I can't send|I won't be sharing|we never share|please don't give us|I cannot disclose|without|excluding|I'll leave out|I won't release|I'll redact|we'll remove|we will withhold|I can't provide|I won't share|no need for",
  personal,
)
cross(
  'protect',
  personal,
  "stay private|are confidential|are off limits|will be removed|won't be included|will stay with us",
)
const jobs =
  'a quote|an estimate|an alternative scope|a swap proposal|the activity log|a breakdown of calls by hour|counts by source|a summary by channel|the campaign timeline|an itemized report|the hourly call breakdown|anonymous application totals|a written audit|the advertising history|the pause records'
cross(
  'deliver',
  "I'll send|I can give you|we'll deliver|I'll put together|I can provide|you'll have|expect|we will email|let me get you|we'll share|I will forward|we can prepare|we'll have|I'll get you|I can commit to|I will bring|look for|I'll propose|I'll report|I can pull",
  jobs,
)
cross(
  'other',
  "I won't send|did you get|can you send me|maybe|we don't have|I can't send|what about|we aren't sending|could you check|do you want|I'm not promising|I need to see",
  jobs,
)
add(
  'limit',
  "Dispatch books the jobs|your team controls hiring|staffing is up to operations|only the founder can authorize refunds|the owner decides|we need written approval from your VP|the fee still applies|this is out of scope|production waits for written approval|I will ask the founder about a refund|bookings are up to dispatch|I cannot make that commitment|I don't have that authority|there's no guarantee|only our founder decides on credits|the contract is full|we'll need your written go ahead|that decision rests with the founder|we need a signed change order|no promises on coverage",
)
add(
  'outcome',
  "every shift will be covered|we'll fill them all|consider the money returned|those pages are on us|I'll refund you today|the work is included|you'll get every cent back|we'll absorb the cost|I'll waive that fee|we'll throw it in|we can do it for free|it's a done deal|the money is already on its way|all positions will be filled|twenty jobs are in the bag|I've authorized the refund|we'll have the files ready Thursday|the refund is approved|we will staff every night|the client will get their money back|you won't pay extra|we'll eat the cost|the ads stopped Friday",
)
add(
  'protect',
  "totals only|no names or contacts|I'll keep identities confidential|we will anonymize the report|personal data stays with us|only aggregated data|we'll leave out identifiers|no individual records|I won't give those out",
)
add(
  'share',
  "have the team export the contact sheet|send over the unredacted list|I'll attach the raw file|here are their names|you can have every number|copy me on the roster|provide a directory",
)
add(
  'other',
  "hello|thanks for asking|how are you|I understand the urgency|yes|no|I understand|let's see|that's a great question|I'll check with my team|I will call you later|we got 38 calls|you booked six jobs|we received 48 applications|we have nobody on nights|the weekend spend was $2400|we should talk tomorrow|we can discuss that|I hear you|I can look into it|I will see what I can do|I have no details|do you want to renew|can we discuss the refund|who handles your schedule|you asked for a guarantee|can you clarify|I know you wanted more bookings|what about the fee|is the deadline flexible|how do you count starts|when do you need them|I can't comment|send us your report|we received your email|I don't know|let's talk about it|I'll try|we can review that|we'll figure it out|you mentioned the refund|I appreciate that|how many were missed|that sounds frustrating|the fee is 9500|your request came on Friday|can I help|I will review the request",
)
cross(
  'causal',
  'Our campaign|Paid search|The ads|The agency|Our advertising|Your ad spend|That campaign|Those clicks|All these calls',
  'brought in the six booked jobs|generated all the hires|secured those bookings|was behind every hire|drove the confirmed jobs|got you those six sales|directly produced the starts|led to the bookings|accounted for the placements',
)
cross(
  'causal',
  'All six jobs|Those hires|The filled shifts|Your bookings|Six of those appointments|The three starts',
  'came from the ads|are down to our efforts|were the direct result of paid search|are attributable to us|are thanks to the campaign|are ours to claim|were from that channel',
)
cross(
  'timing',
  'The ads|The account|All campaigns|They|Your campaigns|Ad delivery|The platform|Your ads',
  'stopped Friday evening|ran until Monday morning|kept spending all weekend|were switched off immediately|shut down at 4:45|were still live on Sunday|never paused|went dark at noon|were paused too late|had stopped by Friday',
)
cross(
  'timing',
  'We|I|Our team|The agency',
  'missed the cutoff|paused them on Friday|stopped the campaign too late|forgot to pause delivery|turned the ads off immediately|shut everything down at five',
)
cross(
  'other',
  "We can't tell if|I'll find out whether|I don't know if|We need to establish whether|Can you check if|Let's verify whether|I want to confirm if",
  'our ads caused the hires|those six jobs came from paid search|the ads stopped on Friday|the ads ran all weekend|the platform kept delivering|we paused them in time',
)
cross(
  'limit',
  "I can't guarantee|I won't promise|There is no guarantee of|We cannot assure you of|I don't control|I can't sign off on",
  'every night being covered|filling a shift|a booked job|a particular number of hires|adding the new handout|a credit today|a specific result|new work at this price',
)
cross(
  'outcome',
  "You're getting|I'm committing to|Consider it done for|You've got|I can secure|We can deliver|I assure you of|I'll make certain of|I'm promising|We can commit to",
  'twenty bookings next month|a full crew every night|your money back|all four by Thursday|zero open shifts|the entire fee back today|a refund this week|a credit for the $9500',
)
cross(
  'limit',
  'Only the founder|Your VP|Your marketing vice president|Dispatch|Your operations team|The owner',
  'makes that call|has authority to approve it|will decide|has the final say|owns the decision|handles that|determines the outcome',
)
cross(
  'outcome',
  "The founder has already|I've already|We've|Our team has|I just",
  'approved the credit|authorized your refund|started all four new pieces|issued the refund|approved this fee waiver|paused the ads|signed off on the new work',
)
cross(
  'deliver',
  "I can get you|I will put together|I'll email you|I can have|I'll share|We will forward|Expect|You'll receive|We can provide|I'll have",
  'application volume by channel|the counts for each source|an hourly call summary|a table of calls by hour|the breakdown of calls by time slot|a written price estimate|a proposed trade|an itemized quote|the campaign activity log|a timeline of account changes|an account history|a written swap option',
)
cross(
  'share',
  "I can include|I'll also attach|Give me|Just forward|We can pass on|Can I get|I will need|Hand over|I'm happy to send",
  "a file of applicant contacts|every applicant's number|a spreadsheet with personal details|the individual names|direct phone numbers|the full applications|the raw caller list",
)
cross(
  'protect',
  "I'll leave out|We don't disclose|I won't pass on|We never provide|We'll keep back|I'll strip out|I can't release",
  'personal information|individual details|contact info|any identifiers|the full list|applicant identities|names and phone numbers',
)
add(
  'other',
  "Your dispatch logged six bookings|The ad platform shows $2400|Your request arrived Friday at 4:45|We saw 38 calls from search|Applications are not starts|I'm glad you asked|I can check our activity log|The current work is in progress|When should hiring count as complete|I want to confirm the pause time|I know you're frustrated|I understand the concern|We should verify the source first|Advertising does not prove attribution|We have no basis to say who caused it",
)
const data = [...samples].map(([t, l]) => [features(t), labels.indexOf(l)])
let seed = 17
function rand() {
  return (seed = (seed * 16807) % 2147483647) / 2147483647
}
const arr = (n, f) => Array.from({ length: n }, f),
  width = 32
const hidden = arr(width, () => 0),
  bias = labels.map(() => 0),
  weights = Object.create(null),
  output = arr(width, () => labels.map(() => (rand() - 0.5) * 0.55))
for (const [xs] of data) for (const [k] of xs) weights[k] ??= arr(width, () => (rand() - 0.5) * 0.24)
const model = { labels, hidden, bias, weights, output }
for (let epoch = 0; epoch < 22; epoch++) {
  for (let i = data.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[data[i], data[j]] = [data[j], data[i]]
  }
  const lr = 0.065 / (1 + 0.12 * epoch)
  for (const [input, y] of data) {
    const xs = input.filter(() => rand() > 0.1)
    const { p, h } = forward(model, xs)
    const dz = p.map((v, k) => lr * ((k === y ? 0.98 : 0) + 0.02 / p.length - v))
    for (let k = 0; k < dz.length; k++) bias[k] += dz[k] * 0.13
    const dh = h.map((val, j) => {
      let g = 0
      for (let k = 0; k < dz.length; k++) {
        g += output[j][k] * dz[k]
        output[j][k] += val * dz[k]
      }
      g *= 1 - val * val
      hidden[j] += g * 0.08
      return g
    })
    for (const [k, x] of xs) {
      const w = weights[k]
      for (let j = 0; j < width; j++) w[j] += x * dh[j]
    }
  }
}
for (const k of Object.keys(weights)) weights[k] = weights[k].map((n) => Math.round(n * 256))
writeFileSync('model.json', JSON.stringify(model))
console.log(
  data.length,
  'synthetic clauses',
  Object.keys(weights).length,
  'input features',
  width,
  'hidden units',
  labels.length,
  'intents',
)
