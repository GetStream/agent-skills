---
name: stream-backend
description: "Build greenfield server-side Stream backends (Node.js/TypeScript, Go, Python, Ruby, PHP, Java, .NET) for Chat, Video, Feeds v3, and Moderation, OR migrate an existing server integration from a legacy hand-written SDK (stream-chat-go, stream-chat-python, stream-chat-java, stream-chat-ruby, stream-chat-php, stream-chat-net) to the generated OpenAPI SDK. Triggers on Node/Go/Python/Java/Ruby/PHP/.NET server SDKs, @stream-io/node-sdk, getstream-go, getstream, stream-sdk-java, token minting, server-side channels/calls/feeds/moderation, and legacy backend SDK migration. NOT for client / frontend SDKs (use stream-react, stream-react-native, stream-swift, stream-android, stream-flutter, stream-unity, stream-unreal)."
license: See LICENSE in repository root
compatibility: Server-side projects in Node.js, Go, Python, Ruby, PHP, Java, or .NET. Uses `getstream docs` for live single-SDK reference docs; no live Stream account required for local code migration.
metadata:
  author: GetStream
---

# Stream Backend - Server SDKs & Legacy Migration

Covers **both** (1) **greenfield server-side Stream integrations** (tokens, Chat, Video, Activity Feeds v3, Moderation) across Node.js, Go, Python, Java, Ruby, PHP, and .NET, and (2) **assisted migration** from legacy hand-written `stream-chat-*` SDKs to the generated OpenAPI SDKs.

For **Stream Agents** server workers (`RunDispatch`, sessions, evals), route to `stream-agents` skill (`getstream docs agents/<sdk>`).

---

## Step 0: Classify Mode & Language

1. **Client vs Server:** If the task is a client UI SDK (React, RN, Swift, Android, Flutter, Unity, Unreal), route to that platform skill.
2. **Mode:**
   - **Mode A - Build / Integrate (greenfield or adding server endpoints):** Follow **Greenfield Backend Workflow** below using `getstream docs`.
   - **Mode B - Migrate legacy SDK (`stream-chat-go`, `stream-chat`, `stream-chat-java`, `stream-chat-ruby`, `stream-chat-php`, `stream-chat-net`):** Follow **Migration Workflow** (`migrate.md` + language file + `references/operations.md` + `getstream docs`).

### Server SDK & CLI Docs Map (Always Pass Exact IDs)

| Language | Generated / Current SDK | Legacy SDK (Migrate From) | Chat CLI Docs | Video / Feeds / Mod CLI Docs | Migration Notes |
|---|---|---|---|---|---|
| Node.js / TS | `@stream-io/node-sdk` (`StreamClient`) | `stream-chat` | `chat/node` | `video/api`, `activity-feeds/node`, `moderation/node` | n/a |
| Go | `github.com/GetStream/getstream-go` | `stream-chat-go` | `chat/go-golang` | `video/api`, `activity-feeds/go-golang`, `moderation/go-golang` | [`references/go.md`](references/go.md) |
| Python | `getstream` (`from getstream import Stream`) | `stream-chat` | `chat/python` | `video/api`, `activity-feeds/python`, `moderation/python` | [`references/python.md`](references/python.md) |
| Java | `io.getstream:stream-sdk-java` | `stream-chat-java` | `chat/java` | `video/api`, `activity-feeds/java`, `moderation/java` | [`references/java.md`](references/java.md) |
| Ruby | `getstream-ruby` | `stream-chat-ruby` | `chat/ruby` | `video/api`, `activity-feeds/ruby`, `moderation/ruby` | [`references/ruby.md`](references/ruby.md) |
| PHP | `getstream/getstream-php` | `get-stream/stream-chat` | `chat/php` | `video/api`, `activity-feeds/php`, `moderation/php` | [`references/php.md`](references/php.md) |
| .NET | `GetStream` (`getstream-net`) | `stream-chat-net` | `chat/dotnet-csharp` | `video/api`, `activity-feeds/dotnet-csharp`, `moderation/dotnet-csharp` | [`references/net.md`](references/net.md) |

---

## Mode A: Greenfield Backend Workflow (Fast Path)

1. **Fetch exact single-SDK docs via CLI (never guess APIs or sub-paths):**
   ```bash
   d=$(getstream docs chat/node)                      # pick exact ID from table above
   cat "$d/INDEX.md"
   getstream docs search chat/node "generateUserToken" --limit 6
   ```
   For multi-product backends (e.g. Node `@stream-io/node-sdk` doing Tokens + Chat + Video + Feeds), fetch ONLY the 1-2 needed product doc sets (`chat/node`, `video/api`, `activity-feeds/node`, `moderation/node`) and read targeted pages from `$d/INDEX.md` (not whole directories).
2. **Credentials:** Read `STREAM_API_KEY` and `STREAM_API_SECRET` strictly from environment variables (`getstream env --target web` writes `.env` and gitignores it). Never hardcode secrets or return `STREAM_API_SECRET` to clients.
3. **Node.js (`@stream-io/node-sdk`) quick check:**
   - Initialize `new StreamClient(apiKey, apiSecret)` (do NOT mix legacy `stream-chat` in greenfield multi-product servers).
   - Mint short-lived user JWTs with `client.generateUserToken({ user_id, validity_in_seconds })`.
   - Upsert users with `client.upsertUsers([...])`, create calls via `client.video.call(type, id).getOrCreate(...)`, create channels via `client.chat.channel(...)` or `getOrCreate`, add Feeds v3 activities via `client.feeds...` (confirm exact signatures in `$d/`).
   - For Moderation (flagging, review actions, blocklists, HMAC `verifyWebhook`), also read `stream` skill's `moderation.md`.

---

## Mode B: Legacy-to-OpenAPI Migration Workflow

This is an **assisted migration** where preserving exact runtime behavior comes first and a human reviews the result before shipping.

1. **Read ONLY what matches this repo's language** (keep context lean):
   - [`migrate.md`](migrate.md) - workflow and non-negotiable rules.
   - The ONE language file from the table above (`references/go.md`, `python.md`, `java.md`, `ruby.md`, `php.md`, or `net.md`).
   - Confirm exact generated signatures via `getstream docs <chat-id>` from the table above (e.g. `getstream docs chat/java`, `chat/go-golang`, `chat/python`) or the installed SDK source.
   - Only **grep** [`references/operations.md`](references/operations.md) for a specific legacy method name when its generated replacement is not already covered by `references/<lang>.md` or `getstream docs <chat-id>` (never read the whole file up front).
2. **Verify every call site:** Never migrate a call to a guessed typed method. Keep legacy behavior via lower-level request helpers and flag it for human review whenever equivalence is unverified (`migrate.md` M3).
3. **Scope note:** Legacy `stream-chat-*` migrations cover Chat + chat-era moderation. Feeds v2 -> v3 uses `stream-feeds-migration` skill. Data migration is separate (`getstream import`).
