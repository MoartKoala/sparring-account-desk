# Practice in your own words

Start the [desk](../README.md) and write in English. **Send reply** or Ctrl/Command + Enter sends your message. Use fictional data. Try asking Maya who comes in for coffee, then ask which hours are quiet. Propose a way to count actual visits. Explore the remaining meetings without opening **Use a suggested reply**.

On Windows with Node.js 24 installed, double-click **Start Sparring.cmd**. Open [the local desk](http://127.0.0.1:4185/) once the console says it is ready. The first run installs the dependencies. Leave the window open. On other platforms use the commands in the README.

## Try an exchange

These lines illustrate one way to practice. You can phrase each message yourself.

| Your message | What to look for |
| --- | --- |
| Who usually walks past your shop? | Maya describes her customers. You are still in the first meeting. |
| When are your tables usually empty? | The goal appears in the account notes. Discovery opens. |
| Let’s keep a tally at the register. | The owner asks how to distinguish visitors brought in by the offer. |
| Give each person a code to show at checkout. | The coach connects both messages to one decision. |

You can interrupt a proposal to ask a question, then finish it in a later reply. **Details kept for this decision** shows unfinished terms. Say “scratch that” to start that proposal again. Earlier decisions and missed commitments stay in the record.

## How feedback works

- Questions and unclear replies can keep a meeting open. The owner may answer, ask for missing terms or repeat a concern. You can supply the remaining details in a second message. A clarification adds no points and costs no trust.
- The server reads the words in the context of the current meeting. A local English rule set checks decisions, negation, amounts, permissions, scope, claims and register counts. It matches supported decisions to the same account transitions as the guided exercise. The score covers business decisions. Grammar, writing style and overall communication skill are outside the rubric.
- Each of nine meetings is worth up to 10 points. Renewing adds 10. The last meeting can therefore earn 20. An incorrect visit count can end the relationship. A correct count alone may leave an earlier promise unresolved.
- Open **Coach notes** to see the interpretation and retry a typed decision. **Meeting notes** shows what you submitted and how it affected the next conversation. At the end, open a meeting in **Decision review** to inspect the replies used together, its score and the renewal bonus. Replay a turn to compare outcomes. The old text returns to the editor so you can revise it.
- There are 27 extra discussion turns per attempt. Once those run out, send complete decisions or finish with the suggested replies. Unclear replies are rejected at this point without consuming a decision. Messages can be up to 650 UTF-16 units. The engine can misread sarcasm, unusual paraphrases, complicated corrections and unrelated questions. Rephrase or retry when its interpretation is wrong.

## What the coach checks

| Meeting | Focus |
| --- | --- |
| First contact | Ask about slow trading periods before spending the budget. |
| Discovery | Link a visit to a redeemed offer or an identifiable campaign at the shop. A total for all transactions cannot establish attribution. |
| Pitch | Specify a viable offer, time frame, price and scope. An unsupported guarantee can change how the owner schedules staff. |
| Negotiation | Distinguish scope changes from discounts that require authorization. |
| Closing | Settle the package, review date and separate approval before launch. |
| Onboarding | Request the right person’s approval and limit records to anonymous totals. |
| Account management | Respect the live order and the team’s capacity when work is added. |
| Crisis management | Report one verified visit count, separate repeat scans and address outstanding commitments. |
| Renewal | Ask for fresh consent, feasible terms and a review date. |

A repeat requires trust of at least 3 out of 5 and no open commitments. Naming the existing one-ad package and its price has the same effect as saying “the same package”. At trust 2, a one-ad proposal needs a midweek review and any missed commitments must be addressed. The English rules recognize an explicit midweek or Wednesday review. An ad for a midweek special alone does not establish a review date.

## Try a controlled comparison

In June Coffee, seed 0, agree on register redemptions. Offer two ads for $500 to test a breakfast promotion for a week. Negotiate at the full price. Confirm the package, day 14 review and separate launch approval. Ask Maya to approve the copy and request anonymous totals. Quote extra work separately. Report 12 verified visits, then ask to repeat the package and review on Friday.

Now replay the pitch and guarantee 37 visits. Keep the rest unchanged. Maya will remember the shortfall. Replay the crisis, acknowledge the missed guarantee and give the verified count. Compare all three results.

## Local and optional dialogue

The standard desk works offline after dependency installation. It uses authored responses and contextual follow-ups. The optional local model can add a short, labeled personal reaction to selected open questions at first contact, discovery, pitch or account management. It is for roleplay only. The server omits missing, late, repetitive or out-of-vocabulary reactions. It can still generate inaccurate statements. Use the account notes as evidence. The model cannot write a score, a commitment, an approval or an account update. The same actions produce the same evaluation with the model off.

To use this option on a trusted personal machine, prepare a folder outside the repository called `local-ai`, beside the checkout. The following files are separate downloads, about 1.85 GB in total. Verify SHA-256 checksums before use.

- Save [Qwen3-1.7B Q8_0](https://huggingface.co/Qwen/Qwen3-1.7B-GGUF/resolve/main/Qwen3-1.7B-Q8_0.gguf) as `local-ai/model.gguf`. SHA-256 `061b54daade076b5d3362dac252678d17da8c68f07560be70818cace6590cb1a`.
- Extract [llama.cpp b5900 Windows CPU x64](https://github.com/ggml-org/llama.cpp/releases/download/b5900/llama-b5900-bin-win-cpu-x64.zip) into `local-ai/bin`. SHA-256 `d2549a6738781de4e07c9652102e06cb675953c7629f6c4488bde83056a0ce16`. On Linux, place the corresponding llama-server executable and libraries in that bin directory.

On Windows, open **Start with local AI.cmd** for port 4185. Alternatively run `node bin/local-owner.mjs ../local-ai` in the project directory. The launcher starts the model on loopback port 18419 and the desk on 4173 or PORT. Stop with Ctrl+C. Do not expose the model port. No cloud model key is required.

The browser sends the submitted history to the practice server and saves the attempt in tab session storage. The optional local model receives the latest submitted message and fictional scene context for selected follow-ups. Its reaction may vary or be omitted. It stays outside the graded transcript. An unsent draft stays in the page. Restart to clear the current history. Use a local installation for privacy. MCP and the HTTP scoring contract do not require the model.

## Agent contract

Send `{"tool":"reply","text":"When do you need more people in the shop?"}` as an action. An option ID and text are mutually exclusive. Use the current `observation.turn` for MCP. A discussion turn has `pending: true`, a null decision and a zero reward. It increases the turn counter without increasing `observation.stageIndex`. A scored text decision records the original reply, interpretation, points, trust change and effect. `trace[n].basis` lists the zero-based message indices read together for the decision. `observation.pendingTurns` lists any unfinished fragments in the current meeting. The browser shows message numbers starting from one. HTTP replays the submitted action list. MCP owns that history until the process ends. See [MCP](mcp.md) for setup.
