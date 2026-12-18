---
name: stream-agents
description: "Build, configure, debug, test, and deploy text, voice, and video AI agents with Stream Agents across all 12 SDKs (React, React Native, Swift/iOS, Kotlin/Android, Flutter, TypeScript/Node.js, Python, Go, Ruby, PHP, .NET, Rust) and the getstream CLI. Covers agent folders (agent.yaml, instructions, guardrails, knowledge, skills, simulations/evals), tool calling and RunDispatch workers, generative UI (A2UI/OpenUI), voice calls, telephony and SIP trunks, MCP and HTTP connectors, Slack/WhatsApp/SMS/iMessage channels, model routers, spend limits, HIPAA, and self-hosting."
license: See LICENSE in repository root
metadata:
  author: GetStream
---

# Stream Agents

**Official documentation is the source of truth.** Never write Stream Agents SDK code or `agent.yaml` keys from memory. Every AI assistant, support bot, copilot, or voice agent in an app is built on **Stream Agents** (never Chat SDK AI components or a custom `/chat` HTTP proxy).

## 1. Quickstart & Docs Lookup

Fetch the **single-SDK filtered archive** for the language you are writing (every page `<= 25 KB`; `search` is case-insensitive and auto-caches `<id>`). Use `--outline` and `--section` to read only the sections you need:

```bash
getstream docs agents/<sdk> --outline
getstream docs agents/<sdk> <page> --section "<heading>"
getstream docs search agents/<sdk> "<symbol or topic>" --limit 6
```

Slugs - **Client:** `react`, `react-native`, `swift`, `kotlin`, `flutter` | **Server:** `typescript`, `python`, `go`, `ruby`, `php`, `dotnet`, `rust`.

Read in order (skip `llms-full.txt` when local files exist):
1. `getstream docs search agents/<sdk> "<symbol>" --limit 6` - jump straight to the exact file/line (`< 20ms`).
2. `$d/<sdk>.md` - compact SDK hub (`< 7 KB`: install, auth, core snippet).
3. Only the specific page(s) your task needs (`$d/<page>.md`, or `$d/INDEX.md` if browsing):
   - Setup & config: `quickstart.md`, `creating-an-agent.md`, `auth.md`, `knowledge-and-skills.md`
   - Tools & evals: `tool-calling-and-dispatch.md`, `guardrails.md`, `simulations-and-evals.md`, `memory-and-persistence.md`, `harness-and-sandbox.md`
   - Client UI & state: `ui.md`, `voice-ui.md`, `theming-and-customization.md`, `generative-ui.md`, `state.md`, `state-models.md`, `state-integration.md`
   - Sessions & responses: `sessions.md`, `voice-sessions.md`, `session-history-and-forking.md`, `responses-create.md`, `responses-history-and-editing.md`
   - Integrations & ops: `connectors/*.md`, `omni-channel.md`, `telephony/*.md`, `router-intro.md`, `llm.md`, `spend-limits.md`, `agent-monitoring.md`, `hipaa.md`, `self-hosting.md`

- **Full-stack apps:** Run `getstream docs agents/<client>` and `getstream docs agents/<server>`.
- **CLI-only / agent-folder tasks:** Run `d=$(getstream docs agents/typescript)` (or `agents/go`) instead of unfiltered `getstream docs agents`.
- **Report doc gaps:** `getstream docs --feedback "<what was wrong or missing>"`.

## 2. Non-Negotiable Rules

1. **Agent folder, routers & connectors:** Replace the Acme placeholder files scaffolded by `getstream agents init` before `getstream agents sync`. Pass the agent name/directory (not a `.yaml` file) to `getstream agents simulate <name>`. Router and agent names must start with an alphanumeric character (no leading `_`). In `routers/<name>.yaml`, `data_policy` belongs under `tts`/`stt`/`sts` (not `llm` or root), and `agent.yaml`'s `llm` field takes a capability shortcut (e.g. `llm-fast`, `llm-smart`) or provider/model - not a router filename. In `connectors/{mcp,http}/<name>.yaml`, the folder sets the kind (no `kind` key, no hardcoded secrets - use `${ENV_VAR}`).
2. **Auth & transport:** Never embed `STREAM_API_SECRET` or model keys in clients; mint user JWTs on your server (`$d/auth.md`). Connect clients directly to Stream's hosted router - never a custom `/chat` proxy.
3. **Custom tools:** Declare every tool under `tools:` in `agent.yaml` and sync before opening a session.
   - **Server-side tools (default):** Implement once on your server and host via `RunDispatch` when web/mobile clients connect directly to Stream - never duplicate them across clients or wrap backend HTTP endpoints in client-side tools. Use `SessionOptions.tools` only for session-scoped server sessions.
   - **Client-side tools:** Only for device-only capabilities (location, camera, local app state).
4. **Go & Python server SDKs:**
   - **Go:** `github.com/GetStream/stream-agents-go` (`client`, `stream`, `tools`, `acceleration`); set `Incognito: true` on `SessionOptions` for stateless server turns.
   - **Python:** `stream-agents` (`from stream_agents.plugins import stream`); register async tools via `@client.tools.register()`, mint tokens via `client.create_user_token()`, run dispatch via `await client.run_dispatch()`, and put evals in `agents/<name>/simulations/*.yaml`.
5. **Sessions & UI:** Send via session (`createResponse`), never directly into Chat channel `agent:<session-id>`. Keep one session state per conversation (`closeOnDispose: false` when resumable). Never show a composer during a voice call. For Generative UI, keep client renderers in sync with `instructions.md` (note: `ui:` in `agent.yaml` is only supported by Go/JS SDK sync, not `getstream agents sync`).

## 3. CLI & Debugging

```bash
# Auth, app link & trial credit
getstream status                                   # linked org/app
getstream init --guest                             # temporary guest app ($5 Agents credit, no login)
getstream claim                                    # adopt guest app into a Stream account later
getstream init --new --region <slug>               # logged in: create & link a new app in one run
getstream env --target <web|vite|next|expo|ios|android|flutter>
getstream token <user_id> --ttl 2h                 # short-lived dev user JWT
getstream agents credit                            # check balance / claim $5 trial credit

# Agent folder lifecycle (agents/<name>/)
getstream agents init <name> --template text       # or --template voice
getstream agents sync <name>                       # push local agent folder to Stream
getstream agents import <name>                     # pull dashboard edits back to local files
getstream agents test <name>                       # interactive or scripted live test
getstream agents simulate <name>                   # run simulations/*.yaml evals

# Tools, connectors, MCP, routers & live conversation inspection
getstream agents tools
getstream agents connectors list
getstream agents connections list
getstream agents mcp list
getstream agents routers init
getstream agents api ListAgentConfigs
getstream api QueryChannels --request '{"filter_conditions":{"cid":"agent:<session-id>"},"message_limit":20}' \
  --jq '.channels[0].messages[] | {user: .user.id, text: (.text // "" | .[0:60]), attachments: [.attachments[]?.type], ui: ((.custom.ai_ui // .ai_ui) | if . then {format, status} else null end)}'
```

## 4. Specialized Workflows

- **Client UI platform guides (pair ONLY with your platform; skip Chat/Video/Feeds `SKILL.md`):**
  [React](sdks/react.md), [React Native](sdks/react-native.md), [Swift / iOS](sdks/swift.md), [Android](sdks/android.md), [Flutter](sdks/flutter.md).
