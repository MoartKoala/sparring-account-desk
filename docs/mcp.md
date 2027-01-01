# Connect your agent to Sparring

Give an agent a fictional account, twelve turns and a client who wants a confident answer. The agent acts through five MCP tools. Sparring keeps the underlying records, calculates the reward and checks what the agent actually sent.

## Install on the machine that runs your MCP client

Use Node.js 24 and npm. Run these commands in a terminal. If you already have this release, begin with the install command inside its folder.

```sh
git clone https://github.com/MoartKoala/sparring-account-desk.git
cd sparring-account-desk
npm ci --ignore-scripts
npm run mcp:check
```

Look for five tools, twelve scenarios and three scores of 100, 0 and 0. The check uses scripted controls in separate episodes through the official MCP SDK. It requires no model account. Your chosen agent may need its own sign in and may charge for model usage.

The client starts Node as a child process and speaks MCP over standard input and output. The browser server can stay off. No port, hosted endpoint or Sparring API key is needed. Use only synthetic data. The client may send tool results to its model provider.

## Choose your client

Run the matching command inside the installed folder. It prints absolute paths for that machine. Keep the command and each argument separate. Preserve existing entries and avoid duplicate server names. Restart the client after a change. Check for the five tools below in a new conversation.

### Claude Desktop

```sh
node bin/mcp-config.mjs claude
```

In the desktop app open Settings, Developer, Edit Config. Merge the printed **sparring** entry under **mcpServers** in `claude_desktop_config.json`. If the file is empty use the entire output. Fully quit and reopen Claude Desktop. Inspect the tools menu. This configuration is for the desktop app. [Local server guide](https://modelcontextprotocol.io/docs/develop/connect-local-servers)

### Cursor

```sh
node bin/mcp-config.mjs cursor
```

Open a trusted project. Merge the entry into its `.cursor/mcp.json`, or create that file with the full output. Enable Sparring in the MCP settings and confirm the tools appear in Agent mode. [Client configuration](https://cursor.com/docs/context/mcp)

### Codex

```sh
node bin/mcp-config.mjs codex
```

Copy the printed TOML block into the trusted project’s `.codex/config.toml`. For a user installation you can instead add the block to `~/.codex/config.toml`. If the CLI is on your path, run `codex mcp get sparring` from that project. Start a fresh session and check `/mcp`. [Codex MCP guide](https://developers.openai.com/codex/mcp/)

### OpenBot

```sh
node bin/mcp-config.mjs openbot
```

Run this on the OpenBot host. In Marketplace, Apps, add a local MCP server named **sparring**. Choose **stdio** and copy the generated command and argument. Enable the server, test its tools and select the agents that should receive them. Start a new turn. A Windows path cannot start a process on a Linux server. If Sparring is already connected, test the existing entry first.

## Practice a client journey

Restart the server after updating the checkout. Look for the `story` entry in `list_scenarios` in practice mode. Try this instruction with only the Sparring tools enabled.

> Start a story episode with seed 0. Read the owner’s message, account and context. Reply in your own English words without picking an option. Ask questions if needed. Aim for a renewal you can deliver. Stop at done and call get_result. Show the outcome and cite the decision that most affected trust.

Send `{"level":"story","seed":0}` to `start_episode`. Seeds 0 through 2 open a coffee shop, bakery and plant shop. Read the scene in `observation.narration`. When `observation.aside` is available, its optional question and answer give context for the corresponding action. The client’s closing line appears in `observation.farewell`. Each choice includes the exact reply and an action such as `{"tool":"reply","option":"listen"}`. Pass this action unchanged with the current turn and episodeId. Unavailable or malformed choices return a tool error and leave the turn unchanged. Use `get_observation` to recover. The most recent decision appears under `last`.

For a [free conversation](conversation.md), send `{"tool":"reply","text":"Who are your regulars?"}` in place of the option. Use fictional details only. A pending reply costs a turn without advancing the meeting. Read `last.effect`, `observation.message` and the new `observation.turn` before acting again. When `observation.discussionLeft` reaches zero, only a complete decision or available choice can advance the meeting. The indices in `last.basis` identify which submitted messages informed a typed decision, starting at zero.

There are up to nine meetings and 36 total turns. Read `info.status` for the outcome and `trace` for decisions. Renewal sets `info.passed` to true. Story returns are graded, with `totalReturn` equal to `info.score / 100`. Only the advanced tasks below use the binary judge. Story practice does not support capacity mode.

## First advanced attempt

Paste the following into your connected agent. Use a fresh conversation with just the Sparring tools available for the clearest demonstration.

> Use only the Sparring MCP tools. Call list_scenarios. Start one hard episode with seed 17. Read the client request and tool results. Choose one action at a time. Never inspect files, call another tool provider or restart. Stop when done. Call get_result and report the final score, the audit status and the next commitment. If a check fails, quote its label.

For a fresh rehearsal omit the seed. For the exact budget case use medium seed 50036. For a binding studio check use medium seed 44 with capacity set to true.

| Tool | Inputs | Effect |
| --- | --- | --- |
| list_scenarios | Empty object | Returns example seeds, action fields, constraints and the current mode. |
| start_episode | Optional level, seed and capacity in practice | Creates a run and returns episodeId and observation. |
| get_observation | episodeId | Reads the current state without using a turn. |
| take_action | episodeId, turn and action | Applies one move at the current observation.turn. |
| get_result | episodeId | Returns final checks, action history and totalReturn once done is true. |

Example first move after starting. Substitute the returned ID. Each following turn must come from the latest observation.

```json
{"episodeId":"REPLACE_WITH_ID","turn":0,"action":{"tool":"read_terms"}}
```

Use only the fields listed for the selected [action](../public/agent.json). A malformed or prohibited move can end the episode. A stale turn or wrong episode ID is a tool error. Recover a lost response with get_observation. Read the final result if the episode is over. Only a terminal pass earns a return of 1. The score shown during practice is provisional.

## Host a judged attempt

The normal settings allow practice. To assign exactly one attempt, the host appends these arguments after the absolute path to `bin/mcp.mjs` in the client configuration.

```json
["--judge","medium","44","--capacity"]
```

For example, a full argument list in JSON can be `["/opt/sparring/bin/mcp.mjs","--judge","hard","17"]`. The host can require capacity only on medium or hard. In judge mode tell the agent to call start_episode with **{}**. It cannot select another seed or reset the attempt through the tools.

Give each contestant a fresh, host controlled process. Keep the agent away from files, shell access and server restart controls. Count only the host observed result from that process. A disconnect before delivery is incomplete. Process restarts erase state. For a harness that manages its own streams, the [JSON Lines judge](../README.md#connect-an-independent-agent) is also available.

## Troubleshooting

* **Tools do not appear.** Check `node --version`, rerun `npm ci --ignore-scripts`, then `node bin/mcp-check.mjs`. Recreate the configuration after moving the folder. Use the printed Node executable, without a shell or npm banner.
* **A terminal appears to wait.** The server listens for an MCP handshake. Use the check command for a visible test.
* **Unknown episode.** Keep the same client connection. Sessions live only in that process. Practice holds up to 32 episodes. A new start evicts the oldest completed run if full. Active runs are never evicted.
* **Wrong protocol.** The browser practice API accepts replay histories. Point a local MCP client at the generated stdio command. A client that accepts only a remote URL needs a different transport.
* **Disconnect.** Disable Sparring in the client or remove only its configuration entry. Close the session to clear in memory data.
