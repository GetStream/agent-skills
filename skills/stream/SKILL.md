---
name: stream
description:
  "Stream overview, CLI, and router for Chat, Video, Feeds, Moderation, and
  Agents. Use for any Stream task: building or integrating Stream into web, iOS,
  Android, React Native, Flutter, Unity, or Unreal apps, building voice or text
  AI agents with Stream Agents, querying Stream data, running getstream CLI
  commands, looking up Stream SDK docs, migrating (from Sendbird, Feeds v2 to
  v3, or a legacy server-side SDK to the generated one), or security-auditing an
  SDK or library. Routes to the right skill."
license: See LICENSE in repository root
metadata:
  author: GetStream
---

# Stream

## About Stream

Stream (getstream.io) provides APIs for:

- Agents: fast, sovereign voice, video, and text AI agents (open source).
- In-app chat.
- Video/audio calling edge network.
- Activity feeds at high scalability.
- Moderation: dashboard plus AI models (decision models, LLMs, classifiers, and moderation agents).

All products have SDKs for React, React Native, iOS (Swift), Android (Kotlin), Flutter, and server languages (plus Unity and Unreal for Chat/Video).

## CLI

Install or update the CLI:

```bash
curl -fsSL https://getstream.io/cli.sh | bash
getstream update
```

If the user has no Stream account or credentials yet, provision a temporary guest organization and app with $5 in Agents credit (no login required), and write its API key (and secret for server targets) into the project's env file:

```bash
getstream init --guest       # temporary guest org + app with $5 Agents credit; claim later with `getstream login --reclaim`
getstream env --target web   # writes STREAM_API_KEY + STREAM_API_SECRET to .env (see `getstream env -h` for vite, next, expo, ios, android, flutter)
```

For an iOS app on Stream Agents, `getstream init --sdk swift-ios --template text` (or `--template voice`), with `--guest` or in a linked project, writes a starter SwiftUI Xcode project in `ios/` that builds as written. Never hand-write a `project.pbxproj`; see stream-swift skill.

Tell the user when you use a guest app: `getstream init --guest` saves a one-time claim URL so they can adopt the app into their own Stream account later with `getstream login --reclaim`, keeping the same credentials and data.

For an existing Stream account:

```bash
getstream login   # opens dashboard for the user to sign in
getstream status  # confirm login and linked app
getstream init    # link this directory to an app
```

### Local docs (preferred over web fetches)

Always fetch docs through `getstream docs` first. Pass a **single-SDK id** so you only read the SDK you need:

```bash
getstream docs list                    # list available doc ids
d=$(getstream docs agents/react)       # single-SDK Stream Agents docs (also: react-native, swift, kotlin, flutter, typescript, python, go, ruby, php, dotnet, rust)
cat "$d/react.md"                      # start with the compact SDK hub (< 7 KB), then check "$d/INDEX.md"
```

Run `getstream docs --all` only when you need multiple products offline at once.

## Platform skills and rules

Route to the matching platform skill (install missing skills with `getstream skills`):

- `stream-agents` (**all Stream Agents tasks**: text, voice, and video AI agents across all 12 client and server SDKs, agent folders, tools/RunDispatch, guardrails, evals, connectors/MCP, telephony, routers, self-hosting, and `getstream agents` CLI)
- `stream-react` (React / Next.js), `stream-react-native` (React Native / Expo), `stream-swift` (iOS), `stream-android` (Kotlin / Compose), `stream-flutter`, `stream-unity`, `stream-unreal`
- `stream-feeds-migration` (Feeds v2 to v3), `stream-backend` (legacy server SDK migration), `stream-security-audit` (SDK/library security audit)
- `agents-docs-map.md` (shared Stream Agents docs map and rules; prefer `stream-agents` skill directly)

Don't edit generated source code (`Code generated`, `generated/`, `*.pb.*`, OpenAPI clients): change its source/config and regenerate, or extend it in a separate file.

## Product starter guides

### Agents / AI chat & voice

Refer to `stream-agents` skill directly (for client UI work, it routes straight to that platform's `stream-agents.md` without loading Chat/Video/Feeds sections). Documentation is the source of truth:

1. **Fetch single-SDK docs:** Run `d=$(getstream docs agents/<sdk>)`. Start with `$d/<sdk>.md` (compact SDK hub) and `$d/INDEX.md`.
2. **Backend & tools:** Mint user tokens on your server (`$d/auth.md`) and host private server tools via `RunDispatch` (for direct client sessions) or session-scoped `SessionOptions.tools` (for server-opened sessions). List every custom tool in a `tools:` group in `agent.yaml` and sync before opening a session.
3. **Client UI:** Connect directly to Stream's edge router with the Agents client SDK (never build a custom `/chat` HTTP proxy). Use `AgentSessionView` / `AgentSessionScreen` (`$d/ui.md`) for drop-in UI, or build bespoke designs directly on `AgentSessionState` (`$d/state.md`).
4. **Verify via CLI:** `getstream agents sync`, `getstream agents test`, `getstream agents simulate`, and `getstream agents credit`.

### In-App Chat (human to human)

Start by reading the tutorial for your platform via `getstream docs`. Client SDKs connect straight to Stream; backend SDKs mint user tokens.

### Moderation

Start from `$(getstream docs moderation)` (and `moderation/<sdk>` for server-side SDKs) to configure policies, classifiers, or moderation agents.

### Realtime Video/Audio

Start by reading the tutorial for your platform via `getstream docs`. Client SDKs connect straight to Stream; backend SDKs mint user tokens.

### Activity Feeds

Start by reading the tutorial for your platform via `getstream docs`. Client SDKs connect straight to Stream; backend SDKs mint user tokens.
