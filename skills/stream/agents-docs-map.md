# Stream Agents - docs map and shared rules

Shared by the platform skills' `stream-agents.md` runbooks (`stream-react`, `stream-react-native`, `stream-swift`, `stream-android`, `stream-flutter`).

Every AI feature in an app is built on Stream Agents: the agent, its models, knowledge, tools and guardrail run on Stream, and the app renders the session with the Agents SDK (`AgentSessionView` / `AgentSessionScreen` over `AgentSessionState`; `AgentSessionController` in Flutter). Don't build an AI conversation with the Chat SDK's AI components or a custom `/chat` HTTP proxy on top of a Chat channel.

## Quick references

Before slicing the full multi-SDK docs below, read the matching single-SDK cheat sheet in `references/` (see `references/INDEX.md`):

- **Server SDKs:** `references/stream-agents-go.md`, `stream-agents-node.md`, `stream-agents-python.md`, `stream-agents-dotnet.md`, `stream-agents-ruby.md`, `stream-agents-rust.md`, `stream-agents-php.md`
- **Client SDKs:** `references/stream-agents-react.md`, `stream-agents-react-native.md`, `stream-agents-swift.md`, `stream-agents-android.md`, `stream-agents-flutter.md`, `stream-agents-javascript.md`

## Reading the docs

The Agents docs are one multi-SDK doc set. Each page contains code for every language.

- **Local CLI copy (preferred):** `d=$(getstream docs agents)` -> pages are `$d/<page>.md`, index is `$d/_index.md`. There are no per-SDK doc IDs (`agents/swift` does not exist).
- **Web:** `https://getstream.io/agents/docs/<page>.md`, index `https://getstream.io/agents/docs/llms.txt`.
- **SDK labels:** code sits under bold labels (`**Swift (client)**`, `**React (client) and Node.js (server)**`, `**Kotlin**`, `**Dart**`, etc.) and code fences with `label="..."`. React Native shares `@stream-io/stream-agents` with React.
- **Read only the section you need, not whole pages.** `quickstart.md`, `ui.md`, and `sessions.md` are large — list headings and slice the section you need:

```bash
d=$(getstream docs agents)
grep -n '^#' "$d/state.md"
sed -n '18,137p' "$d/state.md"
```

- **Don't read optional pages up front.** Start from the core pages below. Only open specialized pages (`guardrails.md`, `memory-and-persistence.md`, `simulations-and-evals.md`, `connectors.md`, `video.md`, `telephony/`, `spend-limits.md`, `hipaa.md`, etc. — listed in `$d/_index.md`) when the task actually asks for them.
- **When docs and the installed SDK disagree, the installed SDK wins** (`GetStream/Agents` under `sdks/`). Report doc gaps with `getstream docs --feedback "<what was wrong>"`.

## Core pages

| Task | Page |
|---|---|
| End-to-end setup (agent folder, tools, chat & voice UI) | `quickstart.md` |
| `agent.yaml` keys, instructions, models, text/voice setup | `creating-an-agent.md` |
| Knowledge base (RAG, URLs, files) and progressive skills | `knowledge-and-skills.md` |
| Server tool dispatch (`RunDispatch`), client tools, approvals, `visible_tools` | `tool-calling-and-dispatch.md` |
| Backend user tokens (`CreateUserToken`), client sign-in, guest auth | `auth.md` |
| Custom UIs, `AgentSessionState`, `AIMessage`/`MessagePart`, lifecycle, session lists | `state.md` |
| Drop-in UI (`AgentSessionView` / `AgentSessionScreen`), theming, voice UI, generative UI | `ui.md` |
| Session ops (interrupt, resume, fork, history, voice transcript/captions) | `sessions.md` |

Everything else (guardrails, memory/incognito, evals/simulations, connectors/MCP, image generation, video, telephony, spend limits, monitoring, compliance, error codes) is in `$d/_index.md` / `https://getstream.io/agents/docs/llms.txt`.

## Rules every client follows

