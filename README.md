# Sparring · Account Desk

A coffee shop just opened. Maya has $500 and too many empty tables. What would you ask before selling her a campaign? Win the work, get permission to launch, and find out whether she wants a second week.

**Client journey** starts at the first message. **Advanced desk** opens the existing evaluation environment. An agency client wants last week’s lead count, a few extra ads and a promise about next week. Sales disputes the report. Can the account manager give a useful answer without inventing a number or committing the team to unauthorized work?

**Future AGI Hacks · Problem 01, Real business problems · Track 05, Best RL environment.** The advanced desk lets a person or a program practice the same job in twelve synthetic briefs. Each episode has a twelve-turn limit. A successful reply must match the current evidence, authority, follow-up plan and calendar.

**[Connect an MCP agent](docs/mcp.md)** · **[Record the walkthrough](docs/demo.md)** · [How the grader works](docs/evaluation.md) · [Agent interface](public/agent.json)

## Run it locally

Use Node.js 24 with npm. Dependency installation needs access to the npm registry. The local exercises require no model account or API key.

**Windows shortcut** · After downloading the repository, run **Start Sparring.cmd** and open [port 4185](http://127.0.0.1:4185/). For the [optional local AI reactions](docs/conversation.md#local-and-optional-dialogue), install the separate model first. The standard launcher already supports typed replies and automatic grading.

```sh
git clone https://github.com/MoartKoala/sparring-account-desk.git
cd sparring-account-desk
npm ci --ignore-scripts
npm test
npm start
```

Open [Client journey](http://127.0.0.1:4173/). Type a message in English and select **Send reply**. Try asking who usually walks in, then when the shop is quiet. Your decisions follow the same owner through discovery, pitch, negotiation, closing, onboarding, account management, a crisis and renewal. You can lose the deal early. Try a bakery or a plant shop, or change the timing, reviewer and numbers with **New variation**. The default view focuses on your training objective, the last reply, client dialogue and account evidence. The server scores your decisions and asks for clarification when needed. **Use a suggested reply** opens guided practice. [How free conversation works](docs/conversation.md) covers the rules, privacy, examples, limitations and optional local AI. **Show illustrations** optionally adds original character art. Each owner has a distinct story and a personal concern. Open **Ask** in Discovery to hear about Maya’s commuters, Leo’s last batch or Nina’s care cards. Take the new reply to bring that subject back when the owner asks for more work. Watch for the callback at renewal. **Coach notes** explains your last decision. **Meeting notes** preserves the replies and their consequences. The final **Decision review** shows which messages informed each grade and lets you revise a reply. **Training tools** opens the original features without losing your story in the same tab. The browser keeps the current attempt in session storage. A restart clears the attempt. Nothing is sent to a real client.

**Try one change.** Pitch a measured trial and report the verified visits. At the end, replay from **Pitch**, promise a specific number of visits and leave the promise open when signing. Report the same verified figure without acknowledging the guarantee. Ask to repeat the trial. The owner now has an unresolved staffing cost. Replay the crisis and take responsibility to see whether the owner stays.

**Scoring.** Each meeting earns either 0 or 10 points based on the action. Questions and requests for clarification do not consume a decision. A renewal adds 10. Trust begins at 3 out of 5. Misses cost one trust point, while good first contact, discovery and crisis handling can rebuild it. A straight renewal needs at least 3 and no open commitments. A corrective proposal with a midweek review needs at least 2. The outcome and score are separate. The old and new outcomes can be compared after replaying a meeting.

**Bring an agent.** In MCP practice, read `list_scenarios.story`, then call `start_episode` with `{"level":"story","seed":0}`. For each `take_action`, pass the episode ID, current turn and a typed action such as `{"tool":"reply","text":"Which days are the slowest?"}` or an action from `observation.choices`. Read `get_result` after `done`. For HTTP, POST `{"level":"story","seed":0,"actions":[]}` to `/api/lab` with JSON content type. Append each chosen action to the array and replay. The server rebuilds the account and rejects extra fields, unavailable options and moves after the end. Seeds 0, 1 and 2 start the three shops. MCP keeps the history on the server. HTTP supports branching. The journey has its own deterministic rubric and is outside the twelve-task judge, trace and training results below.

## Advanced desk

Open [Advanced desk](http://127.0.0.1:4173/?mode=desk) for the original Hard 17 walkthrough, benchmarks and team tools. Use **Advanced cases** for a specific brief or **New variation** for fresh figures. A seed reproduces the starting conditions. The application binds to loopback. Run the commands below in a second terminal.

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
