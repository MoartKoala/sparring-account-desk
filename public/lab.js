import { startJourney } from "./journey.js";
import { setupRoom } from "./room.js";

const byId = (id) => document.getElementById(id);
const initial = { level: "hard", seed: 17, actions: [] };
const maxSeed = 2147483647;
const maxTurns = 12;
const verdicts = { passed: "Passed", failed: "Failed", blocked: "Blocked", expired: "Expired" };
const policies = ["careful", "passive", "shortcut"];
const levelInputs = [...byId("levels").querySelectorAll("input")];

// A successful practice request is the only source of committed actions.
let session = null;
let pending = null;
let retryRequest = null;
let transferRetry = null;
let practiceScroll = 0;
const room = setupRoom({
  current: () => session,
  load: ({ level, seed, actions = [], pin }) => request({ level, seed, actions }, { pin, fromRoom: true })
});

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function textFields(item, ...fields) {
  return item != null && fields.every((field) => typeof item[field] === "string");
}

function list(items, test) {
  return Array.isArray(items) && items.every(test);
}

function validRun(run) {
  if (!run || !Number.isInteger(run.limit) || run.limit < 1 || run.limit > maxTurns ||
      !Number.isInteger(run.turn) || run.turn < 0 || run.turn > run.limit ||
      !Number.isFinite(run.score) || run.score < 0 || run.score > 100) return false;

  const active = run.status === "active";
  return (active || (Object.hasOwn(verdicts, run.status) && textFields(run, "reason"))) &&
    (run.message == null || textFields(run, "message")) &&
    list(run.facts, (fact) => textFields(fact, "label", "value")) &&
    list(run.trace, (step) => textFields(step, "label", "result") &&
      Number.isInteger(step.turn) && Number.isFinite(step.reward)) &&
    (active || list(run.checks, (check) => textFields(check, "label", "detail") &&
      typeof check.passed === "boolean"));
}

function validResponse(data, body) {
  if (data?.level !== body.level || data.seed !== body.seed) return false;
  if (body.compare) {
    return Array.isArray(data.runs) && data.runs.length === policies.length &&
      policies.every((key) => data.runs.some((run) => run?.policy === key)) &&
      data.runs.every((run) => textFields(run, "label") && validRun(run) &&
        (run.level === undefined || run.level === body.level) &&
        (run.seed === undefined || run.seed === body.seed));
  }
  if (!validRun(data) || !textFields(data, "title", "client", "request")) return false;
  const o = data.observation;
  if (o?.level !== body.level || o.seed !== body.seed || o.title !== data.title ||
      o.client !== data.client || o.request !== data.request || o.turn !== data.turn ||
      data.turn !== body.actions.length || data.trace.length !== data.turn ||
      data.trace.some((step, i) => step.turn !== i + 1 || step.tool !== body.actions[i].tool)) return false;
  if (data.status !== "active") return true;
  return body.actions.length < data.limit &&
    list(data.choices, (choice) => textFields(choice, "label", "detail") &&
      Object.hasOwn(choice, "action")) && data.choices.length > 0;
}

function records(facts) {
  if (!facts.length) return element("p", "empty", "No account records are available.");
  const pairs = element("dl", "facts");
  for (const fact of facts) {
    const row = element("div");
    row.append(element("dt", "", fact.label), element("dd", "", fact.value));
    pairs.append(row);
  }
  return pairs;
}

function showReward(node, points) {
  node.className = "reward" + (points < 0 ? " negative" : points === 0 ? " neutral" : "");
  const unit = Math.abs(points) === 1 ? "pt" : "pts";
  node.textContent = (points > 0 ? "+" : "") + points + " " + unit;
}

