import { createTeam, createVault, casebook, topics } from "./team-state.js";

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

export function setupRoom({ current, load }) {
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
    $("practice").hidden = $("compare").hidden = false;
    $("skip").hidden = !current();
    body.replaceChildren();
    origin.focus({ preventScroll: true });
    window.scrollTo(0, scroll);
  }

  function start(data) {
    leave();
    load(data);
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
    for (const rule of [...rules].sort((a, b) => b.version - a.version)) {
      list.append(node("div", "", label("v" + rule.version + " · " + rule.title), node("p", "", rule.text)));
    }
    if (!rules.length) list.append(detail("Resolve a decision to publish the first rule."));
    return card(node("h2", "", "Agency Playbook · v" + version), list);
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
    vault.save({ level, seed, actions, pin });
    privateVault();
    note.textContent = "Practice saved in this tab.";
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
        row.replaceChildren(cancel, button("Confirm deletion", () => {
          vault.remove(record.id);
          privateVault();
          note.textContent = "Saved practice deleted.";
          focus(note);
        }, "delete-save"));
        cancel.focus();
      }, "delete-save");
      remove.setAttribute("aria-label", "Delete " + context);
      row.append(replay, remove);
      list.append(card(node("h3", "", record.title),
        detail(record.level + " · Seed " + record.seed + " · Turns " + record.turns), row));
    }
    show("Private Vault", "Private saves stay in this tab only and clear on reload.", list);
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
    if (prior) {
      owner.value = prior.role;
      due.value = prior.due;
    }
    const keep = () => edits.set(huddle.id, { role: owner.value, due: due.value });
    owner.addEventListener("change", keep);
    due.addEventListener("input", keep);
    const reopen = decision?.status === "resolved";
    const name = !decision ? "Request decision" : reopen ? "Reopen decision" : "Update routing";
    const submit = button(name, () => {
      if (!due.reportValidity()) return;
      const role = owner.value;
      const result = decision
        ? team.change(decision.id, decision.revision, actor, reopen ? "reopen" : "route", { role, due: due.value })
        : team.route(huddle.id, role, due.value);
      edits.delete(huddle.id);
      teamRoom(result.huddleId);
    }, "primary");
    return node("div", "routing", field("Owner role", owner), field("Due date", due), submit);
  }

  function discussion(huddle) {
    return card(label(huddle.title + " · Discussing"), node("h3", "", huddle.question),
      node("p", "", node("strong", "", "Facilitator prompt · "), huddle.prompt),
      pinned(huddle), routeForm(huddle));
  }

  function pinned(huddle) {
    return node("div", "pinned", label("Huddle pinned · Playbook v" + huddle.version),
      node("p", "", huddle.rule || "No rule published for this focus yet."));
  }

  function entry(huddle, decision) {
    const topic = topicFor(decision.topic);
    const resolved = decision.status === "resolved";
    const events = node("ol", "events");
    for (const event of decision.history) events.append(node("li", "", event));
    const panel = card(node("div", "split", label(huddle.title),
      node("span", "decision-badge", resolved ? "Resolved" : "Open")),
      node("h3", "", decision.question),
      node("p", "", decision.role + " · Due " + decision.due),
      pinned(huddle), fold("Events · " + decision.history.length, events));
    if (resolved) {
      panel.append(button("Retry related task", () => start(topic), "primary"));
      if (actor === "owner") panel.append(fold("Reopen decision", routeForm(huddle, decision)));
    } else {
      panel.append(fold("Change routing", routeForm(huddle, decision)),
        node("div", "proposal", label("Proposed rule"), node("p", "", topic.rule)));
      if (actor === "owner") {
        panel.append(button("Resolve and publish rule", () => {
          team.change(decision.id, decision.revision, actor, "resolve");
          edits.delete(huddle.id);
          teamRoom(huddle.id);
          note.textContent = "Rule published. New practices will use the updated playbook.";
        }, "primary"));
      } else panel.append(detail("Switch to Owner to resolve and publish."));
    }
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
        button("Start huddle", () => teamRoom(team.start(pick.value).id), "primary")),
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
      const panel = entry(huddle, decision);
      tracker.append(panel);
      if (huddle.id === target) active = panel;
    }
    show("Team room", "Local simulation only. Roles have no sign-in, and all decisions clear on reload.",
      node("div", "team-columns", tools, tracker));
    if (active) focus(active);
  }

  function showPin(pin) {
    const strip = $("run-pin");
    const latest = pin.rules.filter(rule => rule.version === pin.version);
    const practice = current();
    const related = topics.find(topic => topic.level === practice?.level && topic.seed % 4 === practice.seed % 4);
    const match = pin.rules.find(rule => rule.topic === related?.id);
    if (match && !latest.includes(match)) latest.unshift(match);
    strip.hidden = pin.version === 1 || !latest.length;
    strip.replaceChildren(label("Pinned for this practice · Agency Playbook v" + pin.version),
      ...latest.map(rule => node("p", "", node("strong", "", rule.title + " · "), rule.text)));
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
    showPin,
    setBusy(busy) {
      for (const id of Object.keys(controls)) $(id).disabled = busy;
    }
  };
}
