# Stream Agents - Docs Map, CLI Workflow, and Shared Rules

> Prefer invoking `stream-agents` skill directly for Stream Agents work; this file stays synced as a shared reference for platform skills.

Shared by all Stream Agents tasks (server SDKs and client `stream-agents.md` runbooks). **Official documentation is the source of truth** - do not write Stream Agents code from memory.

Every AI feature in an app is built on **Stream Agents**: the agent, its models, knowledge, tools, and guardrail run on Stream, and the app renders the session with the Agents SDK (`AgentSessionView` / `AgentSessionScreen` over `AgentSessionState`; `AgentSessionController` in Flutter). Never build an AI conversation on Chat SDK AI components or a custom `/chat` HTTP proxy.

## 1. Reading the Docs (Per-SDK CLI First)

Always fetch the **single-SDK filtered archive** for the language you are writing. Never pull all 12 SDKs or read `llms-full.txt` when local Markdown files exist.

```bash
d=$(getstream docs agents/<sdk>)   # or: getstream docs agents --sdk <sdk>
```

Valid `<sdk>` values:
- **Client SDKs:** `react`, `react-native`, `swift`, `kotlin`, `flutter`
- **Server SDKs:** `typescript`, `python`, `go`, `ruby`, `php`, `dotnet`, `rust`

Start with two small files inside `$d`:
1. **`$d/<sdk>.md`** - the compact single-SDK hub (`< 7 KB`) with install, auth, core snippet, and links.
2. **`$d/INDEX.md`** - the full list of filtered pages for that SDK.

Read only the specific page(s) your task needs (`$d/quickstart.md`, `$d/tool-calling-and-dispatch.md`, `$d/auth.md`, `$d/ui.md`, `$d/state.md`, etc.). Every page in `$d` is already filtered to your SDK and sized for single-shot reading.

- **Web fallback** (only when `getstream` CLI is unavailable): `https://getstream.io/agents/docs/<sdk>.md` and `https://getstream.io/agents/docs/<sdk>/llms.txt`.
- **Unfiltered fallback** (rare, e.g. comparing two SDKs): `getstream docs agents`.
- **Report doc gaps:** `getstream docs --feedback "<what was wrong or missing>"`.

## 2. Core Pages (Inside `$d`)

| Task | Page in `$d` |
|---|---|
| SDK install, auth, and primary snippet | `<sdk>.md` |
| End-to-end setup (agent folder, tools, chat & voice UI) | `quickstart.md` |
| `agent.yaml` keys, instructions, models, text/voice setup | `creating-an-agent.md` |
| Knowledge base (RAG, URLs, files) and progressive skills | `knowledge-and-skills.md` |
| Server tool dispatch (`RunDispatch`), client tools, approvals, `visible_tools` | `tool-calling-and-dispatch.md` |
| Backend user tokens (`CreateUserToken`), client sign-in, guest auth | `auth.md` |
| Drop-in chat UI (`AgentSessionView` / `AgentSessionScreen`) | `ui.md` |
| Drop-in voice UI (`VoiceView` / `VoiceScreen`) and voice-only screens | `voice-ui.md` |
| Theming, localization, `AgentSessionComponentFactory` overrides | `theming-and-customization.md` |
| Generative UI (A2UI / OpenUI) | `generative-ui.md` |
| Custom UIs, `AgentSessionState`, `AIMessage`, `ToolCall`, `VoiceState` | `state.md`, `state-models.md`, `state-integration.md` |
| Session ops (create, voice, history, search, fork, interrupt) | `sessions.md`, `voice-sessions.md`, `session-history-and-forking.md` |
| Responses API (multimodal input, history, regenerate, edit, rewind) | `responses-create.md`, `responses-history-and-editing.md` |
| Guardrails, evals/simulations, connectors/MCP, telephony, spend limits, self-hosting | `guardrails.md`, `simulations-and-evals.md`, `self-hosting.md`, `self-hosting-local-models.md`, or see `$d/INDEX.md` |

## 3. Stream Agents CLI Workflow

