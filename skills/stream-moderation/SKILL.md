---
name: stream-moderation
description: "Configure and integrate Stream Moderation across all 7 Server SDKs (Node/TS, Go, Python, Java, Ruby, PHP, .NET) and the getstream CLI. Covers flagging (messages, users, calls, activities), review actions (ban, mute, shadow-ban, delete), automod configs, blocklists, raw-body HMAC-SHA256 webhook signature verification, and CLI flag/queue inspection."
license: See LICENSE in repository root
metadata:
  author: GetStream
---

# Stream Moderation

**Official documentation is the source of truth.** Never guess moderation request structs, action names, or blocklist APIs from memory. Verify against `getstream docs` first.

## 1. Quickstart & Docs Lookup

Read your SDK's start page first (`_index.md`: install, client, policy, check, error class, common operations, webhook verifier, and core event types), write the code from it, then verify what it does not show in ONE search. `<id>` is ALWAYS the first positional argument:

```bash
cat "$(getstream docs moderation/<lang> _index.md)"               # start page
getstream docs moderation/<lang> <page> --section "<heading>"     # sections (repeat --section)
getstream docs search moderation/<lang> "<A> <B> <C>" --limit 6   # several symbols, one call
```

Read whole only the start pages named for your SDK. Never browse the docs cache directory, read whole multi-language files, or fetch `getstream.io` over HTTP when the CLI is available.

| Language | Server SDK Package | Moderation Doc ID | Client Init / Auth Doc ID |
|---|---|---|---|
| **Node / TS** | `@stream-io/node-sdk` | `moderation/node` | `chat/node` |
| **Go** | `github.com/GetStream/getstream-go/v8` | `moderation/go-golang` | `chat/go-golang` |
| **Python** | `getstream` | `moderation/python` | `chat/python` |
| **Java** | `io.getstream:stream-sdk-java` | `moderation/java` | `chat/java` |
| **Ruby** | `getstream-ruby` | `moderation/ruby` | `chat/ruby` |
| **PHP** | `getstream/getstream-php` | `moderation/php` | `chat/php` |
| **.NET / C#** | `getstream-net` | `moderation/dotnet-csharp` | `chat/dotnet-csharp` |

For shared server client initialization, response wrappers, and JWT minting, read `stream` -> `backend-sdks.md` (or `chat/<lang> _index.md`). Open `platform webhooks.md` and `content-moderation/webhooks.md` by `--section` (`--section "Verifying and Parsing Events"`, `--section "Where each argument comes from"`, `--section "Webhook events"`), never whole. Report doc gaps with `getstream docs --feedback "<what was wrong or missing>"`.

## 2. Non-Negotiable Rules

1. **Raw-body HMAC-SHA256 webhook verification (`x-signature`):**
   - Read the **exact raw unparsed request body bytes** BEFORE JSON parsing (`io.ReadAll(r.Body)` in Go, `express.raw({ type: 'application/json' })` in Express, `await request.body()` in FastAPI/Django, `request.raw_post` in Rails; see `platform webhooks.md --section "Where each argument comes from" --lang <lang>`).
   - **Never verify against re-serialized JSON** (`JSON.stringify(req.body)` or `json.dumps(data)` breaks verification).
   - Use the SDK verifier (`verifyWebhook` / `verifyAndParseWebhook`) or **constant-time comparison** (`hmac.Equal`, `crypto.timingSafeEqual`, `hmac.compare_digest`, `MessageDigest.isEqual`, `ActiveSupport::SecurityUtils.secure_compare`, `hash_equals`, `CryptographicOperations.FixedTimeEquals`).
   - Reject missing/invalid signatures with HTTP `401` (or `403`) BEFORE parsing JSON or executing any side effects, and handle events idempotently (`moderation.flagged`, `moderation.action_executed`, `message.flagged`, `user.flagged`).
2. **Blocklists & automod policies:** Always call `ListBlockLists` before `CreateBlockList` to avoid duplicate-name errors (method names use capital `L` `BlockList`, while JSON response fields stay lowercase `blocklist`/`blocklists`; `configuration/filters.md`). Attach blocklists inside `UpsertConfig` (`key` + optional `team`, behavior `block`/`flag`/`shadow_block`; `--section "Attach a Blocklist to a Policy"`). Confirm with the user after `getstream status` before mutating a live app (`stream` -> `cli-shared-rules.md`).
3. **Flagging & moderator actions:** Copy exact payloads from `_index.md`, `content-moderation/flag-mute-ban.md`, or `content-moderation/actions.md` (by `--section`):
   - **Mute is separate:** `mute` uses `MuteRequest` directly (there is no `MuteActionRequestPayload` in `submitAction`).
   - **Action payloads differ:** `submitAction` payloads (`ban`, `shadow_ban`, `delete_message`, `mark_reviewed`, `restore`, `unban`) vary by action: `UnbanActionRequestPayload` and `reject_appeal` take `decision_reason` / `decisionReason` (no `reason`), while `MarkReviewedRequestPayload` and `RestoreActionRequestPayload` accept both `reason` (internal note) and `decision_reason` / `decisionReason` (shown on an appeal; `content-moderation/actions.md --section "Request Parameters"`).
   - **Response & field naming traps:** `flag` returns `FlagItemResponse` (not `FlagResponse`), `ban` returns `ModerationBanResponse` (not `BanResponse`), `submitAction` returns `SubmitActionResponse` (`platform backend-sdks.md --section "Responses"`). Typed SDKs capitalize IDs per language (e.g. `EntityID`/`ChannelCid` in Go/Java/.NET, `$channelCid` not `$channelCID` in PHP, `dict(self.headers)` for `Mapping[str, str]` in Python `http.server`, `*getstream.StreamResponse[T]` + `getstream.PtrTo(...)` in Go, checked `Webhook.InvalidWebhookError` in Java).
   - **Flag `entity_type` is namespaced:** Use the product-namespaced string (`stream:chat:v1:message`, `stream:user`, `stream:video:v1:call`, `stream:feeds:v2:activity`), never a bare `"message"` or `"user"` (`content-moderation/flag-mute-ban.md --section "Flag Content"`).
4. **Client UI boundary:** Never build a custom moderation review queue or admin dashboard inside end-user client apps - Stream Dashboard already provides it. Expose only end-user actions (flag/report, mute, block) in clients.

## 3. CLI & Debugging

```bash
getstream status                                                  # verify linked app before app-wide writes
getstream api QueryMessageFlags --request '{"filter_conditions":{}}'
getstream api QueryReviewQueue --request '{"filter_conditions":{}}'
getstream api ListBlockLists
getstream webhook --port 3000 --path /webhooks/stream --event moderation.flagged
```

## 4. Specialized Workflows

- **Blocklist lifecycle, entity types & operation names:** Read [`references/blocklists.md`](references/blocklists.md).
