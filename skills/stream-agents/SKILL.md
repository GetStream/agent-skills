---
name: stream-agents
description: "Build, configure, debug, test, and deploy text, voice, and video AI agents with Stream Agents across all 12 SDKs (React, React Native, Swift/iOS, Kotlin/Android, Flutter, TypeScript/Node.js, Python, Go, Ruby, PHP, .NET, Rust) and the getstream CLI. Covers agent folders (agent.yaml, instructions, guardrails, knowledge, skills, simulations/evals), tool calling and RunDispatch workers, generative UI (A2UI/OpenUI), voice calls, telephony and SIP trunks, MCP and HTTP connectors, Slack/WhatsApp/SMS/iMessage channels, model routers, spend limits, HIPAA, and self-hosting."
license: See LICENSE in repository root
metadata:
  author: GetStream
---

# Stream Agents

**Official documentation is the source of truth.** Never write Stream Agents SDK code or `agent.yaml` keys from memory. Every AI assistant, support bot, copilot, or voice agent in an app is built on **Stream Agents** (never Chat SDK AI components or a custom `/chat` HTTP proxy).

## 1. Fast-Path Docs Lookup (Per-SDK CLI First)

Fetch the **single-SDK filtered archive** for the language you are writing (zero web fetches, every page <= 25 KB):

```bash
d=$(getstream docs agents/<sdk>)
getstream docs search agents/<sdk> "<symbol or topic>" --limit 6   # instant file+line jump
```

Slugs - **Client:** `react`, `react-native`, `swift`, `kotlin`, `flutter`  |  **Server:** `typescript`, `python`, `go`, `ruby`, `php`, `dotnet`, `rust`.

Read in order (skip `llms-full.txt` when local files exist):
1. **`getstream docs search agents/<sdk> "<symbol>"`** - jump straight to the exact file/line (`< 20ms`).
2. **`$d/<sdk>.md`** - compact SDK hub (`< 7 KB`: install, auth, core snippet).
3. Only the specific page(s) your task needs (`$d/<page>.md`, or `$d/INDEX.md` if browsing).

- **Client UI apps:** Pair with ONLY that platform's `stream-agents.md` (`stream-react`, `stream-react-native`, `stream-swift`, `stream-android`, or `stream-flutter`). **Skip the Chat/Video/Feeds `SKILL.md`** unless the task touches those products.
- **Full-stack (client + server) apps:** Run `getstream docs agents/<client>` and `getstream docs agents/<server>` (or web fallback `https://getstream.io/agents/docs/<client>-<server>/quickstart.md`).
- **CLI-only / agent-folder tasks:** Run `d=$(getstream docs agents/typescript)` (or `agents/go`) instead of unfiltered `getstream docs agents`.
- **Web fallback** (no CLI): `https://getstream.io/agents/docs/<sdk>.md` and `https://getstream.io/agents/docs/<sdk>/llms.txt`.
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
| Drop-in voice UI (`VoiceView` / `VoiceScreen`) | `voice-ui.md` |
| Theming, localization, component factory overrides | `theming-and-customization.md` |
| Generative UI (A2UI / OpenUI) | `generative-ui.md` |
| Custom UIs (`AgentSessionState`, `AIMessage`, `ToolCall`, `VoiceState`) | `state.md`, `state-models.md`, `state-integration.md` |
| Sessions (create, voice, history, search, fork, interrupt) | `sessions.md`, `voice-sessions.md`, `session-history-and-forking.md` |
| Responses API (multimodal input, edit, regenerate) | `responses-create.md`, `responses-history-and-editing.md` |
| Guardrails, evals, memory, sandbox | `guardrails.md`, `simulations-and-evals.md`, `memory-and-persistence.md`, `harness-and-sandbox.md` |
| Connectors (MCP, HTTP, OAuth), channels, telephony/SIP | `connectors/*.md`, `omni-channel.md`, `telephony/*.md` (see `$d/INDEX.md`) |
| Routers, spend limits, monitoring, HIPAA, self-hosting | `router-intro.md`, `llm.md`, `spend-limits.md`, `agent-monitoring.md`, `hipaa.md`, `self-hosting.md`, `self-hosting-local-models.md` |

## 3. CLI Workflow (`getstream <cmd> -h` for flags)

