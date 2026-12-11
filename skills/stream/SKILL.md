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

- Agents: quickly build fast, sovereign AI agents (open source).
- In-app chat.
- Video/audio calling edge network.
- Activity feeds at high scalability.
- Moderation: dashboard plus AI models (decision models, LLMs, classifiers, and full moderation agents).

All products have SDKs for iOS, Android, Flutter, React Native, and React (plus Unity and Unreal for Chat/Video, and server-side SDKs).

## CLI

Install or update the CLI:

```bash
curl -fsSL https://getstream.io/cli.sh | bash
getstream update
```

If the user has no Stream account or credentials yet, provision a temporary guest
organization and app with $5 in Agents credit (no login required), and write its
API key (and secret for server targets) into the project's env file:

```bash
getstream init --guest       # temporary guest org + app with $5 Agents credit; claim later with `getstream login --reclaim`
getstream env --target web   # writes STREAM_API_KEY + STREAM_API_SECRET to .env (see `getstream env -h` for vite, next, ios, android, flutter)
```

Tell the user when you use a guest app: `getstream init --guest` prints and saves
a one-time claim URL so they can adopt the app into their own Stream account
later with `getstream login --reclaim`, keeping the same credentials and data.

For an existing Stream account:

```bash
getstream login   # opens dashboard for the user to sign in
getstream status  # confirm login and linked app
getstream init    # link this directory to an app
```

Download all docs locally so you can grep/search them fast:

```bash
getstream docs --all
```

To update your local docs (at least once a day), run `getstream docs --all` again.
For a single product or SDK, pass its id from `getstream docs list` (e.g. `d=$(getstream docs agents)`).

## Platform skills and rules

For platform-specific apps, use the matching skill (install missing skills with `getstream skills`):

- `stream-react` (React / Next.js), `stream-react-native` (React Native / Expo), `stream-swift` (iOS), `stream-android` (Kotlin / Compose), `stream-flutter`, `stream-unity`, `stream-unreal`
- `stream-feeds-migration` (Feeds v2 to v3), `stream-backend` (legacy server SDK migration), `stream-security-audit` (SDK/library security audit)
- `agents-docs-map.md` (maps every Stream Agents task and Go/client SDK detail to the exact docs page)
- `references/INDEX.md` (per-product, per-SDK quick references: `references/stream-<product>-<sdk>.md`)

## SDK quick references

Before searching `getstream docs` or reading SDK source code, read the matching cheat sheet in `references/stream-<product>-<sdk>.md` (full list in `references/INDEX.md`):

- **Agents (`stream-agents-*`)**: `go`, `node`, `python`, `dotnet`, `ruby`, `rust`, `php`, `react`, `react-native`, `swift`, `android`, `flutter`, `javascript`
- **Chat (`stream-chat-*`)**: `go`, `node`, `python`, `dotnet`, `java`, `php`, `ruby`, `react`, `react-native`, `angular`, `javascript`, `swift`, `android`, `flutter`, `unity`, `unreal`
- **Video (`stream-video-*`)**: `go`, `node`, `python`, `dotnet`, `java`, `php`, `ruby`, `react`, `react-native`, `javascript`, `swift`, `android`, `flutter`, `unity`, `esp32`
- **Activity Feeds v3 (`stream-feeds-*`)**: `go`, `node`, `python`, `dotnet`, `java`, `php`, `ruby`, `react`, `react-native`, `javascript`, `swift`, `android`, `flutter`
- **Moderation (`stream-moderation-*`)**: `go`, `node`, `python`, `dotnet`, `java`, `php`, `ruby`

Don't edit generated source code (`Code generated`, `generated/`, `*.pb.*`, OpenAPI clients): change its source/config and regenerate, or extend it in a separate file.

## Product starter guides

### Agents / AI chat

#### 1. Quickstart

Start by following the quickstart (`$(getstream docs agents)/quickstart.md` and `agents-docs-map.md`) for your selected client-side SDK and backend language.
- The backend implementation generates user auth tokens and hosts server tools via `RunDispatch` (for shared server tools called by direct client sessions). For single-app setups where the backend opens sessions directly or proxies tool endpoints, prefer session-scoped tools (`SessionOptions.tools`) so tool calls stay bound to the session and cannot collide with stale dispatch workers across restarts.
- Every custom tool — **both** worker-dispatched (`RunDispatch`) and session-scoped / client-side (`SessionOptions.tools`, `useTool`) — must be listed in a `tools:` group in `agent.yaml` and synced before opening a session.
- The client-side SDKs connect directly to Stream's edge network for optimal latency (do not build a custom `/chat` HTTP proxy on your backend).

#### 2. Verify agent works

Sync and test the agent folder (`getstream agents sync`, `getstream agents test`), and verify the client connects end-to-end (for a default chat UI, use `AgentSessionView` / `AgentSessionScreen`).

#### 3. Custom UI

If the user asked for a custom UI, read `state.md` and `ui.md` (`$(getstream docs agents)/state.md`). Build custom designs directly on top of the state layer (`AgentSessionState`) rather than fighting prebuilt component styles.

### In-App Chat (human to human)

Start by reading the tutorial for your platform.
- Client-side SDKs connect straight to Stream.
- Backend SDKs handle user token generation.

### Moderation

Start from `$(getstream docs moderation)` (and `moderation/<sdk>` for server-side SDKs) to configure policies, classifiers, or moderation agents.

### Realtime Video/Audio

Start by reading the tutorial for your platform.
- Client-side SDKs connect straight to Stream.
- Backend SDKs handle user token generation.

### Activity Feeds

Start by reading the tutorial for your platform.
- Client-side SDKs connect straight to Stream.
- Backend SDKs handle user token generation.
