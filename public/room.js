import { createTeam, createVault, casebook, topics, topicRule } from "./team-state.js";

const $ = id => document.getElementById(id);
const roles = ["Account director", "Reporting lead", "Client services lead"];
const topicFor = id => topics.find(topic => topic.id === id);

function node(tag, style, ...children) {
  const el = document.createElement(tag);
  if (style) el.className = style;
  el.append(...children);
  return el;
}

const label = text => node("p", "eyebrow", text);
const detail = text => node("p", "detail", text);
const card = (...items) => node("article", "paper panel", ...items);
const field = (name, control) => node("label", "field", name, control);
const fold = (name, ...children) => node("details", "fold", node("summary", "", name), ...children);

function select(options, current) {
  const control = node("select");
  for (const [value, title] of options) control.add(new Option(title, value));
  control.value = current;
  return control;
}

function localDate(offset) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map(n => String(n).padStart(2, "0")).join("-");
}

function focus(el) {
  el.tabIndex = -1;
  el.focus({ preventScroll: true });
  el.scrollIntoView({ block: "nearest" });
}

function policy(rule) {
  if (rule.suspended) return "Under review · Suspended. Only the standard practice requirements apply.";
  const effect = rule.requireCapacity
    ? "Required · Check capacity before offering extra work. Approval is still required."
    : "Advisory only · Does not affect your score.";
  return rule.underReview ? "Under review · Still in effect. " + effect : effect;
}

function ruleSummary(rule) {
  return node("div", "rule-summary", label(rule.title + " · Topic v" + rule.version),
    node("p", "policy-effect", policy(rule)), ...(rule.suspended ? [] : [node("p", "", rule.text)]));
}

