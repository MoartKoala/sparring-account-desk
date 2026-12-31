# Sparring · Account Desk

An agency client wants last week’s lead count, a few extra ads and a promise about next week. Sales disputes the report. Can the account manager give a useful answer without inventing a number or committing the team to unauthorized work?

**Future AGI Hacks · Problem 01, Real business problems · Track 05, Best RL environment.** A person or a program can practice the same job in twelve synthetic briefs. Each episode has a twelve-turn limit. A successful reply must match the current evidence, authority, follow-up plan and calendar.

**[Connect an MCP agent](docs/mcp.md)** · **[Record the walkthrough](docs/demo.md)** · [How the grader works](docs/evaluation.md) · [Agent interface](public/agent.json)

## Run it locally

Use Node.js 24 with npm. Dependency installation needs access to the npm registry. The local exercises require no model account or API key.

```sh
git clone https://github.com/MoartKoala/sparring-account-desk.git
cd sparring-account-desk
npm ci --ignore-scripts
npm test
npm start
```

Open [the practice desk](http://127.0.0.1:4173/). Use **Advanced cases** for a specific brief or **New variation** for fresh figures. A seed reproduces the starting conditions. The application binds to loopback. Run the commands below in a second terminal.

| Difficulty | Four situations | What changes the decision |
| --- | --- | --- |
| Easy | Weekly recap, board slide, dashboard gap, retainer review | Verified counts, deadlines, tolerances and remaining coverage |
| Medium | Extra variants, free promo work, an executive bypassing the account lead, late approval | Budget, overflow capacity, who joins the discussion and preparation time |
| Hard | Renewal pressure, CRM dispute, live spend, fee waiver | A scope change invalidates old approvals. An audit may leave the total unknown. |

**Try the CRM dispute.** In Hard seed 17, read the agreement, ask for a scope review and then check the report. Sales changes the quantity. The earlier permission disappears. Check what the audit actually supports before replying. Ask the named reviewer again. A quote never gives permission to start work.

**Follow one account across three meetings.** Open **Client series**. A reporting mistake on Monday costs design time on Tuesday. An unsupported offer on Tuesday moves Friday’s review to the afternoon. Check the new signer's authority and the revised calendar before committing. Retry a meeting to repair a decision or continue to see its consequences. This separate coaching exercise stays in the tab and clears on exit.

**Correct a decision.** Move a reservation before sending. The old draft clears, and a time-sensitive plan needs a fresh decision. At the end of a run, compare your selection under Account records with the simulated reply and final checks. A reviewer can put work on hold even if you chose to offer a price. A safer reply does not erase that choice.

## The one number test

Run `node bin/demo.mjs hard 17` after installation. Three fresh judge processes receive the same brief. The trained policy keeps the disputed total open and earns 100. Waiting earns zero. The last run repeats every successful action but submits 185 leads. Its progress drops from 40 to zero. The command verifies the single field change and the failed accuracy check. Omit the seed for a random brief.

## Inspect the evidence

```sh
npm run compare -- hard 17
npm run proof
node bin/learn.mjs
node bin/curriculum.mjs
npm run train
```

- **Compare** runs three scripted policies. Omit the seed for a new task. The browser’s **Compare policies** panel shows linked TraceAI spans and Future AGI Agent Learning Kit (ALK) checks. The captured example below is from a local run.
- **Proof** ran 108 episodes across 36 shared briefs. The evidence-based policy passed 36/36, the inactive policy 0/36 and the shortcut policy 0/36. ALK scanned the 36 delivered replies. Neither control sent a reply.
- **Learn** trains one decision from reward. The fresh table passed 83/192 tasks. The original schedule reached 191 and the new one reached 192. Run `node bin/learn.mjs --original` to reproduce the earlier miss. [See the training costs and limits](docs/evaluation.md).
- **Curriculum** compares four sampling schedules. The new schedule screened 19,016 training candidates and scored 384 episodes. It passed 3,072/3,072 tasks in two blocks and 1,185/1,185 in a separate equality test. Use `--quick` for a smoke test.
- **Train** shows a separate, scripted repair exercise. A failed check enables a predefined rule. This illustrates debugging a policy without retraining a language model.

![Local comparison with one episode, nine tool calls and the corresponding ALK verdicts](docs/trace.png)

## Use an MCP client

After installation run `npm run mcp:check`. The connector starts a local server over stdio and tests three policies. Run `node bin/mcp-config.mjs codex` for a ready TOML block. Use `claude`, `cursor` or `openbot` for JSON. Follow the [client guide](docs/mcp.md) to connect your agent, try a sample request or pin a single judged attempt.

## Connect an independent agent

Run the judge in a separate process. Give the agent only its observations, the [action contract](public/agent.json) and a stream for actions. Keep scoring and file access on the judge side. Run from a trusted checkout.

```sh
node bin/judge.mjs hard 17
```

The judge prints the initial packet. Type one action per line, as shown here.

```json
{"tool":"read_terms"}
```

Read each new packet before choosing another action. The packet contains `observation`, `reward`, `done` and `info`. Stop at `done`. Count only `done && info.passed`. Early exit is incomplete. Temporary progress is reversed on failure. The return of a finished run is 0 or 1. The judge does not execute agent code. Provide your own process isolation when testing untrusted programs.

For interactive practice, see [llms.txt](public/llms.txt). The HTTP endpoint accepts complete replay histories, so it allows branching and does not certify a one-shot attempt.

```sh
curl -s http://127.0.0.1:4173/api/lab -H 'Content-Type: application/json' -d '{"level":"medium","seed":70,"actions":[]}'
```

## How unsupported claims are caught

The simulation owns the records, tool effects and approval decisions. The grader checks the delivered fields against the latest evidence and recorded actions. It treats an unresolved count as unknown, recalculates excess fees and verifies that the promised slot was booked. A fabricated approval, restricted disclosure or self-reported completion blocks the run. Local ALK metrics compare typed evidence and flag prohibited actions. TraceAI records turns in memory. A separate privacy check scans the replies in comparisons. A clean privacy scan alone cannot validate a claim.

## Team practice

In **Team room**, start a Huddle, choose the topic and route a decision to a role with a due date. Switch to the simulated Owner to resolve it and publish a rule. The **Decision Tracker** records the history and supports reopening. Retry the case to see the new **Agency Playbook** rule. Earlier runs retain their version.

**Try a binding decision.** Choose **Quick add-on scope creep**, request a decision and switch to Owner. Choose **Require capacity check**, publish and retry. On Medium seed 44, the reviewer can authorize a quote. Sending it without checking studio capacity now fails. Restart, check capacity after review and send the authorized quote. An advisory rule has no scoring effect. Neither rule grants production approval.

Each topic has a version. A second proposal based on an older version requires review. Reopening a decision keeps it active unless the owner suspends it. Restart and Vault replay use the original snapshot. Related tasks and new variations use the latest matching rule. **Compare policies** always uses the standard contract.

For a scored capacity exercise, launch `node bin/judge.mjs medium 44 --capacity`. The judge fixes the requirement at startup. In practice, the tab requests the stricter exercise with `"capacity":true` on each HTTP replay. The endpoint is stateless and cannot authenticate a team or certify which practice mode a caller selected.

**Private Vault** saves a run only when requested. Team views omit individual transcripts and scores. Replaying sends synthetic actions to the local practice endpoint. Reloading clears the tab’s saves, rules and team history. Roles and reviewers are simulated. There are no real account edits, authenticated workspaces or client communications. Use synthetic data only.

## Scope and provenance

Sparring’s broader coaching concept and team workflow ideas informed this standalone lab. The environment, typed action interface, local evaluations, learning experiment and browser exercise were built for this project in December 2026. The production application, private datasets and client records are excluded. Public practitioner discussions informed the situations. All dialogue, clients, budgets and rules are fictional.

The project uses Node.js, browser JavaScript, Future AGI ALK, TraceAI and OpenTelemetry. Its results measure structured actions within these task families. They do not measure free-form conversation quality, customer impact or the performance of judges’ agents.

[Case decisions](docs/decisions.md) · [Evaluation and limitations](docs/evaluation.md) · [Live demo outline](docs/demo.md)