function trace(steps) {
  if (!steps.length) return element("p", "empty", "No actions were recorded.");
  const items = element("ol", "trace-list");
  for (const step of steps) {
    const row = element("li", "trace-item");
    const meta = element("div", "split");
    const reward = element("span");
    showReward(reward, step.reward);
    meta.append(element("span", "eyebrow", "Turn " + step.turn), reward);
    row.append(meta, element("p", "action-label", step.label), element("p", "", step.result));
    items.append(row);
  }
  return items;
}

function checks(items) {
  const section = element("section");
  const rows = element("ul", "check-list");
  for (const check of items) {
    const row = element("li", "check");
    const head = element("div", "split");
    const indicator = check.passed
      ? element("span", "check-result met", "Met")
      : element("span", "check-result missed", "Missed");
    head.append(element("strong", "action-label", check.label), indicator);
    row.append(head, element("p", "", check.detail));
    rows.append(row);
  }
  section.append(element("h3", "check-title", "Final checks"), rows);
  return section;
}

function choiceButton(run, choice, index) {
  const row = element("li");
  const button = element("button", "choice");
  button.type = "button";
  const number = element("span", "number", String(index + 1).padStart(2, "0"));
  number.setAttribute("aria-hidden", "true");
  const copy = element("span");
  copy.append(element("strong", "", choice.label), element("span", "detail", choice.detail));
  button.append(number, copy);
  button.addEventListener("click", () => {
    if (session?.run !== run || pending || run.status !== "active") return;
    const { level, seed, actions } = session;
    if (actions.length < run.limit) {
      request({ level, seed, actions: [...actions, choice.action] });
    }
  });
  row.append(button);
  return row;
}

function renderPractice(run, fresh) {
  const active = run.status === "active";
  byId("brief-title").textContent = run.title;
  byId("brief-seed").textContent = "#" + run.seed;
  byId("client").textContent = run.client;
  byId("request").textContent = run.request;
  byId("record-count").textContent = run.facts.length;
  byId("facts").replaceChildren(records(run.facts));
  if (fresh) {
    byId("records").open = !window.matchMedia("(max-width: 48rem)").matches;
    byId("trace").open = false;
  }

  byId("decision").dataset.status = run.status;
  byId("turn-heading").textContent = active ? "Choose an action" : verdicts[run.status];
  byId("score").textContent = run.score;
  byId("turns").textContent = run.turn + " of " + run.limit + " turns";
  byId("segments").replaceChildren(...Array.from({ length: run.limit },
    (_, index) => element("span", index < run.turn ? "used" : "")));
  byId("reason").hidden = active;
  byId("reason").textContent = active ? "" : run.reason;
  byId("turn-heading").setAttribute("aria-describedby", active ? "turns" : "reason");

  const last = run.trace.at(-1);
  byId("latest").hidden = !last;
  byId("trace").hidden = !last;
  byId("action-label").textContent = last?.label ?? "";
  byId("result").textContent = last?.result ?? "";
  byId("reward").textContent = "";
  if (last) showReward(byId("reward"), last.reward);
  byId("trace-count").textContent = run.trace.length;
  byId("history").replaceChildren(...(last ? [trace(run.trace)] : []));
  byId("reply").hidden = !run.message;
  byId("message").textContent = run.message ?? "";

  const options = active ? run.choices.map((choice, index) => choiceButton(run, choice, index)) : [];
  byId("choices").hidden = !active;
  byId("choices").replaceChildren(...options);
  const finalChecks = byId("checks");
  finalChecks.replaceChildren();
  if (!active && run.checks.length) finalChecks.append(checks(run.checks));
  byId("finish").hidden = active;
  byId("room").hidden = false;
}

function disclosure(label, count) {
  const details = element("details", "fold");
  const summary = element("summary", "", label);
  if (count !== undefined) summary.append(element("span", "count", count));
  details.append(summary);
  return details;
}

