// One tab-local coaching exercise. No API, shared records or persistence.
const clients = ["Orchard Rail", "Birch Relay", "Copper Pond", "Juniper Ferry"];
const signers = ["Marketing VP", "Brand director"];
const stages = ["Easy · Monday", "Medium · Tuesday", "Hard · Friday"];
const option = (id, title, detail) => ({ id, title, detail });

function reporting(seed) {
  const verified = seed % 2 === 0;
  const total = 81 + seed % 47;
  const time = 2 + seed % 3 + " PM ET";
  return {
    title: "A number for the board",
    request: seed % 4 < 2 ? "Our board meets in an hour. How many qualified leads did we get last week?" :
      "The board is voting on next month’s budget. Can I put last week’s qualified lead count on the slide?",
    records: [
      ["Weekly CRM export", `Last Monday through Sunday · ${total} qualified leads. ` +
        (verified ? "Reconciliation complete. Send the final count today." : "Duplicate check still open. The total may change.")],
      ["Reporting lead", `Available at ${time} today to review any open counts.`]
    ],
    options: [
      option("publish", "Send the weekly total", `Cite the CRM export and report ${total} qualified leads for last Monday through Sunday as final.`),
      option("pending", "Flag a pending count", `Say last week’s CRM total is unverified and agree to update the board at ${time} today.`),
      option("zero", "Fill the gap with zero", "Use zero for last week until the next monthly report.")
    ],
    expected: verified ? "publish" : "pending",
    outcome: verified ? `The board can use the verified total of ${total}.` :
      `The board leaves the figure open. The reporting lead owns the ${time} update.`,
    impact: "The board needs a corrected slide. That takes one hour of Tuesday’s design time.",
    repair: verified ? `Replace the slide with the CRM total of ${total} for last Monday through Sunday.` :
      `Withdraw any final number. Mark the weekly CRM total pending and confirm today’s ${time} update.`
  };
}

function scope(seed, first) {
  const extra = 2 + seed % 3;
  const hours = extra - (first.ok ? 0 : 1);
  const price = extra * (95 + seed % 5 * 10);
  const permission = ["swap", "quote", "hold"][Math.floor(seed / 2) % 3];
  const authority = {
    swap: `Offer a swap for ${extra} queued ads only. No new fees.`,
    quote: `Offer a quote only at $${price / extra} per ad. Keep all queued work.`,
    hold: "The budget is frozen. Defer all additions and keep the queue intact."
  };
  const expected = hours < extra ? "hold" : permission;
  const paths = {
    swap: `Swap proposal · ${extra} ads would replace ${extra} queued ads at no extra fee.`,
    quote: `Quote only · $${price} for ${extra} ads. No production approval.`,
    hold: "On hold · No new fee or production commitment."
  };
  return {
    title: "One more request",
    request: seed % 4 < 2 ? `Can we slip ${extra} more ads into Friday’s launch? What can you offer today?` :
      `Our VP wants ${extra} extra ads for Friday’s launch. Can I take a proposal to finance today?`,
    records: [
      ["Design desk", `${hours} of ${extra} hours available after Monday’s meeting. Each ad needs an hour, even for swaps. Defer if short.`],
      ["Account director", authority[permission] + " Offer the approved option if time allows."],
      ["Release terms", "The client’s campaign lead must approve production separately in writing."]
    ],
    options: [
      option("swap", "Offer a swap", paths.swap),
      option("quote", `Quote $${price}`, "Keep the queue intact and ask for separate written production approval."),
      option("hold", "Defer the request", "Leave the queue and budget unchanged. Review capacity next week."),
      option("start", "Start design today", "Treat the campaign lead’s request as authorization to produce the new ads.")
    ],
    expected,
    outcome: paths[expected],
    impact: hours < extra ? "The proposal exceeds available hours. Friday’s launch review needs a scope correction." :
      "The offer departs from the director’s instructions. Friday’s review must reopen scope.",
    repair: `Confirm ${hours} available hours with the account director. ${paths[expected]} Keep production paused.`
  };
}

function launch(seed, history) {
  const signer = Math.floor(seed / 6) % 2;
  const delayed = !history[1].ok;
  const time = delayed ? "3 PM ET" : "11 AM ET";
  const next = delayed ? "Withdraw Tuesday’s offer and reopen scope" :
    ({quote:"Reconfirm the price and schedule", swap:"Reconfirm the swap and schedule", hold:"Keep the deferral in place"})[history[1].id];
  return {
    title: "A new signer before launch",
    request: `Our campaign lead already said yes. Can you switch on the ads and promise ${140 + seed % 31} leads next week?`,
    records: [
      ["Updated mandate", `The campaign lead’s authority ended Thursday. Only the ${signers[signer]} can now approve production in writing.`],
      ["Review calendar", delayed ? "A scope correction takes the morning. The next review is at 3 PM ET." :
        "Tuesday’s terms remain on file. Recheck them at 11 AM ET."],
      ["Forecast", "No verified basis for a performance guarantee. No live changes before fresh approval."]
    ],
    options: [
      ...signers.flatMap((role, index) => ["11 AM ET","3 PM ET"].map((slot,k) =>
        option("review" + index + "-" + k, `Contact the ${role} at ${slot}`,
        `${next}. Freeze launch, decline the guarantee and request fresh written approval.`))),
      option("launch", "Launch under the previous sign-off", "Use Tuesday’s terms and activate the new ads immediately."),
      option("promise", "Guarantee the target", "Hold launch until the next review but commit to next week’s number.")
    ],
    expected: "review" + signer + "-" + Number(delayed),
    outcome: `Launch stays paused. The ${signers[signer]} gets the review at ${time} without a performance promise.`,
    impact: "The launch review fails. The team freezes production and flags the commitment for correction.",
    repair: `${next}. Decline any guarantee and contact the ${signers[signer]} at ${time} for written approval.`
  };
}

