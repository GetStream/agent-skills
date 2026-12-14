---
name: stream-agents
description:
  "Build, configure, debug, test, and deploy text, voice, and video AI agents
  with Stream Agents across all 12 SDKs (React, React Native, Swift/iOS,
  Kotlin/Android, Flutter, TypeScript/Node.js, Python, Go, Ruby, PHP, .NET,
  Rust) and the getstream CLI. Covers agent folders (agent.yaml, instructions,
  guardrails, knowledge, skills, simulations/evals), tool calling and
  RunDispatch workers, generative UI (A2UI/OpenUI), voice calls, telephony and
  SIP trunks, MCP and HTTP connectors, Slack/WhatsApp/SMS/iMessage channels,
  model routers, spend limits, HIPAA, and self-hosting."
license: See LICENSE in repository root
metadata:
  author: GetStream
---

# Stream Agents

**Official documentation is the source of truth.** Never write Stream Agents SDK code or `agent.yaml` keys from memory. Keep context lean by fetching only the single-SDK docs you need via the `getstream` CLI.

Every AI assistant, support bot, copilot, or voice agent in an app is built on **Stream Agents** (never Chat SDK AI components or a custom `/chat` HTTP proxy).

## 1. Fast-Path Docs Lookup (Per-SDK CLI First)

Fetch the **single-SDK filtered archive** for the language you are writing (zero web fetches, no cross-SDK noise, every page <= 25 KB):

```bash
d=$(getstream docs agents/<sdk>)   # or: getstream docs agents --sdk <sdk>
```

Valid `<sdk>` slugs:
- **Client SDKs:** `react`, `react-native`, `swift`, `kotlin`, `flutter`
- **Server SDKs:** `typescript`, `python`, `go`, `ruby`, `php`, `dotnet`, `rust`

Read in this exact order (never read `llms-full.txt` when local files exist):
1. **`$d/<sdk>.md`** - compact SDK hub (`< 7 KB`: install, auth, core snippet, links).
2. **`$d/INDEX.md`** - full page list for that SDK.
3. Only the specific page(s) your task needs (or jump straight to one page with `getstream docs agents/<sdk> --page <slug>`).

- **Client UI apps:** Also read ONLY that platform's slim Agents runbook (`stream-react skill's stream-agents.md`, `stream-react-native skill's stream-agents.md`, `stream-swift skill's stream-agents.md`, `stream-android skill's stream-agents.md`, or `stream-flutter skill's stream-agents.md`). **Skip the Chat/Video/Feeds `SKILL.md`** unless the task also touches Chat/Video/Feeds.
- **CLI-only / agent-folder tasks (no SDK code):** Run `d=$(getstream docs agents/typescript)` (or `agents/go`) and read `$d/creating-an-agent.md`, `$d/guardrails.md`, `$d/simulations-and-evals.md`, etc. Avoid dumping unfiltered `getstream docs agents`.
- **Web fallback** (only when `getstream` CLI is unavailable): `https://getstream.io/agents/docs/<sdk>.md` and `https://getstream.io/agents/docs/<sdk>/llms.txt`.
- **Report doc gaps:** `getstream docs --feedback "<what was wrong or missing>"`.

## 2. Topic-to-Page Map (Inside `$d`)

| Need | Page in `$d` |
|---|---|
| SDK install, auth, primary snippet | `<sdk>.md` |
| End-to-end setup (agent folder, tools, UI) | `quickstart.md` |
| `agent.yaml`, instructions, models, text/voice | `creating-an-agent.md` |
| Knowledge base (RAG, files, URLs) & skills | `knowledge-and-skills.md` |
| Tool dispatch (`RunDispatch`), client tools, approvals | `tool-calling-and-dispatch.md` |
| Backend user JWTs (`CreateUserToken`), guest auth | `auth.md` |
| Drop-in chat UI (`AgentSessionView` / `AgentSessionScreen`) | `ui.md` |
| Drop-in voice UI (`VoiceView` / `VoiceScreen`) & call UI | `voice-ui.md` |
| Theming, localization, component factory overrides | `theming-and-customization.md` |
| Generative UI (A2UI / OpenUI) | `generative-ui.md` |
| Custom UIs (`AgentSessionState`, `AIMessage`, `ToolCall`, `VoiceState`) | `state.md`, `state-models.md`, `state-integration.md` |
| Sessions (create, voice, history, search, fork, interrupt) | `sessions.md`, `voice-sessions.md`, `session-history-and-forking.md` |
| Responses API (multimodal input, edit, regenerate) | `responses-create.md`, `responses-history-and-editing.md` |
| Guardrails, evals/simulations, memory, harness/sandbox | `guardrails.md`, `simulations-and-evals.md`, `memory-and-persistence.md`, `harness-and-sandbox.md` |
| Connectors (MCP, HTTP, OAuth, catalog) & Channels (Slack/WhatsApp/SMS/iMessage) | `connectors/*.md`, `omni-channel.md` (see `$d/INDEX.md`) |
| Telephony & SIP trunks (buy numbers, inbound/outbound, transfer, 10DLC) | `telephony/*.md` (see `$d/INDEX.md`) |
| Model routers (LLM, image), spend limits, monitoring, HIPAA, self-hosting | `router-intro.md`, `llm.md`, `spend-limits.md`, `agent-monitoring.md`, `hipaa.md`, `self-hosting.md`, `self-hosting-local-models.md` |

