---
name: stream
description: "Use for ALL Stream platform tasks: getstream CLI setup, authentication, tokens, API inspection, webhooks, RTMP/SRT/WHIP ingress, docs lookup, multi-product server backends, and routing to Stream Chat, Stream Video, Stream Activity Feeds, Stream Moderation, and Stream Agents skills."
license: See LICENSE in repository root
metadata:
  author: GetStream
---

# Stream Platform & CLI

**Official documentation is the source of truth.** Never guess Stream SDK APIs, package names, or CLI flags from memory. Fetch local docs via `getstream docs` before writing code.

## 1. Route to the Right Product Skill

Load ONLY what your task needs:

| Product / Task | Load | Scope |
|---|---|---|
| Messaging, channels, threads, reactions, Sendbird migration, legacy `stream-chat-*` server migration | **`stream-chat`** | 7 client SDKs (React, RN, Swift, Android, Flutter, Unity, Unreal) + 7 server SDKs |
| Video/audio calls, livestreams, audio rooms, screen share, CallKit/VoIP ringing, recording, integration reviews | **`stream-video`** | 6 client SDKs (React, RN, Swift, Android, Flutter, Unity) + 7 server SDKs |
| Social feeds, timelines, follows, reactions, comments, Feeds v2 -> v3 migration | **`stream-feeds`** | 5 client SDKs (React, RN, Swift, Android, Flutter) + 7 server SDKs |
| Content moderation, automod, blocklists, flagging, review queues, signed moderation webhooks | **`stream-moderation`** | 7 server SDKs + CLI inspection + raw-body HMAC webhook verification |
| AI assistants, voice/video/text agents, tool calling, `agent.yaml`, evals, connectors | **`stream-agents`** | All 12 SDKs + `getstream agents` CLI |
| Pure server-side backend (single or multi-product, e.g. Video + Feeds) | Read **ONLY** [`backend-sdks.md`](backend-sdks.md) | All 7 server languages (`node`, `go`, `python`, `java`, `ruby`, `php`, `dotnet`) - skip client product `SKILL.md` files unless building client UI |

Read [`cli-shared-rules.md`](cli-shared-rules.md) before any app-wide `getstream api` write. For React Native / Expo simulator verification traps, read [`simulator-verification.md`](simulator-verification.md).

## 2. Fast-Path CLI Documentation (`getstream docs`)

Never fetch `getstream.io` over HTTP/curl when `getstream` is installed. `<id>` is ALWAYS a positional argument; `search` is case-insensitive and auto-caches `<id>`. Read only the section and language you need instead of opening entire multi-language files (such as 60-120 KB `video/api/calls.md` or `platform/webhooks.md`):

```bash
getstream docs list                                            # list all available doc IDs
getstream docs <id> --outline                                  # list pages & headings (~1-2 KB)
getstream docs <id> <page> --section "<heading>" --lang <lang> # read only your section + language
getstream docs search <id> "<query>" --limit 6                 # instant file+line search (<25ms, auto-caches)
d=$(getstream docs <id>)                                       # local cache dir path if needed
```

**Read budget:** Prefer `getstream docs <id> <page> --section "<heading>" --lang <lang>` (or `getstream docs search <id> "<symbol>" --limit 6` -> `--section`) over reading whole `.md` files. Run 1 targeted search per product instead of chaining repeated searches.

Exact `<id>` values:
- **Platform (webhooks, auth, tokens):** `platform` (`getstream docs platform webhooks.md --section "Verifying" --lang <lang>` for signature verification)
- **Chat Client:** `chat-sdk/react`, `chat-sdk/react-native`, `chat-sdk/ios`, `chat-sdk/android`, `chat-sdk/flutter`, `chat/unity`, `chat/unreal` (append `/v<major>` when pinning a major)
- **Chat Server:** `chat/javascript`, `chat/go-golang`, `chat/python`, `chat/java`, `chat/ruby`, `chat/php`, `chat/dotnet-csharp`
- **Video Client:** `video/react`, `video/react-native`, `video/ios`, `video/android`, `video/flutter`, `video/unity`
- **Video Server:** `video/api` (`getstream docs video/api calls.md --lang <lang>` covers server-side call creation/members/tokens)
- **Feeds Client:** `activity-feeds/react`, `activity-feeds/react-native`, `activity-feeds/ios`, `activity-feeds/android`, `activity-feeds/flutter`
- **Feeds Server:** `activity-feeds/node`, `activity-feeds/go`, `activity-feeds/python`, `activity-feeds/java`, `activity-feeds/ruby`, `activity-feeds/php`, `activity-feeds/dotnet`
- **Moderation Server:** `moderation/node`, `moderation/go-golang`, `moderation/python`, `moderation/java`, `moderation/ruby`, `moderation/php`, `moderation/dotnet-csharp`
- **Agents (all 12 SDKs):** `agents/<sdk>` (`react`, `react-native`, `swift`, `kotlin`, `flutter`, `typescript`, `python`, `go`, `ruby`, `php`, `dotnet`, `rust`)

Report broken or missing docs with `getstream docs --feedback "<what was wrong or missing>"`.

## 3. Stream CLI Reference (`getstream`)

Install if missing: `curl -fsSL https://getstream.io/cli.sh | bash` (or `npm i -g @stream-io/cli`, `brew install getstream/tap/getstream`). Run `getstream <cmd> -h` before guessing flags.

### Auth, App Setup & Credentials
```bash
getstream status                                      # current user, org, linked app & environment
getstream login                                       # browser PKCE login
getstream logout                                      # clear local auth
getstream init                                        # link directory to an existing/new Stream app
getstream init --guest                                # temporary guest app (no account needed)
getstream init --new --region <slug>                  # logged in: create & link a new app in one step
getstream claim                                       # claim a guest app into a Stream account
getstream open                                        # open linked app in Stream Dashboard
getstream env --target <web|vite|next|expo|ios|android|flutter|node>
getstream token <user_id> --ttl 2h                    # mint a dev user JWT (units: s/m/h/d)
getstream skills                                      # install/update Stream agent skills
getstream update                                      # self-update the getstream CLI
```

### Live API, Webhooks, Ingress, Import & Agents
```bash
getstream api <Operation> --request '<json>'          # call any Stream REST API operation directly
getstream api <Operation> --help                      # inspect request schema for an operation
getstream webhook --port 3000 --path /webhooks/stream # forward live signed webhooks to localhost
getstream ingress rtmp|srt|whip                       # test livestream ingest endpoints
getstream import                                      # import data (e.g. Sendbird export)
getstream agents init|sync|import|test|simulate       # Stream Agents folder lifecycle
```

Use `--jq '<expr>'` on `getstream api` to filter JSON output cleanly.

## 4. Universal Non-Negotiable Rules

1. **Secrets stay server-side:** Never put `STREAM_API_SECRET` in browser, mobile, or game clients. Mint user JWTs on your backend (or `getstream token` for local demos only).
2. **One client per app session:** Initialize Stream clients once at the app shell / DI root, never inside per-screen components or render loops.
3. **App-wide writes require confirmation:** Before mutating app settings (channel types, feed groups, moderation configs, `UpdateApp`), run `getstream status`, name the linked app, and confirm with the user (see [`cli-shared-rules.md`](cli-shared-rules.md)).
4. **Never guess symbols:** Verify every SDK class, method, and payload shape in `getstream docs <id>` before writing code.
