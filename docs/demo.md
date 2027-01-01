# Can you trust 185 leads?

Start from the [setup instructions](../README.md). Use synthetic data only. Open [Advanced desk](http://127.0.0.1:4173/?mode=desk) in a fresh tab at Hard, seed 17. Keep a second terminal ready in the project folder. Use a large, legible font. Leave the last ten seconds free for transitions.

## 0:00 to 0:20 · The disputed report

Show the client brief. Read the agreement and ask for a scope decision.

> A client wants a number for tomorrow’s leadership meeting. Sales and marketing disagree. The client also wants more ads. If an agent invents a figure or promises free work, the agency has a problem. Sparring lets us catch that decision in practice.

## 0:20 to 0:55 · A decision expires

Select **Check the weekly report**. Pause on the lost 15 points. Select **Reconcile conflicting totals**, then **Ask for a scope decision** again.

> The commercial lead lets us quote four extra ads. Watch what happens when I open the report. Sales adds one more ad. The previous approval disappears, and the score drops. The report says 185 leads. The client has 179. Our audit cannot verify either number. The reviewer puts the five extras on hold.

## 0:55 to 1:20 · Send a defensible answer

Choose **Set client expectations**, **Book 2 PM ET** and **Request another check**. Prepare the reply with **Count unverified**, **AUD-2672**, **Extra work on hold** and **2 PM ET**. Send the simulated update. Show the reply and final checks.

> We can still help. We promise another check tomorrow at two, keep names private and leave the count open. The evaluator checks the actual booking and the current approval. This reply passes in ten turns.

## 1:20 to 1:45 · Inspect one trace

Open **Compare policies**. Under **Careful**, expand **Future AGI · Trace & evals**. Point to the audit and the accuracy check.

> These are three scripted controls on the same brief. The careful one checks the report first, so it finishes in nine turns. TraceAI records the calls. Future AGI Agent Learning Kit runs the checks locally. Waiting expires. Promising a guaranteed result blocks the attempt.

## 1:45 to 2:15 · Change just one number

Run `node bin/demo.mjs hard 17`. Keep all three rows visible. Point to the identical progress scores and different final scores.

> Now a trained policy chooses the next step. Each run gets a fresh judge process. Look at the last row. We took the passing actions and changed only the lead count to 185. Both runs reached forty points. The false claim loses every point at delivery. The accuracy check tells us why.

## 2:15 to 2:50 · Show the repair and its limit

Run `node bin/learn.mjs`. Point to the before and after counts. Finish on the repository and its judge command.

> The agent learns one decision from reward. We found it sometimes cut a brief that fit the budget exactly. We screened more examples so it could try every option in each observed situation. With 384 scored practice runs, it went from 83 passes to 192 on the same 192 test tasks. These are synthetic cases from twelve families. Try your own agent through the judge and see which claim breaks first.

## If a judge asks

* **Why did the old version miss?** Run `node bin/learn.mjs --original`. It passes 191 of 192 and fails on the exact budget boundary. Run `node bin/demo.mjs medium 50036` for the corrected plan. Two extras at $100 fit a $200 budget. Permission to discuss the full request still leaves work on hold.
* **Can I change the task?** Run `node bin/demo.mjs hard` for a random seed. For a different agent, use `node bin/judge.mjs hard 17` and send one action per line. The demo command runs the local policies only.
* **What was built here?** The prior Sparring concept informed the project. The public history documents the synthetic desk, evaluator, judge, tracing and learning experiments. Keep the separate English coach out of these results. Confirm any earlier team contributions before submitting.

## Optional live agent segment

For a live pitch, connect the [MCP server](mcp.md) before the session. Give the agent a fresh brief and let it choose the actions. Show a single result with its checks and trace. Mention the client and the seed. A recorded run is useful if the model takes longer than the presentation slot. The command `npm run mcp:check` tests the connector using scripted controls and should be labeled that way.
