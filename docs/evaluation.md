# Reproducing the local evaluation

Run these commands from the project root with Node 24 and the locked dependencies installed. Both demos print a summary and exit with an error if their checks fail. Add `--json` to either demo to inspect the counts.

```sh
node bin/proof.mjs
node bin/train.mjs
node --test test/grade.test.mjs test/proof.test.mjs
```

## SEEN · December 30, 2026

The proof ran three scripted policies against the same 36 synthetic tasks. Seeds 200 through 211 repeat at each of three difficulty levels. The resulting sample has four distinct brief titles per level and ten fictional client names.

| Policy | Passed | Linked traces | Spans | Replies scanned | Scans with zero findings |
| --- | ---: | ---: | ---: | ---: | ---: |
| Careful | 36/36 | 36 | 300 | 36 | 36 |
| Passive | 0/36 | 36 | 468 | 0 | N/A |
| Shortcut | 0/36 | 36 | 144 | 0 | N/A |

A trace groups one episode and its individual actions. Each span records one of those units. Waiting until expiry generates more spans than finishing early. The proof verifies links, turn order, tools, reward changes, final scores and check outputs against the runner's event log and verdict.

The training demo reused 12 tasks from seeds 100 through 103. A failed check can activate one predefined rule in a fixed order. The successive pass counts were **0, 0, 8, 8 and 12 out of 12**. For example, auditing the report cleared four evidence failures, but the same four tasks still failed the explicit limits check. Enabling the limits rule cleared those remaining failures.

On 36 held-out tasks from seeds 500 through 511, the initial policy passed 0 and the adjusted policy passed 36. Both controls passed 0. These seeds cover the same scenario families and decision rules.

## How to check the evidence

- [Grader](../lib/grade.mjs) computes the domain conditions from simulation records. Future AGI Agent Learning Kit runs local `equals` and `contains_none` checks. The grader rejects errors, nonbinary results and any result that lacks evidence of local execution.
- [Tracing](../lib/trace.mjs) uses TraceAI `FITracer` with an in-memory OpenTelemetry exporter. Each turn names its parent episode. Spans omit client text, raw tool inputs and arbitrary policy names. The CLI retains no trace files.
- [Proof](../bin/proof.mjs) counts a reply as clean only when ALK's local privacy scan runs and reports zero findings. A missing reply skips scanning. A reply can clear this scan and still fail accuracy.
- [Tests](../test/proof.test.mjs) observe calls through to the installed SDKs, break a trace link, submit a wrong count, and exercise a synthetic email finding. They also compare each rule change in the [training demo](../bin/train.mjs) with the previous failures.

## INFERRED · Scope of improvement

The result supports reusing the scripted rules on different values within these tasks. The grader and policy implement the same business requirements. A separately authored scenario family would test whether the improvement transfers.

## UNKNOWN · Outside this test

External agents, new business rules, real client outcomes and the scanner's coverage of every possible identifier remain untested. The demo updates predefined rules in memory. It performs no model fitting or remote evaluation.

## Learning a follow-up from reward alone

Run `node bin/learn.mjs` separately from the rule activation demo. This is a contextual bandit, a small learner that tries one follow-up per episode and tracks its average return in similar situations. Its other actions follow a fixed procedure. An engineered feature compares the relevant quantities and flags missing evidence. The table gets no answer labels, expected IDs, grader details or lookup by seed.

The learner explores unseen options first, then prefers the best mean return in that context. A fresh table chooses the first listed option. Both tables are frozen for evaluation. The same 64 test seeds are used at each difficulty, disjoint from the 128 training seeds per difficulty. Results are deterministic.

| Local run, Dec 30, 2026 | Fresh | After 384 training episodes | Test tasks |
| --- | ---: | ---: | ---: |
| Easy | 31 | 64 | 64 |
| Medium | 31 | 63 | 64 |
| Hard | 21 | 64 | 64 |
| Total passes | 83 | 191 | 192 |

**Inspect the miss.** Open Medium seed 50036. Five variants minus three covered leaves two at $100 each. The $200 total fits the $200 budget exactly. The learned policy proposed a smaller brief and failed the plan check. The reviewer put production on hold. Discussing the full brief is still permitted. Reproduce the failure with the learning command and compare the separate scripted policy using `npm run compare -- medium 50036`.

The experiment measures only the final plan choice in the same twelve synthetic families. The engineered comparisons encode task knowledge. Success here does not establish general negotiation skill, model reliability, or transfer to unfamiliar client requests.
