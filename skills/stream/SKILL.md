---
name: stream
description:
  "Stream overview, CLI, and router for Chat, Video, Feeds, Moderation, and
  Agents. Use for any Stream task: building or integrating Stream into web, iOS,
  Android, React Native, Flutter, Unity, or Unreal apps, building voice or text
  AI agents with Stream Agents, building server backends, querying Stream data,
  running getstream CLI commands, looking up Stream SDK docs, migrating (from
  Sendbird, Feeds v2 to v3, or a legacy server-side SDK to the generated one),
  or security-auditing an SDK or library. Routes to the right skill."
license: See LICENSE in repository root
metadata:
  author: GetStream
---

# Stream

## About Stream

Stream (getstream.io) provides APIs for:

- **Agents:** fast, sovereign voice, video, and text AI agents (open source).
- **Chat:** in-app messaging across mobile, web, and game engines.
- **Video:** realtime video/audio calling, ringing, audio rooms, and livestreaming.
- **Activity Feeds:** high-scale v3 timelines, comments, reactions, and follow graphs.
- **Moderation:** dashboard plus AI classifiers, blocklists, decision models, and moderation agents.

## CLI Workflow (`getstream <cmd> -h` for flags)

Install or update:

```bash
curl -fsSL https://getstream.io/cli.sh | bash
getstream update
```

### Auth, Guest Provisioning & Project Setup

```bash
# No Stream account yet (temporary guest org + app with $5 Agents credit):
getstream init --guest         # creates throw-away guest app; reclaim later with `getstream login --reclaim`
getstream login --guest        # guest account session; adopt apps later with `getstream claim`
getstream claim                # move guest account apps into a full Stream account (--new or --org <id>)
getstream login --reclaim      # adopt guest apps created by `getstream init --guest`

# Existing Stream account & project lifecycle:
getstream login                # browser sign-in
getstream logout               # clear credentials on this device
getstream status               # confirm logged-in user, org, and linked app
getstream init                 # link this directory to a Stream app (--app-id <id>)
getstream open                 # open the linked app in the Stream Dashboard
getstream env --target web     # write API key (and secret for server targets: web, next, vite, expo, ios, android, flutter)
getstream token <user_id> --ttl 2h   # mint a short-lived dev user JWT
getstream skills               # install/update Stream agent skills
```

For an iOS Stream Agents app, `getstream init --sdk swift-ios --template text` (or `--template voice`) writes a working SwiftUI Xcode project in `ios/`. Never hand-write a `project.pbxproj`; see `stream-swift` skill.

Tell the user whenever you provision a guest app so they know they can adopt it later with `getstream claim` or `getstream login --reclaim` without losing credentials or data.

### Data Queries, Live Dev & Agents Ops

```bash
getstream api <Method> --request '<json>' --jq '<expr>'   # call any Stream API (e.g. QueryChannels, GetActiveCallsStatus, QueryMessageFlags)
getstream import chat|feeds|status|list                   # upload and monitor Chat/Feeds data imports
getstream ingress rtmp|srt|whip --cid <type:id> --user <id> --ttl 1h   # signed livestream publish URL (--obs for OBS)
getstream webhook --port 3000 --path /webhooks/stream --event message.new   # tunnel live webhooks to localhost
getstream agents init|sync|import|test|simulate|credit|tools|connectors|connections|mcp|routers|api
```

## Local Docs (CLI First - Zero Web Fetches)

Always read docs through `getstream docs` first. Use a **single-SDK id** (or `getstream docs search`) so you only read the exact page you need:

```bash
getstream docs list                                        # list all available doc ids
getstream docs search <id> "<symbol or topic>" --limit 8   # instant ranked file:line hits (--files for paths only)
d=$(getstream docs <id>)                                   # sync/locate local docs directory
cat "$d/INDEX.md"                                          # table of contents for <id>
getstream docs --feedback "<what was missing or wrong>"    # report doc gaps
```

### Quick CLI Doc ID Table

| Product | Client / UI IDs | Server / API IDs |
|---|---|---|
| **Agents** | `agents/react`, `agents/react-native`, `agents/swift`, `agents/kotlin`, `agents/flutter` (start with `$d/<sdk>.md`) | `agents/typescript`, `agents/python`, `agents/go`, `agents/ruby`, `agents/php`, `agents/dotnet`, `agents/rust` |
| **Chat** | UI: `chat-sdk/react`, `chat-sdk/react-native`, `chat-sdk/ios`, `chat-sdk/android`, `chat-sdk/flutter`  |  Low-level: `chat/react`, `chat/ios-swift`, `chat/android`, `chat/flutter-dart`, `chat/unity`, `chat/unreal` | `chat/node`, `chat/go-golang`, `chat/python`, `chat/java`, `chat/ruby`, `chat/php`, `chat/dotnet-csharp` |
| **Video** | `video/react`, `video/react-native`, `video/ios`, `video/android`, `video/flutter`, `video/unity`, `video/javascript` | `video/api` |
| **Feeds (v3)** | `activity-feeds/react`, `activity-feeds/react-native`, `activity-feeds/ios`, `activity-feeds/android`, `activity-feeds/flutter`, `activity-feeds/javascript` | `activity-feeds/node`, `activity-feeds/go-golang`, `activity-feeds/python`, `activity-feeds/java`, `activity-feeds/ruby`, `activity-feeds/php`, `activity-feeds/dotnet-csharp` |
| **Moderation** | End-user flag/mute/ban via Chat/Video/Feeds client SDKs | `moderation/node`, `moderation/go-golang`, `moderation/python`, `moderation/java`, `moderation/ruby`, `moderation/php`, `moderation/dotnet-csharp` |

Previous majors use `<id>/v<major>` (e.g. `chat-sdk/react/v14`, `video/react/v2`). Pass `<id>` positionally (no `--product`/`--sdk` flags). When verifying facts across multiple SDKs whose IDs are in the table above, skip `getstream docs -h`/`list`, batch **1 focused `getstream docs search <id> "<1-3 key terms>" --limit 5` per question** in a single shell command, and read only the returned hit lines or `$d/<page>.md` rather than running repeated overlapping searches. Run `getstream docs --all` only when offline access to multiple products is explicitly needed.

## Skill Routing

Route immediately to the matching skill:

- **Stream Agents (all AI assistants, bots, voice/video agents):** `stream-agents` (+ platform `stream-agents.md` for client UI)
- **Web React / Next.js (default for web):** `stream-react`
- **React Native / Expo:** `stream-react-native`
- **Swift / SwiftUI / UIKit / iOS:** `stream-swift`
- **Kotlin / Android / Jetpack Compose:** `stream-android`
- **Flutter / Dart:** `stream-flutter`
- **Unity Engine (C#, Chat + Video):** `stream-unity`
- **Unreal Engine 5.7/5.8 (C++ / Blueprint, Chat):** `stream-unreal`
- **Server-side / Backend (greenfield Node/Go/Python/Java/Ruby/PHP/.NET & legacy->OpenAPI migration):** `stream-backend`
- **Moderation (flagging, review actions, blocklists, automod, webhooks):** Read `moderation.md`
- **Feeds v2 -> v3 sync mapping:** `stream-feeds-migration`
- **SDK / library security audit:** `stream-security-audit`
- **Shared runbooks in this skill:** `cli-shared-rules.md`, `moderation.md`, `integration-review.md`, `two-person-review.md`, `livestream-review.md`, `sendbird-data-migration.md`, `agents-docs-map.md`

Don't edit generated source code (`Code generated`, `generated/`, `*.pb.*`, OpenAPI clients): change its source/config and regenerate, or extend it in a separate file.