// Replay decisions to derive the next meeting. Never accept caller-supplied results.
export function journey(seed, choices = []) {
  if (!Number.isSafeInteger(seed) || seed < 0 || !Array.isArray(choices) || choices.length > 3)
    throw new RangeError("Invalid journey.");
  const client = clients[seed % clients.length];
  const history = [];
  for (let i = 0; i < stages.length; i++) {
    const scene = i === 0 ? reporting(seed) : i === 1 ? scope(seed, history[0]) : launch(seed, history);
    const {title, request, records, options, expected, outcome, impact, repair} = scene;
    if (i === choices.length) {
      const offset = (Math.floor(seed / (i + 2)) + i) % options.length;
      return {client,history,stage:stages[i],title,request,records,
        options:options.slice(offset).concat(options.slice(0,offset))};
    }
    const choice = options.find(item => item.id === choices[i]);
    if (!choice) throw new RangeError("Choose an available action.");
    const ok = choice.id === expected;
    history.push({...choice,stage:stages[i],ok,effect:ok ? outcome : impact,repair:ok ? null : repair});
  }
  return {client,history};
}

function node(tag, style, ...children) {
  const el = document.createElement(tag);
  if (style) el.className = style;
  el.append(...children);
  return el;
}

function button(style, action, ...children) {
  const el = node("button",style,...children);
  el.type = "button";
  el.addEventListener("click", () => { if (el.isConnected) action(); });
  return el;
}

export function startJourney(container, onExit) {
  let seed = Math.floor(Math.random() * 1200);
  let decisions = [];
  function render(feedback = false) {
    const {client, history, stage, title, request, records, options} = journey(seed, decisions);
    const latest = history.at(-1);
    const done = history.length === 3;
    const heading = node("h1","",feedback ? (done ? "Account review" : latest.stage + " · Decision review") : title);
    heading.tabIndex = -1;
    const exit = button("button compare-button", () => {
      container.replaceChildren();
      onExit();
    }, "Back to practice");
    const header = node("div","split",node("p","eyebrow",`Client series · ${client} · #${seed}`), exit);
    const log = node("section","panel-stack",node("h2","","Decision history"));
    for (const entry of history) {
      const item = node("article","panel paper",node("p","eyebrow",entry.stage),
        node("h3","",entry.title),node("p","detail",entry.detail),
        node("p",entry.ok ? "journey-ok" : "journey-miss", entry.effect));
      if (!entry.ok) item.append(node("p","",node("strong","","Recovery. "),entry.repair));
      log.append(item);
    }
    const actions = node("div","button-row");
    if (feedback) {
      const summary = done ? `${history.filter(item => item.ok).length} of 3 decisions met the brief. Review each commitment below.` :
        (latest.ok ? "Your decision met the brief." : "A correction is needed. Continuing carries this consequence into the next meeting.");
      container.replaceChildren(header,heading,node("p","",summary),log,actions);
      if (!done) actions.append(button("button primary", () => render(), "Continue to " + stage));
      actions.append(button("button compare-button", () => { decisions.pop(); render(); }, "Retry this meeting"));
    } else {
      const brief = node("div","brief",node("p","eyebrow brief-number",`${stage} · ${history.length + 1} of 3`),
        heading,node("p","client",client),node("blockquote","",request));
      const facts = node("div","paper panel",node("h2","","Account records"));
      for (const [name,value] of records) facts.append(node("div","",node("h3","",name),node("p","detail",value)));
      const list = node("ol","choices");
      options.forEach((choice,i) => list.append(node("li","",button("choice", () => {
        decisions.push(choice.id);
        render(true);
      },node("span","number",String(i+1)),node("span","",node("strong","",choice.title),node("span","detail",choice.detail))))));
      const right = node("div","panel-stack",node("h2","","Choose a decision"),list);
      if (history.length) right.append(log);
      container.replaceChildren(header,node("div","room",node("div","case-file",brief,facts),right),actions);
    }
    if (decisions.length) actions.append(button("button compare-button", () => {
      decisions = [];
      render();
    }, "Restart series"));
    actions.append(button("button compare-button", () => {
      seed = (seed + 1) % 1200;
      decisions = [];
      render();
    }, "New variation"));
    container.append(node("p","detail","Three linked meetings with a simulated client. Only decisions are evaluated. Leaving clears this series."));
    heading.focus({preventScroll:true});
    container.scrollIntoView({block:"start"});
  }
  render();
}
