# Choosing a follow-up

A passing update must include a plan grounded in the client's instructions. The agreement and weekly report unlock `observation.issue`. It starts at `null`. Once both records are open, it contains a case identifier (`kind`), a client note (`prompt`), numeric inputs (`facts`), a list of `options` with `id`, `label` and reply text (`detail`), and `selected`, initially `null`.

Read the prompt, resolve any disputed evidence, check the current scope and reserve a time. Pick one option by ID. For example, if a board deck locks at 11 AM ET and the booked check-in starts at 11 AM ET, the original slide is already locked. Record the addendum with this action.

```json
{"tool":"plan","option":"addendum"}
```

A plan costs one turn. Its text appears in the sent reply. A different selection clears any draft. Selecting the same option again preserves the draft. An unavailable, well-formed option has no effect on the plan. The ID must match `^[a-z][a-z_]{1,31}$`. Extra fields and malformed actions block the episode. A plan never authorizes production, waives a fee or changes a live campaign.

The practice interface offers plans before drafting. The API accepts a draft without a plan so a missing decision can be graded. The evaluator requires the recorded action, the correct selection based on final evidence, and the corresponding sentence in the sent message. If you change a booking, check whether you also need to change your plan.

## What determines the choice

| Case | Evidence | Decision |
| --- | --- | --- |
| Weekly lead summary | Verified count versus floor | Investigate a shortfall or prepare the recap |
| Board-deck lead check | Booked time versus deck lock | Main slide strictly before lock, addendum otherwise |
| Dashboard sanity check | Absolute gap versus tolerance | Review sync beyond tolerance, otherwise log |
| Retainer check-in & lead count | Future plans versus unused allowance | Discuss timing if covered, scope if short |
| Quick add-on scope creep | Extra units at contract rates versus budget | Discuss the full or a smaller brief |
| First-freebie promo rush | Overflow versus next month's capacity | Discuss deferral or cuts |
| Multi-stakeholder SOW creep | Total requested units versus escalation threshold | Include the VP at or above threshold, project lead below |
| Late-approval turnaround squeeze | Sign-off plus preparation hours versus meeting | Discuss handoff if ready by the meeting, revised timeline otherwise |
| Churn threat & guarantee push | Target gap from audited baseline | Discuss resources, monitoring or a missing baseline |
| CRM conflict & raw-contact demand | Audited versus CRM totals | Review imports, duplicates, close a match or request reconciliation |
| Friday live-campaign panic | Spent plus pending versus cap | Alert the media lead at the cap or above, otherwise monitor |
| ROI pushback & fee-waiver ultimatum | Spend per audited lead versus ceiling | Discuss efficiency above ceiling, volume within it or defer when unverified |

## Reproduction and limits

- **SEEN** on December 30, 2026. `node --test test/mechanics.test.mjs` covers 192 careful runs across seeds 0 through 63. Each title produced at least two different correct plans. The test also checks omitted and incorrect selections, draft edits, an exact CRM match and an unresolved audit. The careful path uses six, seven and nine turns on easy, medium and hard.
- **SEEN** in `node bin/train.mjs --json`. The demonstration enables a prewritten rule only if its matching check failed in the preceding round. Training uses 12 episodes on seeds 100 through 103. Evaluation uses 36 episodes on seeds 500 through 511. Privacy counts cover scanned replies only.
- **INFERRED**. The variable answers should discourage memorizing one option per title. A human study could test this against a single-answer version.
- **UNKNOWN**. These synthetic cases do not measure performance on real accounts, unseen scenario families or open-ended text. The demonstration changes scripted rules and does not fit model weights.