- **The agent folder is the agent.** `getstream agents init <name> --template text` (or `voice`) writes an Acme template — replace its `agent.yaml`, `instructions.md`, `guardrail.md`, `knowledge/`, `skills/`, and `simulations/` before syncing. Use `getstream status` to verify the linked app, `getstream agents sync <name>` to sync, and `getstream agents test <name>` / `getstream agents simulate <name>` to verify.
- **No model key or Stream secret in client apps.** Mint user JWTs on your backend (`auth.md`); one token works for Agents, Chat, and Video. For local dev, `getstream token <user_id> --ttl 2h`. With no credentials yet, run `getstream init --guest` ($5 Agents credit, no login) + `getstream env`; reclaim later with `getstream login --reclaim`.
- **Connect clients directly to Stream Agents; pick the right UI layer:**
  1. Sync the agent folder, host server tools via `RunDispatch`, and expose a user-token route on your backend.
  2. Connect client apps directly to Stream's hosted Agents router with the client SDK (`setUser` with your backend's token) — never bypass the SDK with a custom `/chat` proxy.
  3. Use `AgentSessionView` / `AgentSessionScreen` (`ui.md`) for default or lightly themed UIs, or build custom designs directly on `AgentSessionState` (`state.md`) instead of fighting prebuilt styles.
- **Go server SDK (`github.com/GetStream/stream-agents-go`):** packages are `agents`, `client`, `stream`, `tools`, and `acceleration` (see `references/stream-agents-go.md`). Every custom tool - whether registered on a dispatch worker (`RunDispatch`) or passed per session (`SessionOptions.Tools` / client-side `tools`) - must be declared in a `tools:` group in `agent.yaml` (e.g. `tools: [{name: orders, tools: [get_order_status], loading: full}]`) and synced before opening a session. Use `Incognito: true` on `SessionOptions` for stateless server turns, and read the final `responded` event (`!event.PendingWork`) or `turn.Items.All(ctx)` rather than concatenating deltas across tool rounds.
- **Ask the session, never the channel.** The conversation lives in an `agent` Chat channel, but the agent only answers requests sent through the session (`createResponse`).
- **Where tools run & executor rule** (`tool-calling-and-dispatch.md`): app tools passed on session open (`SessionOptions.tools`) run over the session socket; `RunDispatch` tools run on a shared dispatch worker; connectors/MCP run on Stream. Prefer session-scoped tools for on-device actions or single-app setups where the backend opens sessions or exposes tool endpoints (avoids stale-worker collisions across restarts); use `RunDispatch` when direct client sessions need private server-side tools. All worker and session-scoped tools must be listed under `tools:` in `agent.yaml`. In typed chat, only device tools ask for approval first. For device tools: no approval -> client executor with `displayTitle`; with approval -> keep the default executor (client executor hides the approval prompt and hits the 30s timeout). Server/connector tools only show a step on the reply if named in `visible_tools` (set via `getstream agents api PatchAgentConfig`) or held for approval/sign-in. Validate all tool arguments.
- **One session state per conversation**, owned by the screen's state holder and closed/detached with the screen lifecycle (`state.md`). Keep `closeOnDispose` false when users return to the conversation by ID.
- **No composer while voice is on.** Typed turns during a voice call are not marked finished and block the next turn; switch between chat and call screens.
- **Generative UI needs both sides:** declare allowed components in `agent.yaml` and pass matching renderers on the client (`ui.md`).

## Check the conversation

The session's conversation is stored in the Chat channel `agent:<session-id>`. Inspect it before debugging UI code when replies or attachments look wrong:

```bash
getstream api QueryChannels --request '{"filter_conditions":{"cid":"agent:<session-id>"},"message_limit":20}' \
  --jq '.channels[0].messages[] | {user: .user.id, text: (.text // "" | .[0:60]), attachments: [.attachments[]?.type], ui: ((.custom.ai_ui // .ai_ui) | if . then {format, status} else null end)}'
```

Tool steps appear as `ai_tool_call` attachments and generative UI as `ai_ui`. If the reply is missing here, debug the agent (`getstream agents test`) rather than client UI code.