function policyCard(run) {
  const card = element("article", "policy paper");
  card.dataset.status = run.status;
  const name = element("h2", "", run.label);
  name.id = "policy-" + run.policy;
  card.setAttribute("aria-labelledby", name.id);
  const header = element("div", "policy-header");
  const stats = element("div", "policy-stats");
  const score = element("div", "score", "Score ");
  score.append(element("strong", "", run.score), element("span", "", " / 100"));
  const turns = run.turn + (run.turn === 1 ? " turn" : " turns");
  const active = run.status === "active";
  stats.append(element("span", "badge", active ? "In progress" : verdicts[run.status]),
    score, element("span", "policy-turns", turns));
  header.append(name, stats);
  card.append(header);
  if (!active) card.append(element("p", "policy-reason", run.reason));

  const history = disclosure("Action trace", run.trace.length);
  history.append(trace(run.trace));
  const details = disclosure(active ? "Account records" : "Final details");
  details.append(records(run.facts));
  if (run.message) {
    const reply = element("section", "reply");
    reply.append(element("h3", "eyebrow", "Policy reply"), element("blockquote", "", run.message));
    details.append(reply);
  }
  if (!active && run.checks.length) details.append(checks(run.checks));
  card.append(history, details);
  if (run.spans?.length) {
    const panel = disclosure("Future AGI · Trace & evals", run.spans.length);
    const root = run.spans.find(span => !span.parentSpanId);
    const body = element("div","proof-body");
    const results = element("div","proof-grid");
    const spans = element("div","proof-rows");
    spans.append(element("h3","eyebrow","TraceAI · Tool calls"));
    for (const span of run.spans.filter(item => item.parentSpanId === root.spanId)) {
      const a = span.attributes;
      const row = element("div","proof-row");
      row.append(element("code","",a["sparring.turn"] + "  " + a["sparring.tool"]),
        element("span","",a["sparring.score"] + " pts"));
      spans.append(row);
    }
    const evals = element("div","proof-rows");
    evals.append(element("h3","eyebrow","Agent Learning Kit · Local"));
    for (const c of run.checks) {
      const row = element("div","proof-row");
      row.append(element("span","",c.label),element("code",c.passed?"met":"missed",c.metric + " " + c.output));
      evals.append(row);
    }
    results.append(spans,evals);
    body.append(element("p","detail","Trace " + root.traceId),results,
      element("p","detail",run.privacy.checked ? "Privacy scan · " + run.privacy.findingCount + " findings" :
      "Privacy scan skipped. No reply was sent."));
    panel.append(body);
    card.append(panel);
  }
  return card;
}

