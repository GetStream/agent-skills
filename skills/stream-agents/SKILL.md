---
name: stream-agents
description: "Build, configure, debug, test, and deploy text, voice, and video AI agents with Stream Agents across all 12 SDKs (React, React Native, Swift/iOS, Kotlin/Android, Flutter, TypeScript/Node.js, Python, Go, Ruby, PHP, .NET, Rust) and the getstream CLI. Covers agent folders (agent.yaml, instructions, guardrails, knowledge, skills, simulations/evals), tool calling and dispatch workers, generative UI (A2UI/OpenUI), voice calls, telephony and SIP trunks, MCP and HTTP connectors, Slack/WhatsApp/SMS/iMessage channels, model routers, spend limits, HIPAA, and self-hosting."
license: See LICENSE in repository root
metadata:
  author: GetStream
---

# Stream Agents

**Official documentation is the source of truth.** Never write Stream Agents SDK code or `agent.yaml` keys from memory. Every AI assistant, support bot, copilot, or voice agent in an app is built on **Stream Agents** (never Chat SDK AI components or a custom `/chat` HTTP proxy).

## 1. Quickstart & Docs Lookup

Each `agents/<sdk>` docs set holds one SDK (every page is at most 25 KB). Read your SDK's hub page first (install, auth, core snippet), write the code from it, then verify what it does not show in ONE search:

```bash
cat "$(getstream docs agents/<sdk> <sdk>.md)"                # hub page, named after the slug
getstream docs agents/<sdk> <page> --section "<heading>"     # sections of another page (repeat --section)
getstream docs search agents/<sdk> "<A> <B> <C>" --limit 6   # several symbols, one call
```

Slugs - **Client:** `react`, `react-native`, `swift`, `kotlin`, `flutter` | **Server:** `typescript`, `python`, `go`, `ruby`, `php`, `dotnet`, `rust`.

Other pages by topic (`getstream docs agents/<sdk> --outline` lists them; skip `llms-full.txt`):
- Setup & config: `quickstart.md`, `creating-an-agent.md`, `auth.md`, `knowledge-and-skills.md`
- Tools & evals: `tool-calling-and-dispatch.md`, `guardrails.md`, `simulations-and-evals.md`, `memory-and-persistence.md`, `harness-and-sandbox.md`
- Client UI & state: `ui.md`, `voice-ui.md`, `theming-and-customization.md`, `generative-ui.md`, `state.md`, `state-models.md`, `state-integration.md`
- Sessions & responses: `sessions.md`, `voice-sessions.md`, `session-history-and-forking.md`, `responses-create.md`, `responses-history-and-editing.md`
- Integrations & ops: `connectors/*.md`, `omni-channel.md`, `telephony/*.md`, `router-intro.md`, `llm.md`, `spend-limits.md`, `agent-monitoring.md`, `hipaa.md`, `self-hosting.md`

- **Full-stack apps:** Read the hub page of `agents/<client>` and of `agents/<server>`.
- **CLI-only / agent-folder tasks:** Use `agents/typescript` (or `agents/go`), never unfiltered `agents`.
- **Report doc gaps:** `getstream docs --feedback "<what was wrong or missing>"`.

## 2. Non-Negotiable Rules

1. **Agent folder, routers and connectors:** Replace the Acme placeholder files scaffolded by `getstream agents init` before `getstream agents sync`. Pass the agent name or directory (not a `.yaml` file) to `getstream agents simulate <name>`. Router and agent names start with an alphanumeric character (no leading underscore). In a router file (`routers/<name>.yaml`) the data policy belongs under a speech section (text to speech, speech to text, speech to speech), not under the LLM section or at the root; the LLM field of `agent.yaml` takes a capability shortcut or a provider and model, not a router filename (`router-intro.md`, `llm.md`). In a connector file (`connectors/mcp/<name>.yaml`, `connectors/http/<name>.yaml`) the folder sets the kind, so the file has no kind key, and a secret is a reference to an environment variable, never a literal (`connectors.md`).
2. **Auth & transport:** Never embed `STREAM_API_SECRET` or model keys in clients; mint user JWTs on your server (`auth.md`). Connect clients directly to Stream's hosted router - never a custom `/chat` proxy.
3. **Custom tools:** Declare every tool in `agent.yaml` and sync before opening a session (`tool-calling-and-dispatch.md`).
   - **Server-side tools (default):** Implement them once on your server and host them with the SDK's dispatch runner when web and mobile clients connect directly to Stream - never duplicate them across clients or wrap backend HTTP endpoints in client-side tools. Session-scoped tools are for server sessions only (`--section "Where tools run"`).
   - **Client-side tools:** Only for device-only capabilities such as location, camera or local app state (`--section "Client-side tools"`).
4. **Go and Python server SDKs:** The hub page (`go.md`, `python.md`) gives the package, the import paths and each call; never write them from memory.
   - **Go:** `github.com/GetStream/stream-agents-go`. A stateless server turn uses an incognito session (`sessions.md --section "Models, cost tags and incognito"`).
   - **Python:** `stream-agents`. Tools are async functions registered on the client and served by its dispatch runner (`python.md --section "Tools for your agent"`). When you mint a user token, write each option as a keyword argument: unpacking a dictionary of options fails type checks. Evals live in the agent folder's `simulations/` directory (`simulations-and-evals.md`).
5. **Sessions and UI:** Send through the session, never directly into its Chat channel (`agent:<session-id>`). Keep one session state per conversation, and keep it open on dispose when the conversation is resumable (`state.md`). Never show a composer during a voice call. For Generative UI, keep client renderers in sync with `instructions.md`; the UI section of `agent.yaml` is applied by the Go and JS SDK sync only, not by `getstream agents sync` (`generative-ui.md --section "Describe the UI in agent.yaml"`).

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