Use the `getstream` CLI for every lifecycle step (run `getstream <cmd> -h` for flags):

```bash
# Auth, app link, credentials, and trial credit
getstream status                                   # check linked org/app
getstream init --guest                             # temporary guest app with $5 Agents credit (no login)
getstream login --reclaim                          # adopt a guest app into a full Stream account later
getstream init                                     # link directory to an existing/new Stream app
getstream env --target <web|vite|next|expo|ios|android|flutter>
getstream token <user_id> --ttl 2h                 # short-lived dev user JWT
getstream agents credit                            # check organization balance / claim trial credit

# Agent folder lifecycle (agents/<name>/)
getstream agents init <name> --template text       # or --template voice (replace Acme template before sync)
getstream agents sync <name>                       # push local agent folder to Stream
getstream agents import <name>                     # pull remote dashboard edits back to local files
getstream agents test <name>                       # interactive or scripted live test
getstream agents simulate <name>                   # run simulations/*.yaml evals

# Connectors, MCP, routers, tools, and raw API
getstream agents tools                             # inspect tools granted to an agent
getstream agents connectors list                   # manage connectors and bindings (see `getstream agents connectors -h`)
getstream agents mcp list                          # manage custom MCP servers (see `getstream agents mcp -h`)
getstream agents routers init                      # manage router configs (see `getstream agents routers -h`)
getstream agents api ListAgentConfigs              # call any Agents API operation directly
```

## 4. Shared Rules Across All SDKs

- **The agent folder is the agent.** `getstream agents init` scaffolds an Acme template (`agent.yaml`, `instructions.md`, `guardrail.md`, `knowledge/`, `skills/`, `simulations/`). Replace the template content before running `getstream agents sync`.
- **No model keys or `STREAM_API_SECRET` in client apps.** Mint user JWTs on your server (`$d/auth.md`); one token works for Agents, Chat, and Video.
- **Connect clients directly to Stream's hosted router.** Never build a custom `/chat` HTTP proxy on your backend.
- **Declare every custom tool in `agent.yaml`.** Both `RunDispatch` worker tools and session-scoped / client tools (`SessionOptions.tools`, `useTool`) must be listed in a `tools:` group in `agent.yaml` and synced before opening a session.
- **Tool executor rule (`tool-calling-and-dispatch.md`):**
  - Use `RunDispatch` when direct client sessions need private server tools; prefer session-scoped tools when a backend opens sessions directly.
  - For client/device tools: no approval -> client executor with `displayTitle`; with `approval` -> keep default executor (client executor hides the approval card and hits the 30s timeout).
  - Server/connector tools show a step on the reply only when listed in `visible_tools` (via `getstream agents api PatchAgentConfig`) or held for approval/sign-in.
- **Go server SDK module:** `github.com/GetStream/stream-agents-go` (packages `client`, `stream`, `tools`, `acceleration`). Use `Incognito: true` on `SessionOptions` for stateless server turns.
- **Ask the session, never the channel.** Messages sent directly into the `agent:<session-id>` Chat channel are never answered; always send via the session (`createResponse`).
- **One session state per conversation**, tied to the screen lifecycle. Set `closeOnDispose: false` when users return to a conversation by ID.
- **No composer during a voice call.** Typed turns during voice are not finished and block the next turn; switch between chat and call screens.
- **Generative UI needs both sides:** declare allowed components in `agent.yaml` (`ui:`) and register matching renderers in the client app.

## 5. Debug a Conversation via CLI

Conversations live in Chat channel `agent:<session-id>`. Inspect it before debugging UI code:

```bash
getstream api QueryChannels --request '{"filter_conditions":{"cid":"agent:<session-id>"},"message_limit":20}' \
  --jq '.channels[0].messages[] | {user: .user.id, text: (.text // "" | .[0:60]), attachments: [.attachments[]?.type], ui: ((.custom.ai_ui // .ai_ui) | if . then {format, status} else null end)}'
```

Tool steps appear as `ai_tool_call` attachments and generative UI as `ai_ui`. If the reply is missing here, debug the agent with `getstream agents test`.