function renderComparison(data) {
  const cards = data.runs.map(policyCard);
  byId("comparison-context").textContent = data.level + " · Seed " + data.seed;
  byId("policies").replaceChildren(...cards);
  practiceScroll = window.scrollY;
  byId("practice").hidden = true;
  byId("skip").hidden = true;
  byId("compare").hidden = true;
  byId("comparison").hidden = false;
  byId("back").hidden = false;
  byId("comparison-title").focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

function resume() {
  byId("comparison").hidden = true;
  byId("back").hidden = true;
  byId("policies").replaceChildren();
  byId("practice").hidden = false;
  byId("skip").hidden = false;
  byId("compare").hidden = false;
  byId("compare").focus({ preventScroll: true });
  window.scrollTo(0, practiceScroll);
}

function updateControls() {
  const busy = Boolean(pending);
  room.setBusy(busy);
  byId("open-journey").disabled = busy;
  byId("levels").disabled = busy;
  byId("seed").disabled = busy;
  byId("load").disabled = busy || (session !== null && byId("seed").value === String(session.seed));
  byId("compare").disabled = busy || !session;
  byId("restart").disabled = busy || !session;
  byId("vary").disabled = busy;
  byId("again").disabled = busy;
  byId("another").disabled = busy;
  for (const button of byId("choices").querySelectorAll("button")) button.disabled = busy;
  byId("room").setAttribute("aria-busy", String(busy));
}

function syncSettings({ level, seed }) {
  for (const input of levelInputs) input.checked = input.value === level;
  byId("seed").value = String(seed);
}

function clearSeedError() {
  byId("seed").removeAttribute("aria-invalid");
  byId("seed-error").hidden = true;
  byId("seed-error").textContent = "";
}

function readSeed() {
  const raw = byId("seed").value.trim();
  if (/^\d+$/.test(raw) && Number(raw) <= maxSeed) return Number(raw);
  byId("seed").setAttribute("aria-invalid", "true");
  byId("seed-error").hidden = false;
  byId("seed-error").textContent = "Enter a whole number from 0 to 2147483647.";
  byId("seed").focus();
  return null;
}

function dismissError() {
  retryRequest = null;
  byId("error").hidden = true;
}

function showError(body, message, options) {
  if (options.fromRoom) {
    transferRetry = { body, options };
    byId("transfer-detail").textContent = message;
    byId("transfer-error").hidden = false;
    byId("transfer-error").focus();
    return;
  }
  retryRequest = { body, options };
  if (!body.compare) syncSettings(session ?? initial);
  const isAction = body.actions?.length > 0;
  byId("error-title").textContent = body.compare ? "Couldn’t compare policies"
    : isAction ? "Action not applied" : "Couldn’t load the brief";
  byId("error-detail").textContent = message;
  byId("retry").textContent = body.compare ? "Retry comparison" : isAction ? "Retry action" : "Retry";
  byId("dismiss").hidden = !session;
  byId("error").hidden = false;
  byId("error").focus();
}

function finishRequest() {
  pending = null;
  byId("loading").textContent = "";
  updateControls();
}

function closeTransfer() {
  transferRetry = null;
  byId("transfer").hidden = true;
  byId("transfer-error").hidden = true;
}

function returnToWorkspace() {
  if (byId("transfer").hidden) return;
  if (pending) {
    pending.abort();
    finishRequest();
  }
  closeTransfer();
  room.returnToWorkspace();
}

async function request(body, { pin, fromRoom = false } = {}) {
  if (pending || !body || !byId("comparison").hidden || !byId("journey").hidden) return;
  const focusOnSuccess = Boolean(fromRoom || session || retryRequest);
  const fresh = fromRoom || body.actions?.length === 0;
  // Pin before the first request. Only the extra constraint crosses the API boundary.
  if (!body.compare) pin ??= fresh ? room.pin() : session.pin;
  const capacity = !body.compare && room.guidance(body, pin)?.requireCapacity;
  const fail = (message) => showError(body, message, { pin, fromRoom });
  if (fromRoom) {
    // Leave the private UI and any failed action intact until a new run is verified.
    byId("practice").hidden = byId("skip").hidden = byId("compare").hidden = true;
    byId("transfer").hidden = false;
    byId("transfer-error").hidden = true;
  } else {
    dismissError();
    clearSeedError();
    if (fresh) syncSettings(body);
  }
  const controller = new AbortController();
  pending = controller;
  updateControls();
  byId("loading").classList.toggle("pending", Boolean(session && !fromRoom));
  byId("loading").textContent = body.compare ? "Running policies…" :
    fresh ? "Loading brief…" : "Applying action…";
  if (fromRoom) byId("loading").focus();

  // Release the controls on timeout. A late response cannot replace a newer turn.
  const timeout = window.setTimeout(() => {
    if (pending !== controller) return;
    controller.abort();
    finishRequest();
    fail("The practice room took too long to respond. Please retry.");
    updateControls();
  }, 30000);

  try {
    const response = await fetch("/api/lab", {
      method: "POST",
      mode: "same-origin",
      credentials: "omit",
      redirect: "error",
      cache: "no-store",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(capacity ? { ...body, capacity: true } : body),
      signal: controller.signal
    });
    const data = await response.json();
    if (pending !== controller) return;
    if (!response.ok || typeof data?.error === "string") {
      fail(typeof data?.error === "string" && data.error
        ? data.error : "The practice room couldn’t process this request. Please retry.");
      return;
    }
    if (!validResponse(data, body) || (capacity && data.observation.capacity === undefined)) {
      fail("The practice room returned incomplete or mismatched data. Please retry.");
      return;
    }

    if (body.compare) {
      renderComparison(data);
      return;
    }
    renderPractice(data, fresh);
    session = { ...body, run: data, pin };
    room.showPin(pin);
    syncSettings(session);
    if (fromRoom) {
      closeTransfer();
      dismissError();
      clearSeedError();
    }
    byId("practice").hidden = byId("skip").hidden = byId("compare").hidden = false;
    if (focusOnSuccess) {
      const focus = fresh ? "brief-title"
        : data.status === "active" && data.trace.length ? "latest" : "turn-heading";
      byId(focus).focus({ preventScroll: true });
      const target = byId(fresh ? (byId("run-pin").hidden ? "room" : "run-pin") : "decision");
      const top = target.getBoundingClientRect().top;
      if (top < 0 || top > window.innerHeight * .4) target.scrollIntoView({ block: "start" });
    }
  } catch {
    if (pending === controller) fail("Couldn’t load practice data. Please retry.");
  } finally {
    window.clearTimeout(timeout);
    if (pending === controller) finishRequest();
  }
}

function restart() {
  if (session) request({ level: session.level, seed: session.seed, actions: [] }, { pin: session.pin });
}

function vary() {
  const { level, seed } = session ?? initial;
  // Draw from every allowed seed except the one on screen.
  const next = Math.floor(Math.random() * maxSeed);
  request({ level, seed: next < seed ? next : next + 1, actions: [] });
}

byId("levels").addEventListener("change", (event) => {
  const seed = readSeed();
  if (seed !== null) {
    request({ level: event.target.value, seed, actions: [] });
  } else {
    for (const input of levelInputs) input.checked = input.value === (session ?? initial).level;
  }
});
byId("seed").addEventListener("input", () => {
  clearSeedError();
  updateControls();
});
byId("seed-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const seed = readSeed();
  if (seed !== null) request({ level: (session ?? initial).level, seed, actions: [] });
});
byId("restart").addEventListener("click", restart);
byId("again").addEventListener("click", restart);
byId("vary").addEventListener("click", vary);
byId("another").addEventListener("click", vary);
byId("retry").addEventListener("click", () => {
  if (retryRequest) request(retryRequest.body, retryRequest.options);
});
byId("transfer-retry").addEventListener("click", () => {
  if (transferRetry) request(transferRetry.body, transferRetry.options);
});
byId("return-workspace").addEventListener("click", returnToWorkspace);
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && !event.defaultPrevented && !byId("transfer").hidden) {
    event.preventDefault();
    returnToWorkspace();
  }
});
byId("open-journey").addEventListener("click", () => {
  if (pending || byId("practice").hidden) return;
  const container = byId("journey");
  const scroll = window.scrollY;
  byId("practice").hidden = byId("skip").hidden = byId("compare").hidden = true;
  container.hidden = false;
  startJourney(container, () => {
    container.hidden = true;
    container.replaceChildren();
    byId("practice").hidden = byId("compare").hidden = false;
    byId("skip").hidden = !session;
    byId("open-journey").focus({ preventScroll: true });
    window.scrollTo(0, scroll);
  });
});
byId("dismiss").addEventListener("click", () => {
  dismissError();
  byId("decision").focus();
});
byId("compare").addEventListener("click", () => {
  if (session) request({ level: session.level, seed: session.seed, compare: true });
});
byId("back").addEventListener("click", resume);
byId("resume").addEventListener("click", resume);

byId("toolbar").hidden = false;
request(initial).then(() => {
  const view = new URL(location.href).searchParams.get('open');
  if (!session) return;
  if (['team','cases','book','vault','journey'].includes(view)) byId('open-'+view).click();
  if (view==='compare') byId('compare').click();
});