## 3. Stream Agents CLI Workflow

Run `getstream <cmd> -h` for flags. Prefer CLI over hand-crafted HTTP calls:

```bash
# Auth, app link, credentials, and trial credit
getstream status                                   # check linked org/app
getstream init --guest                             # temporary guest app with $5 Agents credit (no login)
getstream login --reclaim                          # adopt guest app into a Stream account later
getstream init                                     # link directory to an existing/new Stream app
getstream env --target <web|vite|next|expo|ios|android|flutter>
getstream token <user_id> --ttl 2h                 # short-lived dev user JWT
getstream agents credit                            # check balance / claim $5 trial credit

# Agent folder lifecycle (agents/<name>/)
getstream agents init <name> --template text       # or --template voice (replace Acme template before sync)
getstream agents sync <name>                       # push local agent folder to Stream
getstream agents import <name>                     # pull remote dashboard edits back to local files
getstream agents test <name>                       # interactive or scripted live test
getstream agents simulate <name>                   # run simulations/*.yaml evals

# Tools, connectors, MCP, routers, and raw API
getstream agents tools                             # inspect tools granted to an agent
getstream agents connectors list                   # manage built-in & HTTP connectors
getstream agents mcp list                          # manage custom MCP servers
getstream agents routers init                      # manage model router configs
getstream agents api ListAgentConfigs              # call any Agents API operation directly
```

## 4. Non-Negotiable Rules & Common Pitfalls

- **The agent folder is the agent.** `getstream agents init` scaffolds an Acme placeholder template (`agent.yaml`, `instructions.md`, `guardrail.md`, `knowledge/`, `skills/`, `simulations/`). Replace template files before `getstream agents sync`.
- **No model keys or `STREAM_API_SECRET` in client apps.** Mint user JWTs on your server (`$d/auth.md`); one token works for Agents, Chat, and Video.
- **Connect clients directly to Stream's hosted router.** Never build a custom `/chat` HTTP proxy.
- **Declare every custom tool in `agent.yaml`.** Both `RunDispatch` worker tools and session-scoped / client tools (`SessionOptions.tools`, `useTool`) must be listed under `tools:` in `agent.yaml` and synced before opening a session.
- **Tool executor rule (`tool-calling-and-dispatch.md`):**
  - Use `RunDispatch` when direct client sessions need private server tools; prefer session-scoped tools when a backend opens sessions directly.
  - Client/device tools: no approval -> client executor with `displayTitle`; with `approval` -> keep default executor (client executor hides the approval card and hits the 30s timeout).
  - Server/connector tools show a step on the reply only when listed in `visible_tools` (via `getstream agents api PatchAgentConfig`) or held for approval/sign-in.
- **Go server SDK module:** `github.com/GetStream/stream-agents-go` (packages `client`, `stream`, `tools`, `acceleration`). Use `Incognito: true` on `SessionOptions` for stateless server turns.
- **Ask the session, never the channel.** Messages sent directly into Chat channel `agent:<session-id>` are never answered; always send via the session (`createResponse`).
- **One session state per conversation**, tied to screen lifecycle (`closeOnDispose: false` when resumable).
- **No composer during a voice call.** Typed turns during voice are not finished and block the next turn; switch between chat and call screens.
- **Generative UI needs both sides:** declare allowed components in `agent.yaml` (`ui:`) and register matching renderers in the client app.

## 5. Debug a Conversation via CLI

Conversations live in Chat channel `agent:<session-id>`. Inspect it before debugging UI code:

```bash
getstream api QueryChannels --request '{"filter_conditions":{"cid":"agent:<session-id>"},"message_limit":20}' \
  --jq '.channels[0].messages[] | {user: .user.id, text: (.text // "" | .[0:60]), attachments: [.attachments[]?.type], ui: ((.custom.ai_ui // .ai_ui) | if . then {format, status} else null end)}'
```

Tool steps appear as `ai_tool_call` attachments and generative UI as `ai_ui`. If the reply is missing here, debug the agent with `getstream agents test`.
