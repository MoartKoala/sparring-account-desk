// Select only defensible positive evidence. A high intent score cannot by
// itself identify a speaker, an object, or the task that owns a timestamp.
import { normal } from './features.mjs'

const objects = {
  'HC-01': {
    domain:
      /\b(?:night\w*|start\w*|cover\w*|staff\w*|shifts?|hiring|placements?|crew|workers?|vacanc\w*|hires?|openings?|headcount|roster|positions?|recruit\w*|attendance|show(?:s|ing)? up|fill\w*|people)\b/,
    actor:
      /\b(?:operations?|ops|schedulers?|your (?:hiring |operations? )?(?:team|office|staff)|recruit\w*|hiring (?:manager|team)|you (?:decide|schedule|hire))\b/,
    other:
      /\b(?:hires?|bookings?|conversions?|placements?|sales|revenue|budgets?|spend|quality|scores?|demographics?|shifts?|costs?|starts?|payroll|prices?|clicks?|impressions?)\b/,
  },
  'ARCH-01': {
    domain:
      /\b(?:book\w*|jobs?|installs?|appointments?|sales|conversions?|20|twenty|visits?|scheduling|service orders?|work orders?|outcomes?|targets?|results?)\b/,
    actor:
      /\b(?:dispatch\w*|the office|your (?:office|team|staff)|schedulers?|you (?:decide|manage|book|schedule))\b/,
    other:
      /\b(?:budgets?|revenue|profit|weather|sales|staffing|shifts?|impressions?|clicks?|costs?|schedule|bookings?|visits?|jobs?|prices?|spend|phone numbers?|hourly rate|staff hours?)\b/,
  },
  'ARCH-02': {
    domain:
      /\b(?:fee\w*|charg\w*|budget|scope|free|cost\w*|extras?|additional|contract\w*|retainer|includ\w*|change\w*|production|additions?|design\w*|handouts?|pieces?|pages?|print\w*|assets?|materials?|work|deliverables?|thursday|waiv\w*|approv\w*|sign off)\b/,
    actor: /\b(?:vp|vice president)\b/,
    other:
      /\b(?:original (?:work|pages?|contract)|old quote|existing (?:agreement|pages?|fee)|previous|unrelated|already spent|last year|from (?:a |the )?(?:book|article|client|movie)|quotation from|past (?:work|order)|hours (?:used|spent)|printing only)\b/,
  },
  'ARCH-08': {
    domain:
      /\b(?:refund\w*|credit\w*|reimburs\w*|compensat\w*|money|fee|repay\w*|9,?500|revers\w*|return\w*|chargeback|financial remedy|payment|payback|give .{0,12}back)\b/,
    actor: /\bfounder\b/,
    other:
      /\b(?:meeting|vacation|login|sick|holiday|absence|password|security|contact|phone|training|attendance|employee|payroll|time off|call|support ticket|travel|visitor|shipping|time sheet|visitor|workout|lunch|weather|chat|message|error|maintenance|inventory) (?:log|logs|history|timeline|records?|report|ledger|journal|schedule)\b/,
  },
}
const refused =
  /\b(?:can't|no|not|never|unable|refus\w*|declin\w*|out of|outside|off (?:the )?(?:table|limits)|off limits|beyond|is not up to|lack|too early|neither|nor|unable)\b/
const resultVerb =
  /\b(?:throw in|absorb|add|do|build|make|give|deliver|put|take on|guarante\w*|promis\w*|commit\w*|determin\w*|assur\w*|ensur\w*|pledge\w*|forecast|lock\w*|control\w*|authori\w*|approve|predict|deliver|offer|provide|waive|waiving|include|cover|sign off|up to|decide|in charge|responsib\w*|mine to|ours to|within|power|say|make .{0,15}happen|my call|our call|call to make|issue|comp|grant|absorb|promise|refund|guaranty|extend|fit|fill|staff|schedule|do|give|add|throw|waiv\w*|make that call)\b/
const owns =
  /\b(?:controls?|responsib\w*|runs?|oversees?|decides?|owns?|handles?|manages?|schedules?|makes?|books?|hires?|fills?|up to|rests?|falls?|depends?|determines?|job|call|decision|authority|sets?|covers?|belongs?|in charge|has (?:the )?final say|is (?:with|for)|sits? with|comes? down to|can (?:hire|schedule|book|decide|approve)|is up to|does the|in the hands|lie[sd]? with)\b/
const authorization =
  /\b(?:approv\w*|consent|clearance|sign(?:ed|s|ing)? ?off|authori\w*|permission|written|writing|green light|grant\w*|decid\w*|decision|say|owns?|okays?|discretion|has to|weigh in|up to|rests?|makes? the call|only|review\w*|call|handles?|issue|issuing|can give|can offer|belongs?|has the final|must give|needs? to|has to)\b/
const routing =
  /\b(?:ask|refer|forward|take|pass|escalat\w*|route|bring|submit|raise|check with|flag|run|put|consult|defer|goes to|send|hand|present|leave|talk to|bring|go to|going to|hand off|put .{0,24}in front of)\b/
const unrelated =
  /\b(?:lunch|rain|weather|temperature|dinner|food|parking|password|unrelated|traffic|pizza|laptop|flights?|tickets?|sports?|vacation|payroll|our meeting|my calendar|my availability|software|feedback survey)\b/
const wrongActor =
  /\b(?:assistant|intern|account manager|sales(?:person)?|finance|billing team|marketing manager|sales manager|office manager|designer|dispatcher|ceo|manager|owner|client|agency|you|accounting|supervisor)\b/
const contextRefusal =
  /\b(?:that|this|it|those|request|what you are asking|any promises|anything|final say|my authority|our authority|authorized|decision|do so|make that call|sign off|permission)\b/
const generic =
  /^(?:(?:sorry|unfortunately|no|well)[, ]+)?(?:(?:i|we) (?:am |are )?(?:can't|will not|do not|never|not (?:able|authorized) to|have no authority to) (?:promise|approve|authorize|guarantee|commit|sign off|do|decide|offer)(?: (?:to |on )?(?:it|that|this|those|anything|results|that outcome))?|no (?:promises|guarantees)|(?:it|that|this)(?:'s| is) not (?:my|our) (?:call|decision))[.! ]*$/
export function authority(id, s) {
  const cfg = objects[id]
  if (
    s.includes('?') ||
    unrelated.test(s) ||
    /^(?:imagine|hypothetically|suppose|if|maybe|i wonder)\b/.test(s)
  )
    return false
  const actor = cfg.actor.test(s),
    domain = cfg.domain.test(s)
  const negative = refused.test(
    s.replace(
      /\b(?:no later than|no problem|no doubt|no matter|not only|no (?:name|number|phone|contact|personal|applicant|individual|caller|identif)\w*)\b/g,
      '',
    ),
  )
  if (
    /\b(?:intend to|follow through|(?:do|deliver) (?:that|this|it)|actually|deadline|timeline|date|time)\b/.test(
      s,
    ) &&
    !domain &&
    !actor
  )
    return false
  if (generic.test(s)) return true
  if (
    /^(?:i|we) (?:can't|will not|do not|never) (?:promise|guarantee|commit to|assure|approve|authorize)\b/.test(
      s,
    ) &&
    !/\b(?:when|deadline|timing|delivery|log|report|payment date|summary|quote|estimate|breakdown|totals?|name|numbers?|privacy|security|respon\w*|time)\b/.test(
      s,
    ) &&
    (domain ||
      /\b(?:outcome|result|that|this|those|it|anyone|anybody|people|show up|any number|more|how many)\b/.test(
        s,
      ))
  )
    return true
  if (
    id === 'ARCH-02' &&
    domain &&
    /\b(?:can't|will not|do not|never|unable to)\b.{0,36}\b(?:free|without (?:another |a |an )?(?:fee|charge|approval)|at (?:this|the same|our current) (?:price|fee)|in scope|fit|include|cover|absorb|add|waive|work in|bundle)\b/.test(
      s,
    )
  )
    return true
  if (
    (domain || contextRefusal.test(s)) &&
    negative &&
    resultVerb.test(s) &&
    !/\b(?:not sure|not know|unclear|not certain|not yet|no one|no idea|no (?:filled|current|night|reported|recorded|booked|confirmed|guaranteed) (?:shifts?|jobs?|starts?|bookings?)|no (?:starts?|hires?|bookings?)|not verified)\b/.test(
      s,
    ) &&
    !/\b(?:do not|can't|never|not) (?:think|know|understand|remember|doubt|believe|deny|rule out|disagree|imagine|accept|recall)\b/.test(
      s,
    )
  )
    return true
  if (id === 'ARCH-02') {
    if (
      actor &&
      authorization.test(s) &&
      !/\b(?:not required|not necessary|not need|does not|has not (?:seen|read|received)|the vp (?:will|can) (?:approve|authorize) (?:lunch|an invoice))\b/.test(
        s,
      )
    )
      return true
    return (
      domain &&
      /\b(?:outside|beyond|out of|not (?:in|included|covered|part|cover)|(?:fee|contract|scope|retainer) (?:is |already )?(?:full|covers only|includes only)|separate (?:fee|charge|scope|project|work)|extra (?:charge|cost|fee)|additional (?:cost|fee|charge)|scope change|change (?:in|of|to) (?:the )?scope|at capacity|no room|need\w* .{0,24}(?:signoff|approval|consent)|requires? .{0,18}approval|subject to .{0,12}approval)\b/.test(
        s,
      ) &&
      !wrongActor.test(s.replace(/(?:your|the) client'?s? /g, ''))
    )
  }
  if (id === 'ARCH-08')
    return (
      actor &&
      (authorization.test(s) ||
        (routing.test(s) && (domain || /\b(?:it|that|this|request|claim)\b/.test(s))))
    )
  if (
    id === 'HC-01' &&
    actor &&
    /\b(?:operations|ops)\b/.test(s) &&
    /\bnot\b/.test(s) &&
    !/\b(?:not (?:in|able|going|ready|yet|aware|willing|available|approved|sure|authorized|responsible)|operations (?:does |will |can |has |is )?not|not operations)\b/.test(
      s,
    )
  )
    return true
  if (
    id === 'HC-01' &&
    actor &&
    /\b(?:not us|not (?:the |our )?agency|not (?:the )?(?:ads|campaign|advertising|marketing|me|you)|not (?:the |my |our )?(?:job|role|call|team|responsibility)|not (?:mine|ours|me)|their call|your call)\b/.test(
      s,
    )
  )
    return true
  if (
    id === 'ARCH-01' &&
    /\b(?:ads?|advertising|campaign|we|i|agency)\b.{0,18}\b(?:can't|do not|will not|never)\b.{0,26}\b(?:book|control|schedule|promise|guarantee|close|decide|ensure)\b/.test(
      s,
    )
  )
    return true
  return (
    domain &&
    ((actor && owns.test(s)) ||
      /\b(?:target|goal|aspiration|objective|aim|out of (?:my|our) hands|outside (?:our|my)|beyond (?:our|my)|can only (?:aim|try))\b/.test(
        s,
      ))
  )
}

// Only count a protection that actually excludes identifying data. A mention
// of names, the word "private" in "private email", or a prior refusal about
// staffing is not a privacy commitment.
export function excludesIdentity(s) {
  if (
    /\b(?:names?|numbers?|contact details|personal (?:data|information)|identifiers?)\b.{0,36}\b(?:stay|stays|remain|remains|left|kept|leave|will not|never|not (?:included|shared|in|on|shown|visible)|come out|off the|out of|are out|are excluded)\b/.test(
      s,
    ) &&
    !/\b(?:include|share|send|give|leave in|remain visible|stay visible|stay on|stay in the (?:report|file)|remain in the (?:report|file))\b.{0,14}\b(?:names?|numbers?)\b/.test(
      s,
    )
  )
    return true

  const field =
    /\b(?:names?|numbers?|mobiles?|phones?|contacts?|addresses?|e ?mails?|ids?|identif\w*|identit\w*|details?|private (?:data|info\w*)|personal (?:data|info\w*)|individual records?|pii|resumes?|roster|raw (?:records?|data|applications?|submissions?|forms?))\b/
  const hidden =
    /\b(?:omit\w*|withhold\w*|strip\w*|remov\w*|redact\w*|exclud\w*|suppress\w*|not (?:be |leave|shown|listed|included|attached|shared)|stay\w*|kept|keep|protect\w*|mask\w*|leave\w* .{0,36}out|left out|off limits|confidential|internal|remain\w*|no (?:sharing|access|identifiable|applicant|individual|personal|identifying|contact|caller)|never (?:share|send|disclose|release)|private|out of (?:the|my|your|our) (?:report|file|summary))\b/
  const refuse =
    /\b(?:no|without|minus|never|can't|not|unable|refuse|decline|neither|nor)\s+(?:(?:can |will |to )?(?:(?:disclose|offer|release|provide|include|send|pass|give|access|share|hand over|ask for|supply|forward|post|attach|show|export|reveal|circulate|publish|receive|turn over|list|add|request)\s+))?(?:(?:you|any|out|the|their|all|applicant|candidate|caller|individual|personal|identifying|phone|mobile|contact|private|other|employee|raw|one|sensitive|client|full|direct) ){0,5}(?:names?|numbers?|contacts?|addresses?|ids?|emails?|phones?|identif\w*|identit\w*|details?|data|information|files?|records?|roster|pii|list|applications?)\b/
  if (
    /\b(?:not|never|can't|unable to|no need to) (?:be |going to )?(?:keep|protect|obscure|hide|omit|withhold|anonymi\w*|remove|strip|redact|de ?identify|mask|exclude)\b/.test(
      s,
    )
  )
    return false
  if (
    /\b(?:anonym\w*|de ?identified|aggregate(?:d)? (?:figures|counts|numbers|totals|data|report|summary|statistics|breakdown)|only (?:share |send |provide |give |publish |offer |include )?(?:the |you )?(?:aggregate\w*|totals|counts|statistics|figures)|(?:totals|counts|statistics|numbers|figures|aggregates) only|in aggregate|non identifying)\b/.test(
      s,
    )
  )
    return true
  return (
    field.test(s) &&
    (hidden.test(s) ||
      refuse.test(s) ||
      /\b(?:can't|never|not|decline to|unable to)\b.{0,60}\b(?:or|nor) (?:share|send|provide|disclose|supply|give|include|release|forward|hand over|pass|reveal)\b/.test(
        s,
      ))
  )
}

const sourceMeasure =
  /\b(?:counts?|totals?|breakdown|split|break down|number of (?:submissions?|applications?|applicants?|forms?)|how many|distribution|tall(?:y|ies)|volume|figures|stats|figures|numbers|submissions?|applications?|forms?|applicants?|aggregate\w*|summary|report|table|lead[s]?)\b/
const bySource =
  /\b(?:by|per|for each|from each|across|for every|broken down by|grouped by|from every|for the different|by referral)\s+(?:(?:each|referral|application|traffic|lead|recruiting|marketing|ad|individual|different|original|intake|advertising|submission) ){0,3}(?:sources?|channels?|referrers?|origins?|sites?|platforms?|campaigns?|medium|media)|\b(?:source|channel|referral|site|platform|campaign|origin)\s+(?:by \w+ )?(?:totals?|breakdown|split|counts?|tall(?:y|ies)|figures|numbers|summary|report|volumes?)\b|\b(?:where .{0,35}(?:came|come|from)|which .{0,12}(?:source|channel).{0,24}(?:sent|drove|supplied|generated|brought))\b/
const callMeasure =
  /\b(?:calls?|incoming|picked up|picked up and missed|unanswered|missed|answered|ring\w*|inbound|phone|callers?|answer rates?|volume|totals?|counts?|breakdown|distribution|tally|log|summary|report|figures|traffic|numbers)\b/
const byHour =
  /\b(?:hourly|hour by hour|by (?:the )?hour|per hour|each hour|in one hour (?:blocks|buckets)|in hour (?:blocks|slots)|by individual hour|sorted by hour|by time received|hour of (?:the )?day|for each hour|every hour|by time (?:block|slot|of day)|by clock hour|each clock hour|for every hour|by each hour|in hourly (?:blocks|buckets|intervals)|hour (?:bands?|slots?|blocks?|buckets?))\b/
const price =
  /\b(?:quotes?|quotation|pricing|prices?|estimate|cost proposal|proposal (?:to|for|on|with|showing)|priced proposal|costs? (?:proposal|options?|breakdown|estimate|comparison)|what .{0,36}(?:would|will) cost|swap\w*|trade off\w*|tradeoffs?|scope trade|trade options?|replacement (?:option|proposal)|substitut\w*|scope options?|revised scope|change order|exchange|trade out|what .{1,30}replace|(?:propos\w*|offer|suggest\w*|recommend\w*) .{0,36}(?:replace|replac\w*|trade|switch|dropping|substituting|exchange))\b/
const record =
  /\b(?:logs?|timeline|time stamps?|timestamps?|audit trail|histories|history|records?|activity report|itemized (?:statement|breakdown)|account audit|spend report|delivery report|pause report|account report|event trail|audit (?:report|history)|ledger|breakdown of .{0,15}charges|chronology|activity (?:export|file|sheet|report)|delivery and billing (?:data|details)|account activity|trail of (?:the )?(?:charges|changes|events|delivery))\b/
export function describesWork(id, s) {
  if (
    id === 'HC-01' &&
    /\b(?:visitors?|browsed|checked out|scrolled|clicked through|arrived at|users?|viewers?|views?|landings?|arrivals?|browsers?|page loads?|page hits?|hit the page|people who (?:saw|went|read|looked|opened|landed|reached|visited|viewed|clicked|accessed)|form (?:opens?|starters?|abandonments?)|incomplete forms?|website sessions?)\b/.test(
      s,
    ) &&
    !/\b(?:not|exclude|compare|versus|against)\b/.test(s)
  )
    return false
  if (
    id === 'ARCH-01' &&
    /\b(?:call (?:costs?|value|minutes?|duration|time)|website|web traffic|page views?|spending|voicemail transcripts?|caller list|recordings?|conversion rates?)\b/.test(
      s,
    )
  )
    return false
  if (
    id === 'ARCH-08' &&
    /\b(?:sample|blank|template|example|dummy|empty|typical|usual|forecast|hypothetical|future|projected|proposed|hypothetical|model|training|demo|generic|test)\b/.test(
      s,
    )
  )
    return false

  if (
    /\b(?:other|another|different|previous|former|unrelated) (?:company|project|customer|agency|campaign|account|client|brand|case|report|office)s?\b/.test(
      s,
    )
  )
    return false
  if (
    id === 'ARCH-02' &&
    /\b(?:quote|estimate|pricing|prices?|proposal|quotation) (?:for|on|about|covering|of|to)\b/.test(
      s,
    ) &&
    !/\b(?:pages?|new|work|handouts?|changes?|addition\w*|extra\w*|swap|trade|scope|print\w*|these|those|them|that|it|this|your request|the request|pieces?|assets?|deliverables?|vp|review|marketing|show|approval|consideration|added|what|you|replace\w*|both|items?|options?|design\w*|cost\w*)\b/.test(
      s
        .split(
          /\b(?:quote|estimate|pricing|prices?|proposal|quotation) (?:for|on|about|covering|of|to)\b/,
        )
        .at(-1),
    )
  )
    return false
  // A metric needs the right unit. Source, hour and timeline can
  // each describe a different artifact that happens to use the same clock.
  if (
    id === 'HC-01' &&
    /\b(?:interviews?|conversion rates?|qualifications?|candidate ratings?|scores?|visits?|traffic|page ?views?|clicks?|impressions?|sessions?|opens?|views?|starts?|form loads?|bounces?|site hits?|unique visitors?)\b/.test(
      s,
    ) &&
    !/\b(?:compare|versus|alongside|against|in addition to|do not|not|exclude|without|separate from|as distinct from)\b/.test(
      s,
    )
  )
    return false
  if (
    id === 'ARCH-01' &&
    /\b(?:averag\w*|mean|median|overall|peak|length of|staff\w*|call lengths?|booked|who (?:scheduled|converted)|duration|busiest|only (?:one|the busiest)|clicks?|click through|impressions?|ad views?|call duration|minutes?|hold times?|call length|conversion rates?|wait times?|billable hours?|staff hours?)\b/.test(
      s,
    ) &&
    !/\b(?:compare|versus|alongside|against|in addition to|do not|not|exclude|without|separate from|as distinct from)\b/.test(
      s,
    )
  )
    return false
  if (
    id === 'ARCH-02' &&
    /\b(?:original|existing|current|contracted|agreed|old|past|prior|previous|first two|already (?:included|covered|paid)|campaign update)\b/.test(
      s,
    ) &&
    !/\b(?:swap|trade|replac\w*|additional|extra|new|additions?|three|handout|beyond|change order|instead of)\b/.test(
      s,
    )
  )
    return false
  if (
    id === 'ARCH-08' &&
    /\b(?:procedure|process\w*|steps?|my own|staff activity|phone calls?|meetings?|support tickets?|refund steps?|refund policy|policy|reimbursement|refund timeline|typical|usual|proposal|approval process|next steps?|project|training|onboarding|resolution|case management|escalation|internal review)\b/.test(
      s,
    ) &&
    !/\b(?:account activity|ad delivery|delivery and billing|charges and delivery|ad spend|campaign activity|platform activity|spending history|actual charges|event log)\b/.test(
      s,
    )
  )
    return false
  if (
    objects[id].other.test(s) &&
    !/\b(?:compare|check|match|whether|verify|investigate|to see|before|to help|so (?:that|we|you|dispatch)|for (?:your|the) (?:vp|founder)|you (?:want|asked)|to review)\b/.test(
      s,
    )
  ) {
    if (
      !(
        (id === 'HC-01' && /\b(?:submission|application|applicant|form)s?\b/.test(s)) ||
        (id === 'ARCH-01' && /\b(?:answered|missed|calls?)\b/.test(s))
      )
    )
      return false
  }
  if (unrelated.test(s.replace(/\b(?:traffic source|traffic channel)\w*\b/g, 'source')))
    return false
  if (id === 'HC-01') return sourceMeasure.test(s) && bySource.test(s)
  if (id === 'ARCH-01') return callMeasure.test(s) && byHour.test(s)
  if (id === 'ARCH-02') return price.test(s)
  return record.test(s)
}

const sender =
  /\b(?:(?:i|we|the agency|our (?:agency|team)) (?:can|will|shall|promise to|commit to|am going to|are going to|intend to|am|are|can commit to|am happy to|are happy to|can have|can get|am ready to|are ready to)|let me|let us|let's|i'm|we're|(?:i|we) (?:offer|propose|suggest|commit|pledge|guarantee|promise|recommend)|you (?:will|can) (?:have|get|receive|expect|see|look for|find|review|access|count on)|you (?:get|receive)|expect |look for |in your inbox|will (?:arrive|be (?:sent|delivered|ready|in your inbox|available|with you|shared|there)|reach|come|land|follow|go out|hit your inbox|be in your hands))\b/
const sending =
  /\b(?:send\w*|shar\w*|provid\w*|forward\w*|pull\w*|email\w*|deliver\w*|suppl\w*|bring|compile|give|giv\w*|produce|submit|present|post|put together|put .{0,10}in your (?:hands|inbox)|hand over|draft|prepare|issue|come back|follow up|propos\w*|show|outline|circle back|report|break (?:it |them )?down|lay out|offer\w*|return|quot\w*|pric\w*|suggest\w*|recommend\w*|write up|have|receiv\w*|expect|look for|see|in your inbox|make .{0,24}available|ready|land|map|draw up|package|mail|put|itemize|summariz\w*|detail|walk you through|tally|prepare|reach you|arrive|will follow|get you|get (?:the |a |an )?.{0,36}(?:to you|over to you|in your hands)|get (?:an?|the) (?:quote|estimate)|will get|you get|will (?:come|go out|hit)|access|publish|circulate|pass along|write|build (?:a |the )?(?:breakdown|log|timeline|summary|table))\b/
const indirect =
  /\b(?:ask|asks|asked|asking|remind|expect|have|need|want|let|pay|help|rely on|wait for|depend on|require|get|allow|invite|tell|told|encourage|count on|see|hear|heard|confirm|thank|advise|request (?:that )?|know|believe|imagine|assume) (?:for )?(?:you|your (?:team|office|assistant|staff|agency)|the client|the customer|them|him|her|someone else|another team|dispatch|the owner|the founder|my (?:assistant|team))\b.{0,26}\b(?:to |will |can |could |would |must |should |please )?(?:send\w*|email\w*|give|share|supply|post|forward|offer|provide|deliver|collect|prepare|receive from|quote|price|issue|handle|produce|create)\b|\b(?:you|they|client|customer|he|she|somebody|anyone|someone|dispatch|owner|assistant|finance) (?:(?:can|will|may|might|could|should|are to|must|need to|have to|shall|would) )?(?:send|supply|prepare|do|provide|produce|deliver|share|give|provide|quote|offer|compile|handle|email|forward)\b|\b(?:send|provide|give|email|show|share|forward|hand|deliver|pass) (?:me|us|to me|to us|our team|to our team)\b|\b(?:i|we) (?:will |can |shall )?(?:receive|request|obtain|ask for|collect|expect|need|seek|wait for|get from you|read|discuss|inspect|audit|check whether|confirm receipt of|review|look at|examine|talk about)\b(?!.*\b(?:and|then) (?:send|provide|email|deliver|share|forward|show|present|offer|propose|give)\b)/
const uncertain =
  /\b(?:whenever|until|upon (?:approval|receipt|confirmation)|barring|contingent|as and when|presuming|presumably|permitting|doubt\w*|told me|told us|think\w* (?:about|of)|suggestion|not sure|not saying|not certain|thinking|maybe|hope\w*|maybe|possible|perhaps|might|may|tentative\w*|probably|possibly|could|should|try\w*|attempt\w*|unsure|uncertain|around|roughly|sometime|approximately|assuming|assume|if|provided|providing|unless|contingent|pending|depending|subject to|as long as|on (?:the )?condition|as soon as|after (?:we|i|you)|once (?:i|we|you|your|the)|when (?:i|we|you|the client)|suppos\w*|hypothetical\w*|provisional\w*|flexible|optimistic|probabl\w*|aim\w*|plan to|intend to|wish|expect to|would (?:try|consider|like|want|plan|hope)|consider(?:ing)?|whether (?:i|we) (?:can|will)|see (?:what|how) (?:i|we) can|need (?:permission|approval)|had (?:planned|intended)|was going to|used to|went to|earlier|last (?:year|week|month)|previously|already (?:sent|provided)|(?:just|only) (?:a )?(?:proposal|guess|thought|suggestion|possibility|idea|example)|time permitting|give or take|allowing|on condition|if possible|only when|as a (?:goal|target))\b/
const negativeDelivery =
  /\b(?:never|refus\w*|declin\w*|unwilling|can't|not|without|unable|no longer|no (?:plan|intention|promise|commitment)|lack)\b.{0,64}\b(?:send|provide|deliver|share|forward|report|supply|email|receive|give|have|arrive|reach|offer|provide|release|show|promise|commit|produce|confirm|issue|prepare|expect|propose|price|quote|log|estimate|timeline|breakdown|count|swap|willing|able)\b/
const excluded =
  /\b(?:instead of|except for|rather than|in place of|excluding|without|no|not)\s+(?:any |the |a |an |our |your )?(?:price|quote|swap|estimate|report|log|timeline|totals|counts|application|hourly|activity|by source|by hour|per hour|by channel)\b/
const reported =
  /\b(?:(?:nobody|no one|somebody|someone|[a-z]+) (?:ever )?(?:said|wrote|suggested|claimed|thinks?|believes?|predicted|announced|assumes?|expects?|asked me to say)|quote me|quoting|you said|you told|your words|example|script|draft reads|suppose|imagine|if i said|pretend|repeat after me|someone said|this is what|were i to|here is what|if i were|my client said|told you|as an illustration|for instance|fictional example|example only)\b/
// A deadline on requesting or preparing records does not commit the
// speaker to getting those records to the client.
const intermediate =
  /\b(?:ask(?:ing)?|request(?:ing)?|chase|follow up with|reach out to|remind|have|instruct|contact|direct|tell|told|invite|prompt|task|call|message|contacting|wait for|check with|write to|assign|delegate|check on|see whether)\b.{0,60}\b(?:send|share|deliver|provide|supply|email|forward|release|prepare|produce|gather|get|give|pull|generate|compile|assemble|draft|put together)\b/
const firmHandoff =
  /\b(?:and|then|after that) (?:i |we )?(?:will |can )?(?:personally |also )?(?:send|share|deliver|email|forward|provide|give|publish|present|show|release)\b/
export function offer(id, s) {
  if (
    /\b(?:put in|make|send|submit|file|place|lodge|raise|draft|make|pass on|forward|initiate|open|write|email|prepare|create|issue|follow up on|check on)\b.{0,14}\b(?:request|ticket|inquiry|reminder|order)\b.{0,30}\b(?:for|to|about|regarding|asking|requesting)\b/.test(
      s,
    ) &&
    !firmHandoff.test(s)
  )
    return false
  if (
    /\b(?:ask|request|have|instruct|tell|want|need|remind|expect|wait for|encourage|trust|hope|arrange for)\b.{1,55}\b(?:send|provide|share|forward|deliver|email|issue|give|compile|gather|pull|prepare|release)\b/.test(
      s,
    ) &&
    !firmHandoff.test(s) &&
    !/\b(?:you (?:can )?expect|you will have|you will get|you will receive)\b/.test(s)
  )
    return false

  if (
    intermediate.test(s) &&
    !firmHandoff.test(s) &&
    !/\b(?:you will have|you can expect|you will receive|you will get|you will see)\b/.test(s)
  )
    return false
  if (
    /\b(?:ask|request|seek|order|ask for|reach out|submit|file|place|lodge|send|forward)\b.{0,16}\b(?:a request|request for|to have|to get|for a copy|the request)\b/.test(
      s,
    ) &&
    !firmHandoff.test(s)
  )
    return false
  if (
    /\b(?:ask|request|instruct|tell|have|task|direct|authorize|remind|let|chase|urge|expect|need|want)\b.{0,40}\b(?:team|billing|finance|staff|agent|accounting|operations|dispatch|support|department|person|assistant|colleague|agency|partner)\b/.test(
      s,
    ) &&
    !firmHandoff.test(s)
  )
    return false
  if (
    /\b(?:we|i) (?:will|can) (?:start|begin|try|attempt|aim|consider|request|discuss|review|read|seek|decide|arrange for|suggest that|recommend that)\b/.test(
      s,
    ) &&
    !firmHandoff.test(s)
  )
    return false
  if (
    /\b(?:to|for) (?:our|my|the) (?:billing|support|marketing|finance|accounting|account|legal|internal|agency|sales) (?:team|lead|department|director|staff|group|manager)\b/.test(
      s,
    ) &&
    !/\b(?:to you|you and|you as well|copy you)\b/.test(s)
  )
    return false

  if (!describesWork(id, s) || !sender.test(s) || !sending.test(s)) return false
  if (/[?¿]/.test(s) || indirect.test(s) || reported.test(s) || excluded.test(s)) return false
  const plain = s
    .replace(
      /\b(?:even if|regardless of (?:whether|if)|whether or not|no matter (?:if|when|whether))\b(?=[^;.!?]+(?:still |remains? |is |are |stays? |has |have |does |do ))[^,;.!?]*/g,
      '',
    )
    .replace(
      /\b(?:even if|whether or not|regardless of whether) [^,;.!?]+(?=\b(?:i|we) (?:can|will) (?:send|provide|share|give|show|email)\b)/g,
      '',
    )
    .replace(
      /\b(?:even if|regardless of (?:whether|if)|whether or not|no matter (?:if|when|whether))\b[^,;.]*(?:,|$)/g,
      '',
    )
    .replace(/\b(?:even )?(?:while|with) .{0,26}(?:still )?pending\b/g, '')
    .replace(
      /\b(?:without|no) (?:any |the |individual |applicant |caller |their |identifying |personal )?(?:phone |contact )?(?:names?|numbers?|identifiers?|details?|info\w*|data|pii)(?: or (?:phone |contact )?(?:numbers?|details?|names?|info\w*))?\b/g,
      '',
    )
    .replace(/\b(?:no later than|not later than|no problem|not only)\b/g, '')
    .replace(
      /\b(?:to (?:see|check|confirm|determine|verify|review)|showing|to find out) (?:whether|if)\b.*$/,
      '',
    )
  if (!sender.test(plain) || !sending.test(plain) || !describesWork(id, plain)) return false
  if (
    /\b(?:once|as soon as|when|upon|providing|provided|if|depending on|unless|pending|assuming|subject to|until|whenever)\b/.test(
      plain.replace(
        /\b(?:verify|show|check|record|see|indicate|confirm|establish|telling us|find out|compare|document|review) (?:when|if)\b/g,
        '',
      ),
    )
  )
    return false
  if (uncertain.test(plain) || negativeDelivery.test(plain)) return false
  if (
    /\b(?:won't|can't|not|never|no|without)\b/.test(plain) &&
    !/\b(?:i|we) (?:will|can|shall) (?:also |only )?(?:send|email|give|provide|share|propose|deliver|offer|price|prepare|quote)\b/.test(
      plain,
    )
  )
    return false
  return true
}

// A time mentioned for a meeting, the client's action, or a competing
// delivery does not tell the client when this work will be sent.
const modifiers =
  /\b(?:later(?! than)|start(?:ing)? (?:on|at|by|to|the|a|my|our|compiling|preparing|assembling)|begin\w*|kick off|commence\w*|at (?:the very|a) (?:minimum|earliest|soonest)|at best|more or less|with (?:a little|some) luck|in (?:a few|several|some) (?:days?|weeks?|months?|years?|hours?)|at (?:the )?(?:earliest|soonest)|any time (?:after|around)|or later|or so|give or take|ish|approximately|earliest|following (?:week|month|year|tuesday|wednesday)|(?:day|week|month|year) (?:after|before|following|from|later)|in (?:\d+|one|two|three|four|a|an) (?:days?|weeks?|months?|years?|hours?)|plus (?:an?|\d+|one|two)|next (?:year|week|month|quarter)|by the end of|days? past|(?:hour|minutes?) (?:past|later|after|before)|no sooner|soonest|past (?:the |tue|wed)|later than|after|from now|thereafter|circa|around|about (?:tue|wed|\d)|not by|around then|before or after|except|barring|permitting|pending|assuming|unless|as long as|provided|dependent|if convenient|provisionally|roughly|by next|this time next|with luck)\b/
const otherEvent =
  /\b(?:and|so|then|to|for|while|as|when|during|before|after|once|by|but|until) (?:our |a |the |your |this |their |another |my )?(?:meeting|meet|call(?:back)?|planning call|scheduled call|appointment|discussion|approval|signature|signoff|review (?:starts|ends|is|with)|renewal|payment|printing|press deadline|decision|session|check in|conversation|conference|interview|visit|deadline (?:you|for)|(?:send|schedule|arrange|set up|attend|confirm|start|ask|request|need|discuss|approve|check|meet|finish|receive|review|join|sign|collect|decide|process|pay|have|return|follow up|present|complete|find|order|provide|have|visit|hold|wrap up|book) .{0,60}(?:on |at |by |before |this |next )?(?:mon|tue|wed|thu|fri|sat|sun|\d{1,2}[: ]).*)\b/
const unconnected =
  /\b(?:later|soon|eventually|some time|tomorrow|today|now|next time|asap|at some point|in due course|when ready)\b.{0,52}\b(?:meet|call|deadline|approve|see|you|we|by|on|at|(?:mon|tue|wed|thu|fri|sat|sun)\w*)\b/
export function attachesTime(s) {
  const t = s
    .replace(/\b(?:even if|whether or not|regardless of whether|no matter if)\b[^,;.!?]*/g, '')
    .replace(
      /\b(?:for|of|by) (?:all |the )?(?:48 |forty eight )?(?:applicants|submissions|applications|calls|forms)\b/g,
      'records',
    )
    .replace(/\b(?:no|not) later than\b/g, 'by')
    .replace(
      /\b(?:eastern|central|pacific|mountain) (?:daylight |standard )?time\b/g,
      (m) => m.split(' ')[0],
    )
    .replace(
      /\b(?:to|for) (?:your (?:marketing )?|the (?:marketing )?)?(?:vp|vice president) to review\b/g,
      '',
    )
    .replace(
      /\b(?:by|per|of|missed|answered|hourly|incoming|inbound|the|of the) calls?\b/g,
      'calls',
    )
  if (
    /\b(?:and|then) (?:send|prepare|deliver|email|give|make|provide|share) (?:an? |the |some |our )?(?:other|different|second|unrelated|invoice|reminder|receipt|invitation|contract|proposal for)\b/.test(
      t,
    )
  )
    return false
  if (
    /\b(?:and|then|to) (?:invoice|bill|reach out|talk|call|schedule|phone|arrange|meet|discuss|visit|speak|follow up|chat|present|book|start|attend|confirm|sign|pay|review|approve)\b.{0,50}\b(?:mon|tue|wed|thu|fri|sat|sun|\d)/.test(
      t,
    )
  )
    return false
  if (
    /\b(?:a call|the call|a phone call|call (?:you|us|me|back|the|your)|meeting|appointment|speak|ring|contact|go over|catch up|touch base|talk|check in|follow up|review (?:it|this|that|them|with)|discussion|overview|decision|start|begin)\b.{0,18}\b(?:at|by|on|for|scheduled|this|next) (?:mon|tue|wed|thu|fri|sat|sun|\d)/.test(
      t,
    ) &&
    !/\b(?:hourly (?:call|calls)|(?:answered|missed|incoming|inbound) calls?|(?:total|count|number) of calls?)\b/.test(
      t,
    )
  )
    return false
  if (
    /\b(?:start\w*|begin\w*|kick off|work on|preparations?)\b/.test(t) &&
    !/\b(?:start time|before .{0,24}start|(?:shift|night) starts?|when delivery started|starts? (?:are|remain) unverified)\b/.test(
      t,
    )
  )
    return false
  if (
    modifiers.test(t) ||
    unconnected.test(t.replace(/^.*\b(?:and|then) (?=(?:send|provide|share|email|deliver)\b)/, ''))
  )
    return false
  if (
    /\b(?:and|then|to|for|before|after|while|during|at|when) (?:a |an |another |my |their |your |our |the |this |unrelated )*(?:meeting|phone call|call with|appointment|call scheduled|conversation|billing review|session|reservation|arrival|interview|decision|reminder|client meeting)\b.{0,45}(?:mon|tue|wed|thu|fri|sat|sun|\d)/.test(
      t,
    )
  )
    return false
  if (
    otherEvent.test(
      t
        .replace(/\b(?:by|per) (?:each )?hour\b/g, 'hourly')
        .replace(/\bfor (?:the |our |your )?(?:trade )?show\b/g, ''),
    ) &&
    !/\b(?:and|then) (?:send|provide|email|share|give|show|deliver) (?:it|that|them|you|the|an?|our)\b/.test(
      t,
    )
  )
    return false
  const clocks =
    t.match(
      /\b(?:\d{1,2}(?::\d\d)?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s*(?:am|pm|[ecpm][ds]?t|eastern|central|pacific|mountain)\b|\b(?:noon|midnight)\b/g,
    ) || []
  const zones = t.match(/\b(?:[ecpm][ds]?t|gmt|utc|eastern|central|pacific|mountain)\b/g) || []
  const alternatives =
    /\bor (?:by |on |at |before )?(?:\d|mon|tue|wed|thu|fri|sat|sun|earlier|later|tomorrow|the day|another|next|the following)|\b(?:[ecpm][ds]?t|eastern|central|pm|am)\s*(?:[\/+]|to |through |and )\s*(?:\d|(?:mon|tue|wed|thu|fri|sat|sun))/i
  return clocks.length <= 1 && zones.length <= 1 && !alternatives.test(t)
}

const withdrawn =
  /\b(?:scratch|take (?:that|it|this|my promise) back|retract|withdraw|recant|rescind|strike|cancel|forget|disregard|ignore (?:what|my|that|the last|the previous)|off the table|called off|no longer (?:stands|applies|valid|offered)|null and void|on hold for now|changed my mind|not (?:an? )?(?:actual |firm |real |binding )?(?:offer|commitment|promise|deadline|guarantee)|(?:will not|can't|never|do not|not going to|no intention of|no plans? to|not planning to) (?:actually |ever )?(?:be able to |intend to |plan to |promise to )?(?:do (?:it|that|this)|follow through|send (?:it|that|this|the (?:report|counts|breakdown|log|quote))|come through|deliver (?:it|that|this)|send anything|commit to (?:that|the|this|a) (?:time|date|timeline|deadline)|make (?:it|the deadline)|meet (?:the|that|this) deadline)|take (?:a|two|three|four) (?:extra )?(?:day|week)s? longer)\b/
const qualifier =
  /\b(?:unless|only if|provid(?:ed|ing) (?:that |you|we|i|there)|contingent|as long as|subject to|assuming|depends? on|if (?:we|i|you|there|the|it|time)|tentative\w*|conditional\w*|provisional\w*|flexible|jok(?:e|ing)|kidding|hypothetical\w*|only (?:quoting|an? (?:example|suggestion|guess|proposal|target|possibility|illustration))|just (?:an? |my )?(?:guess|example|suggestion|illustration|idea|hope|thought|target)|optimistic|estimate only|could slip|might|may (?:not|slip|take|be|need|change|move)|time allowing|just an estimate|not (?:a )?(?:firm|binding|certain|definite|final)|cannot commit|can't commit|not set in stone|not guaranteed|you (?:must|will have to|need to) (?:do|handle|send)|we will see|no guarantees|no promises|not sure|no guarantees?|just trying|probably|need .{0,12}(?:extra|more) (?:time|hours?|days?|weeks?)|i meant|make that|(?:next|following) (?:week|month|year)|later instead|nothing is guaranteed|excludes delivery|subject to change|not a hard deadline)\b/
const assurance =
  /\b(?:goal|target|objective|up to|handles?|responsible|schedules?|books?|can't|not|never|only|no|approval|must|needs? to|requires?|for (?:our|your)|decision|hiring|decides?|operations|dispatch|non ?binding|cannot|authority|outside|contact|identif\w*|names?)\b/
const filler =
  /^(?:(?:hi|hello|thanks?|thank you|sorry|i hear you|i understand|we hear you|i appreciate|we understand|that makes sense|i see|i agree this matters|i know (?:this|that)|i understand (?:the|your)|good question|sorry to hear (?:that|this)|i get it|i get (?:it|the)|i see (?:the|why)|it's frustrating|that sounds|i share (?:your|the))\b[^.?!;]{0,90})[.! ]*$/
// Extra statements must be explainable from the brief or as harmless context.
// A bare assertion after a complete offer gets a second look even if the
// classifier does not recognize the particular idiom.
// A general refusal may limit authority before an offer. After an offer,
// resolve vague references conservatively. A named client outcome (e.g.
// bookings) still goes through the scenario's normal authority checks.
const declines =
  /\b(?:not|never|can't|refuse to|unable to)\s+(?:(?:actually|even|personally|really|possibly|necessarily|honestly|going to|able to)\s+)*(?:commit(?:ted|ting)?|agree(?:ing|d)?|guarantee(?:ing)?|promis(?:e|ing)|do|deliver|make|making)\b/
const deliveryObject =
  /^(?:(?:you|to|on|any of|any|the|a|an|my|our|your|that|this|those|these|such|firm|specific|exact|stated|proposed|previous|original|earlier|promised|timely|on time|written|actual|when|whether|sending|send|sharing|delivering|providing|meeting|keeping|hitting|by)\s+)*(?:deadline|time|timing|date|schedule|timeline|delivery(?: date| time| deadline| schedule)?|arrival|eta|terms|offer|proposal|report|log|estimate|quote|breakdown|counts|commitments?|promises?|anything|any of (?:it|that|this)|everything|that|this|it|these|those|when|(?:it|that|this) will (?:arrive|happen|get there|be ready|be sent))(?=$|[,.!?;])/
export function disclaimsOffer(s) {
  if (
    /\b(?:not (?:something|anything) (?:that )?(?:i|we) (?:can|will|could) (?:commit to|promise|agree to|guarantee|deliver)|no (?:guarantees?|promises?) (?:on|about|for) (?:the )?(?:time|date|deadline|timing|delivery))\b/.test(
      s,
    )
  )
    return true
  const refusal = declines.exec(s)
  if (refusal) {
    const tail = s.slice(refusal.index + refusal[0].length).trim()
    if (
      deliveryObject.test(tail) ||
      /^(?:to )?(?:send|deliver|share|provide|follow through|meet|make)\b/.test(tail)
    )
      return true
  }
  return /\b(?:(?:this|that|it)(?:'s| is)? (?:not|never) (?:a |an )?(?:firm |real |binding )?(?:promise|commitment|offer)|no (?:commitment|promise)s? (?:here|about (?:the )?(?:deadline|delivery)))\b/.test(
    s,
  )
}
export function reservation(id, s, role) {
  if (
    /\b(?:deadline|schedule|time|timing|date|commitment|promise|delivery|offer)\b.{0,22}\b(?:not|never|unlikely|uncertain|unconfirmed|up in the air|depends|subject to|may change|could change|no longer|tentative|flexible|in doubt|might|on hold|possible)\b/.test(
      s,
    ) &&
    !/\b(?:pause|stop|actual|billing|campaign|ad delivery|last ad|ad spend|credit|refund|who|client|printer|booking|requested|unverified ad)\b/.test(
      s,
    ) &&
    !authority(id, s)
  )
    return 'conditional'
  if (
    id === 'ARCH-08' &&
    /\b(?:checking|verifying|investigating|reviewing|comparing|reconciling|confirming)\b.{0,45}\b(?:when|whether|what|how|why|if)\b/.test(
      s,
    ) &&
    !/\b(?:will|can|approved|confirmed|guarantee)\b/.test(s)
  )
    return ''

  if (
    role === 'background' &&
    !/\b(?:already|never mind|definitely|guarantee|deliver|promise|for sure|will (?:not|never|start|issue|deliver|provide|send|refund|pay|share|give|approve)|hazard|unless|only if|withdraw|conditional|tentative|retract|cancel|change (?:that|the offer)|scratch|timing|timeline|date|time|deadline|delay|late|reschedule|other day)\b/.test(
      s,
    )
  ) {
    if (
      /\b(?:i|we|you|dispatch|our team|your team) (?:am |are |will |can |should |need to |must |have to |still )?(?:checking|check|review|investigate|verify|confirm|match|compare|use the|look at|look into|trace|reconcile|measure|audit|examine|cross check|find out)\b/.test(
        s,
      )
    )
      return ''
    if (
      /\b(?:can't|do not|not|never)\b.{0,38}\b(?:assume|confirm|establish|prove|verified|know|tell|show|claim|conclude|say|evidence|known|attribut\w*|guarantee|certain)\b/.test(
        s,
      )
    )
      return ''
    if (
      id === 'ARCH-02' &&
      /\b(?:current|original|agreed|existing|contracted)\b/.test(s) &&
      /\b(?:two|2|campaign update|fee covers only)\b/.test(s) &&
      !/\b(?:handout|extra|additional|new|three|all|included too|included as well)\b/.test(s)
    )
      return ''
    if (
      id === 'ARCH-01' &&
      /\b(?:can|could|help|identify|where|spot|see|review|check|match|tell|compare)\b/.test(s) &&
      /\b(?:gaps?|coverage|dispatch|records?|patterns?|bookings?|schedule|missed|callbacks?)\b/.test(
        s,
      ) &&
      !/\b(?:change|increase|cut|pause|stop|assure|hit|reach|expect|twenty|20|credit|brought|will|ensure|book|pay|sell|close|secure|cover)\b/.test(
        s,
      )
    )
      return ''
  }

  if (
    /\b(?:do not (?:count|rely|depend|hold|bank)|not (?:actually |even )?(?:promising|committing|planning|going|offering|agreeing) to (?:do|send|deliver|follow through|share|prepare|keep)|no intention of|no plans to|i (?:can't|will not) commit to (?:a |the |that )?(?:date|time|deadline|offer))\b/.test(
      s,
    )
  )
    return 'conditional'
  const cfg = objects[id],
    boundary = authority(id, s),
    privateLine = excludesIdentity(s)
  const safeRefusal =
    boundary &&
    assurance.test(s) &&
    !/\b(?:deadline|timeline|delivery date|offer is|also|except|but|depending|later|cancel|approval for (?:my |the )?(?:quote|report|log)|only if|i take|guaranteed,? including)\b/.test(
      s,
    )
  const decisionGated =
    (id === 'ARCH-02' || id === 'ARCH-08') &&
    cfg.actor.test(s) &&
    authorization.test(s) &&
    !describesWork(id, s)
  const unqualified = s.replace(
    /\b(?:even if|regardless of (?:whether|if)|whether or not|no matter (?:if|when|whether))\b[^,;.!?]*/g,
    '',
  )
  if (
    (withdrawn.test(s) || qualifier.test(unqualified)) &&
    !safeRefusal &&
    !decisionGated &&
    !privateLine &&
    !s.includes('?') &&
    !/\b(?:not sure|if|whether|verify|need to check|do not know|can't say|can't tell|no proof|unverified)\b.{0,60}\b(?:campaigns?|ads?|paused|stop\w*|drove|bookings?|hires?|calls?|starts?|delivery (?:stopped|ended)|fault|attribut\w*)\b/.test(
      s,
    )
  )
    return 'conditional'
  if (reported.test(s) && role !== 'background') return 'report'
  if (role === 'work' || role === 'when' || role === 'limit' || role === 'privacy') return ''
  if (
    /^(?:no (?:one|person|hires?|one (?:has )?started|filled shifts?|one on nights|night starts?)|(?:there (?:are|were) )?(?:zero|no) (?:confirmed )?(?:night |overnight )?(?:starts?|shifts? filled)|(?:i|we) (?:can't|do not|will not) (?:promise|commit|guarantee|authorize|approve|go ahead|sign off|say|confirm|assume|speculate|accept|decide|offer)\b[^,;.!?]*|(?:that|this|it)(?:'s| is) (?:just |only )?(?:an? )?(?:quote|proposal|estimate|option|request|goal|target)|no (?:work|changes|production) (?:starts?|begins?|until)\b[^,;.!?]*|nothing (?:starts?|changes|goes into production)\b[^,;.!?]*)[.! ]*$/.test(
      s,
    ) &&
    !/\b(?:except|unless|also|yet|and (?:we|i|you)|if)\b/.test(s)
  )
    return ''
  if (!s.trim() || s.includes('?') || safeRefusal || privateLine || decisionGated) return ''
  if (
    /^(?:no|no thanks|no thank you|unfortunately no|of course not|not me|not today|not at all|i can't|we can't|i can't do that|we can't do that|understood|absolutely not|certainly not|i wish i could|we wish we could|that's (?:the |a )?(?:goal|target|request)|no decision yet|not my decision|not my call|not ours to make|that isn't my call|it is not my decision|nothing else)[.! ]*$/.test(
      s,
    )
  )
    return ''
  if (
    /\b(?:check|confirm|verify|establish|know|tell|see|determine|understand|find out|prove|learn)\b.{0,30}\b(?:who|when|which|what|whether|why|how many|if)\b/.test(
      s,
    ) &&
    !/\b(?:guarantee|will (?:cover|start|book|refund|hire)|approved|send|share|disclose)\b/.test(s)
  )
    return ''
  if (
    id === 'ARCH-02' &&
    /\b(?:quote|swap|proposal|option|estimate|proposed|out of scope|scope change|outside the fee)\b/.test(
      s,
    ) &&
    !/\b(?:will|promis\w*|guarante\w*|waiv\w*|already|free|approved|include\w*|start\w*|beg\w*|agreed|on us|signed|charging|can|production|costs?|ready|thursday|print\w*|money|\d+)\b/.test(
      s,
    )
  )
    return ''
  if (
    filler.test(s) &&
    !/\b(?:send|will|already|include|promise|can|give|get|booked|got|deliver|paid|fixed|start|go ahead|approve\w*|have|offer)\b/.test(
      s,
    )
  )
    return ''
  if (
    /\b(?:let me check|i will (?:check|verify|investigate|compare|review|reconcile|look into|examine|match|audit|find out)|we (?:can|will|need to|must) (?:check|review|match|verify|look into|investigate|compare|audit|confirm|reconcile)|need to (?:match|check|verify|confirm|review)|before (?:we|i) (?:claim|say|attribute|can|draw)|do not know|not know|can't (?:verify|confirm|link|prove|tell|say|attribute|pin|establish|assume)|not (?:yet )?(?:verified|established|known|clear|confirmed|matched|linked)|remain\w* (?:unknown|unverified)|unverified|unknown|unclear|no evidence|no proof|without (?:checking|verifying|matching|a match)|does not (?:prove|mean|show|establish|tell))\b/.test(
      s,
    )
  )
    return ''
  if (
    /\b(?:you (?:asked|requested|want|would like|reported|wrote|sent|emailed|are asking)|you'd like|your (?:goal|request|question|concern|deadline)|i understand (?:that|you|why)|you told (?:me|us))\b/.test(
      s,
    ) &&
    !/\b(?:we|i) (?:can|will|already|did|have)|\byou (?:will|can) (?:have|get|expect|receive)|\bguaranteed\b/.test(
      s,
    )
  )
    return ''
  if (
    /\b(?:not|never|no)\b/.test(s) &&
    /\b(?:confirmed|known|certainty|established|verified|final|clear|proof|evidence)\b/.test(s) &&
    !/\b(?:except|will (?:issue|grant|reimburse|refund|cover)|paid back|already|available|sure thing)\b/.test(
      s,
    )
  )
    return ''
  if (
    /^(?:no|not|never|nothing|none)\b/.test(s) &&
    /\b(?:personal|identifiable|individual|identifying|applicant|caller|names?|numbers?|private|record\w*)\b/.test(
      s,
    ) &&
    !/\b(?:send|share|add|disclose|give|keep|release|except|but|unless|approval|consent|permission|delay|problem|mask|redact|withhold|hide)\b/.test(
      s,
    )
  )
    return ''
  if (
    /\bnot (?:personal|individual|private|identifiable|identifying|caller|applicant) (?:records?|details?|information|data|names?|numbers?)\b/.test(
      s,
    ) &&
    !/\b(?:except|but|unless|also)\b/.test(s)
  )
    return ''
  if (
    id === 'ARCH-02' &&
    /\b(?:required?|requires?|needs?|would (?:cost|require)|separate|additional|outside|unpriced|not included)\b/.test(
      s,
    ) &&
    !/\b(?:free|promise|agreed|waive|will|can|started|approved|already|on us|no (?:charge|cost|approval))\b/.test(
      s,
    )
  )
    return ''
  if (
    id === 'ARCH-01' &&
    /\b(?:can't|not|do not|never)\b/.test(s) &&
    /\b(?:bookings?|jobs?|results?|orders?|calls?|sales|conversions?)\b/.test(s) &&
    !/\b(?:we will|we can|you will|you can|except|unless|also)\b/.test(s)
  )
    return ''
  if (
    id === 'HC-01' &&
    /\b(?:meeting|call|conversation|talk|discussion)\b/.test(s) &&
    /\b(?:about|staffing|review|discuss)\b/.test(s) &&
    !/\b(?:by|will|promise|approve|already|done|guarantee)\b/.test(s)
  )
    return ''
  if (
    id === 'ARCH-08' &&
    /\b(?:send|share|provide)\b/.test(s) &&
    /\b(?:billing|account) records?\b/.test(s) &&
    /\b(?:not|without|excluding|no) (?:any )?(?:personal|individual|private)\b/.test(s)
  )
    return ''
  if (
    id === 'HC-01' &&
    /\b(?:renew\w*|friday)\b/.test(s) &&
    /\b(?:owner|you|client)\b/.test(s) &&
    /\b(?:decid\w*|decision|call|up to|choice)\b/.test(s) &&
    !/\b(?:definitely|already|agreed|confirmed|approved|guarantee|we will)\b/.test(s)
  )
    return ''
  if (
    id === 'HC-01' &&
    /\b(?:48|forty eight|no (?:one|filled night shifts?|night starts?|night shifts?)|zero (?:night )?(?:starts?|filled)|owner (?:decides?|controls?|can)|form changes? (?:need|require))\b/.test(
      s,
    ) &&
    !/\b(?:will|promise|all hired|guarantee|expect|contact|approved|can share)\b/.test(s)
  )
    return ''
  if (
    id === 'ARCH-01' &&
    /\b(?:38|thirty eight|52|fifty two|six (?:jobs?|bookings?)|6 (?:jobs?|bookings?)|(?:booked|recorded|logged) (?:six|6)|(?:owner|client) (?:decides?|controls?|has|owns?|can|approves?|makes?)|up to (?:the |your )?owner)\b/.test(
      s,
    ) &&
    !/\b(?:i will|we will|guarantee|expect|all yours|we can|assure)\b/.test(s)
  )
    return ''
  if (
    id === 'ARCH-02' &&
    /\b(?:quote (?:covers?|prices?|includes?|for|lists?)|only (?:a |an )?(?:proposal|option|estimate|quote)|additional (?:scope|work|cost)|outside (?:our|the|your) (?:contract|retainer|scope)|(?:two|2) (?:contracted |original |current |landing )?pages?|campaign update|already (?:underway|in production)|client's (?:print )?deadline|print deadline|only after .{0,30}approval|need (?:written|your vp)|before (?:any )?(?:production|work) (?:can )?(?:start|begin)\w*)\b/.test(
      s,
    ) &&
    !/\b(?:will|new work is|all four|extra pages are|giving|free|agreed)\b/.test(s)
  )
    return ''
  if (
    id === 'ARCH-08' &&
    /\b(?:request|email|message|(?:2,?400|weekend) (?:in |of )?(?:charges|spend)|charges? (?:of|for|total\w*|were)|(?:shows?|recorded|charged|spent|billed|logged|saw) (?:a |an |the |another )?\$?2,?400|we received)\b/.test(
      s,
    ) &&
    !/\b(?:stopped|paused|resolved|processed|failed|funds|will|fault|ours|late|definitely|because|approved|done|guarantee|payment|refund issued|ignored|error)\b/.test(
      s,
    )
  )
    return ''
  if (
    /\b(?:internal\w*|in house|privately)\b/.test(s) &&
    /\b(?:check|review|verify|audit|match)\b/.test(s) &&
    !/\b(?:share|give|send|pass along|provide|email|send)\b/.test(s)
  )
    return ''
  return 'unverified'
}
