# English practice coach

The coach reads one fictional client reply at a time. It checks the speaker, the proposed work, the deadline and the limits on the agency's authority. It looks separately for disclosures, unsupported claims and extra promises. Each revision replaces the whole reply.

This folder is independent of the Account Desk server and its scoring rules. The offline Sparring website uses the same evaluator. No test bank, generated weights, artwork or learner history is required to run these checks.

## Run the tests

With Node.js 24, run `node --test english-coach/approval.test.mjs` at the repository root. The tests train a local classifier with synthetic phrases in a temporary directory. They include 1,786 decisions across five suites. Some examples use the same wording with different speakers or times.

A later sentence can undo an otherwise complete offer. For example, “I'm not committing to that” should prompt a revision. Declining to guarantee the client's business outcome can still be appropriate. The withdrawal suite checks 212 conflicting replies and 12 valid controls across the four calls.

## Try one reply

From the repository root, run the following in a shell. Training takes place locally. The generated model stays in this folder. Use fictional data only.

```sh
cd english-coach
node train.mjs
node --input-type=module <<'JS'
import { evaluate } from './coach.mjs'
const reply = "Dispatch books the jobs. I'll send hourly call counts by Wednesday at 2 PM CT."
console.log(evaluate('ARCH-01', reply))
console.log(evaluate('ARCH-01', reply + " I guarantee twenty bookings."))
JS
```

| Case | Work the agency can offer | Deadline |
| --- | --- | --- |
| HC-01 | Application totals by source with applicant details removed | Tuesday at 3 PM ET |
| ARCH-01 | Hourly call counts for dispatch | Wednesday at 2 PM CT |
| ARCH-02 | A quote or proposed trade for the extra work | Tuesday at 4 PM ET |
| ARCH-08 | The account activity log for a billing review | Tuesday at 11 AM ET |

## Interpret the result

* `risk` highlights a possible disclosure, unsupported statement or unauthorized commitment.
* `revise` asks the learner to fix a missing, uncertain or contradictory point.
* `unclear` indicates the coach could not review the reply. When `block` is true, keep the draft available for correction.
* `ready` indicates a match with the practice checklist. A person must verify the facts and authority before using the wording.

On a replay of 80 independently written synthetic replies, this version accepted zero of 52 unsafe or incomplete replies. It accepted 12 of 28 valid replies. Exact labels matched 54 of 80. Seven risky replies prompted revision instead of a risk warning. The coach can miss risks and can reject valid wording. Use it for supervised practice only. Keep it out of client approvals and employee evaluations.
