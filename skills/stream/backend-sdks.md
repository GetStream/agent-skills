# Stream Server SDKs Quick Reference

All Stream products (Chat, Video, Activity Feeds v3, Moderation) share **one unified OpenAPI server SDK per language** (Stream Agents uses its dedicated `stream-agents` server SDKs - see `stream-agents`). Never install deprecated legacy `stream-chat-*` packages for greenfield projects.

**For pure server-side backends (single or multi-product like Video + Feeds), this file + targeted `getstream docs` lookups is sufficient - skip client-focused `stream-video` / `stream-feeds` `SKILL.md` files.**

## 1. Exact Packages, Client Init & CLI Docs

| Language | Unified Server SDK Package | Client Init Pattern | CLI Doc IDs |
|---|---|---|---|
| **Node / TS** | `@stream-io/node-sdk` | `new StreamClient(apiKey, apiSecret)` (`client.video`, `client.feeds`, `client.moderation`, `client.chat`) | `chat/javascript`, `video/api`, `activity-feeds/node`, `moderation/node` |
| **Go** | `github.com/GetStream/getstream-go/v8` (verify current `/vN` in `$d/_index.md`) | `getstream.NewClient(apiKey, apiSecret)` returns `*getstream.Stream` (not `*getstream.Client`), `*getstream.StreamResponse[T]`; wrap `*string`/`*bool` struct fields (incl. `ChannelMemberRequest.UserID`, `MessageRequest.UserID`, `CreatedByID`) with `getstream.PtrTo(...)` | `chat/go-golang`, `video/api`, `activity-feeds/go`, `moderation/go-golang` |
| **Python** | `getstream` | `Stream(api_key=..., api_secret=...)` or `Stream.from_env()` | `chat/python`, `video/api`, `activity-feeds/python`, `moderation/python` |
| **Java** | `io.getstream:stream-sdk-java` | `new StreamSDKClient(apiKey, apiSecret)` (`io.getstream.services.framework.StreamSDKClient`, not `Stream`) | `chat/java`, `video/api`, `activity-feeds/java`, `moderation/java` |
| **Ruby** | `getstream-ruby` (`require 'getstream_ruby'`) | `GetStream::Ruby.client` / `Client.new` (check `$d` for `video`, `feeds`, `moderation`) | `chat/ruby`, `video/api`, `activity-feeds/ruby`, `moderation/ruby` |
| **PHP** | `getstream/getstream-php` (vendor is `getstream`, not `get-stream`) | `(new ClientBuilder())->apiKey($k)->apiSecret($s)->build*Client()` (`GetStream\FeedsV3Client` for Feeds, not `FeedsClient`) | `chat/php`, `video/api`, `activity-feeds/php`, `moderation/php` |
| **.NET / C#** | `getstream-net` (`using GetStream;`) | `ClientBuilder.FromEnv()` (or `new ClientBuilder().ApiKey(k).ApiSecret(s)`) -> `.Build()` (`StreamClient` for `UpdateUsersAsync`/`CreateUserToken`), `.BuildChatClient()`, `.BuildVideoClient()`, `.BuildFeedsClient()` (`FeedsV3Client`, not `FeedsClient`), `.BuildModerationClient()` | `chat/dotnet-csharp`, `video/api`, `activity-feeds/dotnet`, `moderation/dotnet-csharp` |

## 2. Fast Docs Lookup (Keep to 2-4 Selective Calls Total)

Never read full 60-120 KB multi-language pages when you only need one language or section. Filter directly with `--lang` and `--section`:
- **Client init & tokens:** `getstream docs chat/<id> _index.md --lang <lang>` (or 1 search `getstream docs search chat/<id> "token" --limit 5`)
- **Video server calls:** `getstream docs video/api calls.md --lang <lang>` (cuts 59 KB down to ~7 KB for your language, covering `GetOrCreate`, members, and call tokens)
- **Feeds v3 server activities & follows:** `getstream docs activity-feeds/<lang> feeds.md --outline` or `--section "<heading>"` (plus `activities.md`)
- **Webhooks verification:** `getstream docs platform webhooks.md --section "Verifying and Parsing Events" --lang <lang>` (cuts 120 KB down to ~2 KB with your SDK's exact verifier and raw-body HMAC rules)

## 3. Core Cross-Product Server Patterns

1. **Minting user JWTs (one user token works across Chat, Video, Feeds, Moderation):**
   - Always read `STREAM_API_KEY` and `STREAM_API_SECRET` from environment variables (never hardcode secrets).
   - Always pass an explicit expiration/TTL (`validity_in_seconds` / `WithExpiration` / `expiration`) rather than permanent tokens in production.
2. **Upserting users first:**
   - Upsert users (`upsertUsers` / `UpdateUsers`) with `id`, `name`, `role` before adding them to channels, video calls, or creating feed activities.
3. **Multi-product backends (Video + Feeds, Chat + Moderation, etc.):**
   - Initialize your SDK client(s) once at server startup (singleton / DI). In Node/Go/Python/Java/Ruby, reuse one client across `.video`, `.feeds`, `.chat`, `.moderation`. In PHP and .NET, construct the needed product clients once from a shared `ClientBuilder`.
   - For Video + Feeds apps: create/get the call (`video/api` -> `calls.md`), upsert users, mint one shared user JWT, and post/query activities + follow feeds (`activity-feeds/<lang>` -> `feeds.md` + `activities.md`).
4. **Webhook signature verification:**
   - Verify the `x-signature` header using HMAC-SHA256 over the **raw unparsed request body bytes** with `STREAM_API_SECRET` and constant-time comparison BEFORE parsing JSON. Never verify against re-serialized JSON.
5. **Legacy `stream-chat-*` migrations:**
   - Never mix legacy `stream-chat-*` imports with the unified OpenAPI SDK. For migrations, follow `stream-chat` -> `migrations/legacy-backend.md`.