```bash
# Auth, app link, credentials, and trial credit
getstream status                                   # linked org/app
getstream init --guest                             # temporary guest app ($5 Agents credit, no login)
getstream claim                                    # adopt guest app into a Stream account later
getstream init                                     # link directory to an existing/new Stream app
getstream init --new --region <slug>               # logged in: create a new app and link the directory in one run
getstream env --target <web|vite|next|expo|ios|android|flutter>
getstream token <user_id> --ttl 2h                 # short-lived dev user JWT
getstream agents credit                            # check balance / claim $5 trial credit

# Agent folder lifecycle (agents/<name>/)
getstream agents init <name> --template text       # or --template voice (replace Acme template before sync)
getstream agents sync <name>                       # push local agent folder to Stream
getstream agents import <name>                     # pull dashboard edits back to local files
getstream agents test <name>                       # interactive or scripted live test
getstream agents simulate <name>                   # run simulations/*.yaml evals

# Tools, connectors, MCP, routers, and raw API
getstream agents tools                             # inspect tools granted to an agent
getstream agents connectors list                   # manage built-in & HTTP connectors
getstream agents connections list                  # manage user/app connector accounts
getstream agents mcp list                          # manage custom MCP servers
getstream agents routers init                      # manage model router configs
getstream agents api ListAgentConfigs              # call any Agents API operation directly
```

## 4. Non-Negotiable Rules & Debug

- **Agent folder:** Replace the Acme placeholder files scaffolded by `getstream agents init` before `getstream agents sync`.
- **Auth & transport:** Never embed `STREAM_API_SECRET` or model keys in clients; mint user JWTs on your server (`$d/auth.md`). Connect clients directly to Stream's hosted router - never a custom `/chat` proxy.
- **Custom tools:** List every tool in a `tools:` group in `agent.yaml` and sync before opening a session.
- **Server-side tools (default):** Implement tools like `lookup_order` once on the server. When web or mobile clients connect directly to Stream, host the tools with `RunDispatch`. Do not register them again in each client or add client tools that forward calls to HTTP endpoints. If the server opens the session itself, it can pass session-specific tools in `SessionOptions.tools`.
- **Client-side tools:** Only use these for functionality that genuinely requires access to the device, such as location, camera, or local application state.
- **Approvals:** For tools requiring user confirmation, declare `definitions:` under the `tools:` entry with `approval: { title: "..." }` (`title` is required; optional: `message`, `reason_argument`, `allow_title`, `decline_title`), or `require_approval: [<tool_or_glob>]` on a `connectors:` entry:
  ```yaml
  tools:
    - name: orders
      tools: [lookup_order, issue_refund]
      definitions:
        - name: issue_refund
          description: Issue a refund for an order.
          approval:
            title: Approve refund?
            message: Confirm issuing this refund.
  ```
  Client/device tools: no approval -> client executor + `displayTitle`; with `approval` -> keep default executor (client executor hides the prompt and hits the 30s timeout). Server/connector tools render a reply step only when listed in `visible_tools` (`getstream agents api PatchAgentConfig`) or held for approval/sign-in.
- **Go server SDK:** `github.com/GetStream/stream-agents-go` (`client`, `stream`, `tools`, `acceleration`); set `Incognito: true` on `SessionOptions` for stateless server turns.
- **Python server SDK:** `stream-agents` (`from stream_agents.plugins import stream`): register async tools via `@client.tools.register()`, mint tokens via `client.create_user_token()`, run dispatch via `await client.run_dispatch()`, and put evals in `agents/<name>/simulations/*.yaml` (check `$d/python.md` + `$d/simulations-and-evals.md` first - skip extra reads when those cover the task).
- **Sessions & UI:** Send via session (`createResponse`), never directly into Chat channel `agent:<session-id>`. Keep one session state per conversation (`closeOnDispose: false` when resumable). Never show a composer during a voice call. For Generative UI, keep `agent.yaml` (`ui:`) and client renderers in sync.

**Inspect a conversation before debugging UI code** (tool steps = `ai_tool_call`, generative UI = `ai_ui`; if missing here, run `getstream agents test`):

```bash
getstream api QueryChannels --request '{"filter_conditions":{"cid":"agent:<session-id>"},"message_limit":20}' \
  --jq '.channels[0].messages[] | {user: .user.id, text: (.text // "" | .[0:60]), attachments: [.attachments[]?.type], ui: ((.custom.ai_ui // .ai_ui) | if . then {format, status} else null end)}'
```
