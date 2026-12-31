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

Run `node bin/learn.mjs --original` for the original experiment, separately from the rule activation demo. This is a contextual bandit, a small learner that tries one follow-up per episode and tracks its average return in similar situations. Its other actions follow a fixed procedure. An engineered feature compares the relevant quantities and flags missing evidence. The table gets no answer labels, expected IDs, grader details or lookup by seed.

The learner explores unseen options first, then prefers the best mean return in that context. A fresh table chooses the first listed option. Both tables are frozen for evaluation. The same 64 test seeds are used at each difficulty, disjoint from the 128 training seeds per difficulty. Results are deterministic.

| Local run, Dec 30, 2026 | Fresh | After 384 training episodes | Test tasks |
| --- | ---: | ---: | ---: |
| Easy | 31 | 64 | 64 |
| Medium | 31 | 63 | 64 |
| Hard | 21 | 64 | 64 |
| Total passes | 83 | 191 | 192 |

**Inspect the miss.** Open Medium seed 50036. Five variants minus three covered leaves two at $100 each. The $200 total fits the $200 budget exactly. The learned policy proposed a smaller brief and failed the plan check. The reviewer put production on hold. Discussing the full brief is still permitted. Reproduce the failure with the learning command and compare the separate scripted policy using `npm run compare -- medium 50036`.

The experiment measures only the final plan choice in the same twelve synthetic families. The engineered comparisons encode task knowledge. Success here does not establish general negotiation skill, model reliability, or transfer to unfamiliar client requests.

## SEEN · Training composition, December 31, 2026

Run `node bin/curriculum.mjs` with Node 24. Add `--json` for the selected seeds and all misses. The four schedules use the same contextual learner, earliest appointment and 128 scored episodes at each level. Only the plan is learned. The experiment freezes the policy before testing.

| Training schedule | Scored episodes | Extra candidates inspected | Misses in block 1 | Misses in block 2 | Separate equality misses |
| --- | ---: | ---: | ---: | ---: | ---: |
| Original sequence | 384 | 0 | 15/1,536 | 11/1,536 | 87/1,185 |
| Spread | 384 | 0 | 3/1,536 | 2/1,536 | 13/1,185 |
| Balanced | 384 | 11,904 | 0/1,536 | 0/1,536 | 1/1,185 |
| Action coverage | 384 | 18,632 | 0/1,536 | 0/1,536 | 0/1,185 |

Per difficulty, the original schedule starts at 10000. Spread takes every 31st candidate starting at 10017. Balanced groups the 4,096 candidates from 10000 through 14095 by the observed context before deciding, then takes turns across groups. Both test blocks use 512 consecutive seeds per level starting at 931200 and 1718400. The separate check screens 4,096 seeds per level starting at 2182400 for exact equality. Its outcomes are excluded from both blocks.

**INFERRED** Wider coverage of equality cases may explain the improvement. All four schedules made zero mistakes on the 2,784 non-equality cases in the two main blocks. The extra inspection cost matters when obtaining observations is expensive.

**UNKNOWN** This test cannot establish savings in total compute or transfer to new families. It measures neither human learning nor the separate three-meeting coaching exercise.

## SEEN · What fixed the two edge cases

The original sample included one exact budget match. Balanced sampling covered that case but included just one exact cost per lead match. The latter decision has three options. With only one observation the learner could not explore all three. The balanced run failed Hard seed 2183455.

The new default, `node bin/learn.mjs`, groups training candidates by the public observation just before planning. After the initial 4,096 per level, it extends that level until each observed group has at least one distinct brief per option. Screening stops with an error if 16,384 candidates per level or 128 scored slots cannot cover the observed options. No test result, hidden record or answer key guides selection. Only the reported terminal return updates the table.

This run screened 19,016 prefixes in total and trained on 384 distinct tasks. It included ten exact budget matches and three exact cost per lead matches. The grader and the twelve families stayed fixed. On the original evaluation seeds the fresh table passed 83/192, the original schedule 191/192 and the new schedule 192/192. The two known failures are regression cases. All three historical schedules remain available in the curriculum comparison.

For an end to end check, `node bin/demo.mjs hard 17` launches three fresh judges. It verifies the input action lists differ in exactly one field between the trained run and the false claim, then checks that only accuracy fails. The third policy waits until timeout. Progress earned before a failed delivery is reversed. These local processes exercise the judge protocol. They share the same host and do not sandbox untrusted agents.
