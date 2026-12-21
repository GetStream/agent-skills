# Stream Server SDKs Quick Reference

All Stream products (Chat, Video, Activity Feeds v3, Moderation) share **one unified OpenAPI server SDK per language** (Stream Agents uses its dedicated `stream-agents` server SDKs - see `stream-agents`). Never install deprecated legacy `stream-chat-*` packages for greenfield projects.

**For pure server-side backends (single or multi-product like Video + Feeds), this file + targeted `getstream docs` lookups is sufficient - skip client-focused `stream-video` / `stream-feeds` `SKILL.md` files.**

## 1. Packages, Client & CLI Docs

| Language | Unified Server SDK Package | CLI Doc IDs |
|---|---|---|
| **Node / TS** | `@stream-io/node-sdk` | `chat/node`, `video/api`, `activity-feeds/node`, `moderation/node` |
| **Go** | `github.com/GetStream/getstream-go/v8` (verify the current major in `_index.md`) | `chat/go-golang`, `video/api`, `activity-feeds/go`, `moderation/go-golang` |
| **Python** | `getstream` | `chat/python`, `video/api`, `activity-feeds/python`, `moderation/python` |
| **Java** | `io.getstream:stream-sdk-java` | `chat/java`, `video/api`, `activity-feeds/java`, `moderation/java` |
| **Ruby** | `getstream-ruby` | `chat/ruby`, `video/api`, `activity-feeds/ruby`, `moderation/ruby` |
| **PHP** | `getstream/getstream-php` (the vendor has no hyphen) | `chat/php`, `video/api`, `activity-feeds/php`, `moderation/php` |
| **.NET / C#** | `getstream-net` | `chat/dotnet-csharp`, `video/api`, `activity-feeds/dotnet`, `moderation/dotnet-csharp` |

**Client construction:** Copy the import and the constructor from your product's start page (section 2). Five SDKs reach every product from one client; PHP and .NET build a client per product from one shared builder, and each product's start page shows its builder call. A constructor's name is not always the type's name: when a field, a parameter or a return value needs a type the start page does not show, it is in the table of `getstream docs platform backend-sdks.md --section "Creating a client" --lang <lang>`. In Go, optional request fields are pointers, set with the SDK's pointer helper, as the start page's first calls do.

## 2. Docs Lookup: Start Page First, Then One Search

Read the start page of each product you use (doc IDs in the table above), write the code from it, then verify what it does not show in ONE search. The Chat start page of your language also holds what every product shares: the client from the environment, user tokens with an expiration, the user upsert, how to read a response, and the error class. For most backends those pages and the one search are all the reading there is. Never look a version up in a registry (`npm view`, `go list -m -versions`, `cargo search`, Packagist, Maven): run the page's install command (`go get <module>@latest`, `composer require <package>`, `npm install <package>`), which writes the current version into the manifest. `--lang` prints one language of a multi-language page:

```bash
getstream docs chat/<id> _index.md --lang <lang>                   # install, client, user tokens, first API call (5-16 KB)
getstream docs video/api _index.md --lang <lang>                   # install, client, user tokens, create a call, members (11-14 KB)
getstream docs activity-feeds/<id> installation.md --lang <lang>   # install and client (4 KB); then _index.md, the quick start
getstream docs moderation/<id> _index.md --lang <lang>             # install, client, policy, check, response (7-8 KB)
getstream docs search <id> "<A> <B> <C>" --limit 6                 # several symbols in one call, never one search per symbol
```

Open another page only for an API the task names that the start pages do not show, by section; never read a 60-150 KB multi-language page whole:
- **Video server calls:** `getstream docs video/api calls.md --section "<heading>" --lang <lang>` (`"Creating calls"`, `"Manage call members"`, `"Query calls"`: 1-8 KB each; `--lang` alone is still 23-31 KB).
- **Feeds v3 feeds, activities & follows:** `getstream docs activity-feeds/<id> feeds.md --section "<heading>"` (also `activities.md`, `follows.md`; 25-32 KB pages).
- **Response types:** Every call returns its result inside a response wrapper, as the start page shows for your language. A result type is named after the API operation, which is not always the method's name: flag, ban and follow are the common surprises. When you declare one that no page you read shows: `getstream docs platform backend-sdks.md --section "Responses"`.
- **Error types** other than the one on the start page: `getstream docs platform error-handling.md --section "Class names per SDK"`.
- **Webhooks verification:** `getstream docs platform webhooks.md --section "Verifying and Parsing Events" --lang <lang>` (8-10 KB of a 148 KB page: your SDK's exact verifier and the raw-body HMAC rules)

## 3. Core Cross-Product Server Patterns

1. **Minting user JWTs (one user token works across Chat, Video, Feeds, Moderation):**
   - Always read `STREAM_API_KEY` and `STREAM_API_SECRET` from environment variables (never hardcode secrets).
   - Always pass an explicit expiration rather than minting permanent tokens in production, as the start page's token sample does (more: `platform authentication.md`, section `"Generating Tokens"`).
2. **Upserting users first:**
   - Upsert users with their id, name and role before adding them to channels or video calls, or creating feed activities for them, as the start page's first call does (more: `platform users.md`, section `"Creating users"`).
3. **Multi-product backends (Video + Feeds, Chat + Moderation, etc.):**
   - Initialize your SDK client(s) once at server startup (singleton / DI). In Node, Go, Python, Java and Ruby, reuse one client across the product namespaces. In PHP and .NET, build the product clients you need once from one shared builder.
   - For Video + Feeds apps: create/get the call (`video/api` -> `calls.md`), upsert users, mint one shared user JWT, and post/query activities + follow feeds (`activity-feeds/<lang>` -> `feeds.md` + `activities.md`).
4. **Webhook signature verification:**
   - Verify the `x-signature` header using HMAC-SHA256 over the **raw unparsed request body bytes** with `STREAM_API_SECRET` and constant-time comparison BEFORE parsing JSON. Never verify against re-serialized JSON.
5. **Legacy `stream-chat-*` migrations:**
   - Never mix legacy `stream-chat-*` imports with the unified OpenAPI SDK. For migrations, follow `stream-chat` -> `migrations/legacy-backend.md`.