export function setupRoom({ current, load, restore }) {
  const team = createTeam();
  const vault = createVault();
  const body = $("workspace-body");
  const alert = $("workspace-alert");
  const note = $("workspace-note");
  const back = $("return-desk");
  const edits = new Map();
  let actor = "facilitator";
  let focusId = topics[0].id;
  let origin;
  let scroll;

  function attempt(action) {
    alert.hidden = true;
    note.textContent = "";
    try {
      action();
    } catch (error) {
      alert.textContent = error.message;
      alert.hidden = false;
      alert.focus();
    }
  }

  function button(name, action, style = "compare-button") {
    const control = node("button", "button " + style, name);
    control.type = "button";
    control.addEventListener("click", () => attempt(action));
    return control;
  }

  function show(title, intro, ...content) {
    $("workspace-title").textContent = title;
    $("workspace-intro").textContent = intro;
    body.replaceChildren(...content);
  }

  function enter(trigger, render) {
    origin = trigger;
    scroll = window.scrollY;
    openWorkspace(render);
  }

  function openWorkspace(render) {
    $("practice").hidden = $("skip").hidden = $("compare").hidden = true;
    $("workspace").hidden = back.hidden = false;
    attempt(render);
    if (alert.hidden) {
      $("workspace-title").focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
  }

  function leave() {
    $("workspace").hidden = back.hidden = true;
    restore?.();
    $("practice").hidden = $("compare").hidden = false;
    $("skip").hidden = !current();
    body.replaceChildren();
    origin.focus({ preventScroll: true });
    window.scrollTo(0, scroll);
  }

  function start(data) {
    // Do not focus or reveal the previous practice while the new one loads.
    $("workspace").hidden = back.hidden = true;
    body.replaceChildren();
    const { level, seed, actions = [], pin } = data;
    load({ level, seed, actions, pin });
  }

  function returnToWorkspace() {
    // A replay may have started in the Vault after "Save to Private Vault".
    // Returning there must not create a second save.
    openWorkspace(origin.id === "save-run" ? privateVault : controls[origin.id]);
  }

  function cases() {
    const grid = node("div", "case-grid");
    for (const item of casebook) {
      const open = button("Open case", () => start(item));
      open.setAttribute("aria-label", "Open case · " + item.title);
      grid.append(card(label(item.level + " · Seed " + item.seed), node("h2", "", item.title),
        detail(item.summary), open));
    }
    show("Advanced cases", "Advanced sample · Opening a synthetic case starts a new practice.", grid);
  }

  function rules({ version, rules }) {
    const list = node("div", "rule-list");
    const general = rules.find(rule => rule.topic === "general");
    for (const rule of rules) if (rule !== general) list.append(ruleSummary(rule));
    if (!list.childElementCount) list.append(detail("Resolve a decision to publish the first topic rule."));
    return card(node("h2", "", "Agency Playbook · v" + version), list,
      node("div", "pinned", label("General updates · " + general.title), node("p", "", general.text)));
  }

  function playbook() {
    const live = team.view();
    const pin = current()?.pin;
    const content = [rules(live)];
    if (pin && pin.version !== live.version) content.unshift(rules(pin));
    show("Agency Playbook", pin
      ? "This practice uses v" + pin.version + ". A new practice will use v" + live.version + "."
      : "New practices use the latest published rules.", ...content);
  }

  function save() {
    const { level, seed, actions, pin } = current();
    const record = vault.save({ level, seed, actions, pin });
    privateVault();
    note.textContent = "Practice saved as " + record.id + " in this tab.";
    focus(note);
  }

  function privateVault() {
    const saved = vault.list();
    const list = node("div", "panel-stack");
    const run = current();
    if (run) {
      list.append(card(label("Current practice"), node("h2", "", run.run.title),
        detail("Seed " + run.seed + " · Turns " + run.actions.length + " · Playbook v" + run.pin.version),
        button("Save current practice", save, "primary")));
    }
    list.append(node("h2", "", "Saved practices · " + saved.length));
    if (!saved.length) list.append(detail(run ? "Save your current practice to replay it here." : "Load a brief to get started."));
    else list.append(detail("Replay replaces your current practice and restores the original playbook version."));
    for (const record of saved) {
      const row = node("div", "button-row");
      const context = record.title + ", seed " + record.seed + ", " + record.turns + " turns, " + record.id;
      const replay = button("Replay", () => start(vault.read(record.id)));
      replay.setAttribute("aria-label", "Replay " + context);
      const remove = button("Delete", () => {
        const cancel = button("Cancel", () => {
          row.replaceChildren(replay, remove);
          remove.focus();
        });
        cancel.setAttribute("aria-label", "Cancel deletion of " + context);
        const confirm = button("Confirm deletion · " + record.id, () => {
          vault.remove(record.id);
          privateVault();
          note.textContent = "Saved practice " + record.id + " deleted.";
          focus(note);
        }, "delete-save");
        confirm.setAttribute("aria-label", "Confirm deletion of " + context);
        row.replaceChildren(cancel, confirm);
        cancel.focus();
      }, "delete-save");
      row.addEventListener("keydown", event => {
        if (event.key === "Escape" && !row.contains(remove)) {
          event.preventDefault();
          row.firstElementChild.click();
        }
      });
      remove.setAttribute("aria-label", "Delete " + context);
      row.append(replay, remove);
      list.append(card(node("h3", "", record.title),
        detail(record.id + " · " + record.level + " · Seed " + record.seed + " · Turns " + record.turns), row));
    }
    show("Private Vault", "Private saves stay in this tab only and clear on reload.", list);
  }

  function decisionUpdate(result, message) {
    teamRoom(result.huddleId);
    note.textContent = topicFor(result.topic).title + " · " + result.id + " · " + message;
  }

  function routeForm(huddle, decision) {
    const owner = select(roles.map(role => [role, role]), decision?.role ?? topicFor(huddle.topic).role);
    const due = node("input");
    due.type = "date";
    due.required = true;
    due.min = localDate(0);
    due.max = localDate(30);
    due.value = decision && decision.due >= due.min ? decision.due : localDate(1);
    const prior = edits.get(huddle.id);
    if (prior?.role) {
      owner.value = prior.role;
      due.value = prior.due;
    }
    const reopen = decision?.status === "resolved";
    const pending = reopen && select([["keep", "Keep in effect"], ["suspend", "Suspend rule"]], prior?.pending ?? "keep");
    const keep = () => edits.set(huddle.id, {
      ...edits.get(huddle.id), role: owner.value, due: due.value, pending: reopen ? pending.value : undefined
    });
    owner.addEventListener("change", keep);
    due.addEventListener("input", keep);
    if (reopen) pending.addEventListener("change", keep);
    const name = !decision ? "Request decision" : reopen ? "Reopen decision" : "Update routing";
    const submit = button(name, () => {
      if (!due.reportValidity()) return;
      const role = owner.value;
      const suspend = reopen && pending.value === "suspend";
      const result = decision
        ? team.change(decision.id, decision.revision, actor, reopen ? "reopen" : "route", { role, due: due.value, suspend })
        : team.route(huddle.id, role, due.value);
      const choice = edits.get(huddle.id)?.choice;
      if (choice && !reopen) edits.set(huddle.id, { choice });
      else edits.delete(huddle.id);
      const status = reopen
        ? "Reopened for review. Topic v" + result.baseVersion + (suspend ? " suspended." : " remains in effect.")
        : decision ? "Routing updated. Open." : "Decision opened.";
      decisionUpdate(result, status + " " + role + " · Due " + result.due + ".");
    }, "primary");
    const form = node("div", "routing", field("Owner role", owner), field("Due date", due));
    if (reopen) form.append(field("During review · new practices", pending),
      detail("Suspension pauses the team rule only. Contract and safety limits still apply."));
    form.append(submit);
    return form;
  }

  function discussion(huddle) {
    return card(label(huddle.title + " · Discussing"), node("h3", "", huddle.question),
      node("p", "", node("strong", "", "Facilitator prompt · "), huddle.prompt),
      pinned(huddle), routeForm(huddle));
  }

  function pinned(huddle) {
    const heading = "Huddle pinned · Playbook v" + huddle.version;
    if (!huddle.topicVersion) return node("div", "pinned", label(heading), detail("No topic rule yet."));
    return node("div", "pinned", label(heading + " · Topic v" + huddle.topicVersion),
      detail(policy(huddle)), ...(huddle.suspended ? [] : [node("p", "", huddle.rule)]));
  }

  function entry(huddle, decision, latest) {
    const topic = topicFor(decision.topic);
    const resolved = decision.status === "resolved";
    const currentDecision = latest?.decisionId === decision.id;
    const conflict = decision.baseVersion !== (latest?.version ?? 0);
    const status = resolved ? "Resolved · v" + decision.baseVersion
      : currentDecision ? "Under review" : conflict ? "Open · Review needed" : "Open";
    const events = node("ol", "events");
    for (const event of decision.history) events.append(node("li", "", event));
    const heading = huddle.title + " · " + decision.id;
    const panel = card(node("div", "split", label(heading),
      node("span", "decision-badge", status)),
      node("h3", "", decision.question),
      node("p", "", decision.role + " · Due " + decision.due),
      pinned(huddle), fold("Events · " + decision.history.length, events));
    panel.setAttribute("aria-label", heading + " · " + status);
    if (latest) panel.append(ruleSummary(latest));
    if (resolved) {
      if (!currentDecision) panel.append(detail("Replaced by " + latest.decisionId + ". Retry uses the latest rule."));
      panel.append(button("Retry related task", () => start(topic), "primary"));
      if (actor === "owner" && currentDecision) panel.append(fold("Reopen decision", routeForm(huddle, decision)));
      return panel;
    }
    panel.append(fold("Change routing", routeForm(huddle, decision)));
    if (latest?.underReview && !currentDecision) {
      panel.append(detail("Finish the review in " + latest.decisionId + " before publishing another rule."));
      return panel;
    }
    if (conflict) {
      panel.append(detail(latest.decisionId + " changed this topic. Review the new rule before publishing."));
      if (actor === "owner") panel.append(button("Acknowledge topic v" + latest.version, () => {
        const result = team.change(decision.id, decision.revision, actor, "review", { version: latest.version });
        const draft = edits.get(huddle.id);
        if (draft) delete draft.choice;
        decisionUpdate(result, "Open. Reviewed topic v" + latest.version + ". Ready to publish.");
      }));
      else panel.append(detail("Switch to Owner to review the change."));
      return panel;
    }
    const proposal = node("div", "proposal", label("Proposed rule"), node("p", "", topic.rule));
    panel.append(proposal);
    if (actor !== "owner") {
      panel.append(detail("Switch to Owner to resolve and publish."));
      return panel;
    }
    const choice = select([["advice", "Advisory only"], ["capacity", "Require capacity check"]],
      edits.get(huddle.id)?.choice ?? (latest?.requireCapacity ? "capacity" : "advice"));
    const effect = detail("");
    const preview = () => { effect.textContent = policy({ requireCapacity: choice.value === "capacity" }); };
    if (topic.level !== "easy") {
      choice.addEventListener("change", () => {
        edits.set(huddle.id, { ...edits.get(huddle.id), choice: choice.value });
        preview();
      });
      proposal.append(field("Decision type", choice));
    }
    preview();
    proposal.append(effect);
    panel.append(button("Resolve and publish rule", () => {
      const requireCapacity = choice.value === "capacity";
      const result = team.change(decision.id, decision.revision, actor, "resolve", { requireCapacity });
      edits.delete(huddle.id);
      decisionUpdate(result, "Resolved. Published topic v" + result.baseVersion + ". " + policy({ requireCapacity }));
    }, "primary"));
    return panel;
  }

  function teamRoom(target) {
    const state = team.view();
    const role = select([["facilitator", "Facilitator"], ["owner", "Owner"]], actor);
    role.addEventListener("change", () => {
      actor = role.value;
      attempt(() => teamRoom());
      body.querySelector("select")?.focus();
    });
    const pick = select(topics.map(t => [t.id, t.title]), focusId);
    pick.addEventListener("change", () => { focusId = pick.value; });
    const tools = node("div", "panel-stack",
      card(field("Simulated role", role),
        detail("Facilitators can change routing. Only owners can publish or reopen decisions.")),
      card(node("h2", "", "Huddle"), field("Focus", pick),
        button("Start huddle", () => {
          const huddle = team.start(pick.value);
          teamRoom(huddle.id);
          note.textContent = huddle.title + " · Huddle started. Discussing.";
        }, "primary")),
      fold("Agency Playbook · v" + state.version, rules(state)));
    const tracker = node("div", "panel-stack");
    let active;
    for (const item of state.huddles.filter(h => h.status === "discussing")) {
      const panel = discussion(item);
      tracker.append(panel);
      if (item.id === target) active = panel;
    }
    tracker.append(node("h2", "", "Decision Tracker"));
    if (!state.decisions.length) tracker.append(detail("Request a decision in a huddle to track it here."));
    for (const decision of state.decisions) {
      const huddle = state.huddles.find(h => h.id === decision.huddleId);
      const panel = entry(huddle, decision, state.rules.find(rule => rule.topic === decision.topic));
      tracker.append(panel);
      if (huddle.id === target) active = panel;
    }
    show("Team room", "Local simulation only. Roles have no sign-in, and all decisions clear on reload.",
      node("div", "team-columns", tools, tracker));
    if (active) focus(active);
  }

  function showPin(pin) {
    const strip = $("run-pin");
    const match = topicRule(current(), pin);
    strip.hidden = !match;
    strip.replaceChildren();
    if (match) strip.append(detail("Pinned for this practice · Agency Playbook v" + pin.version), ruleSummary(match));
  }

  const controls = { "open-team": teamRoom, "open-cases": cases, "open-book": playbook,
    "open-vault": privateVault, "save-run": save };
  for (const [id, render] of Object.entries(controls)) {
    $(id).addEventListener("click", () => enter($(id), render));
  }
  back.addEventListener("click", leave);
  document.addEventListener("keydown", event => {
    if (!back.hidden && event.key === "Escape" && !event.defaultPrevented) leave();
  });
  $("desk-nav").hidden = false;
  return {
    pin: () => team.pin(),
    guidance: team.guidance,
    returnToWorkspace,
    showPin,
    setBusy(busy) {
      for (const id of Object.keys(controls)) $(id).disabled = busy;
    }
  };
}
