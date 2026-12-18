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

`<id>` is ALWAYS the first positional argument; `search` is case-insensitive and auto-caches `<id>`. Never fetch `getstream.io` over HTTP when the CLI is available. Use `--outline`, `--section`, and `--lang` to avoid reading whole multi-language files:

```bash
getstream docs moderation/<lang> --outline
getstream docs moderation/<lang> <page> --section "<heading>" --lang <lang>
getstream docs search moderation/<lang> "<symbol or topic>" --limit 6
```

| Language | Server SDK Package | Moderation Doc ID | Client Init / Auth Doc ID |
|---|---|---|---|
| **Node / TS** | `@stream-io/node-sdk` | `moderation/node` | `chat/javascript` |
| **Go** | `github.com/GetStream/getstream-go/v8` | `moderation/go-golang` | `chat/go-golang` |
| **Python** | `getstream` | `moderation/python` | `chat/python` |
| **Java** | `io.getstream:stream-sdk-java` | `moderation/java` | `chat/java` |
| **Ruby** | `getstream-ruby` | `moderation/ruby` | `chat/ruby` |
| **PHP** | `getstream/getstream-php` | `moderation/php` | `chat/php` |
| **.NET / C#** | `getstream-net` | `moderation/dotnet-csharp` | `chat/dotnet-csharp` |

For shared server client initialization & JWT minting, read `stream` -> `backend-sdks.md`. For webhook signature verification, run `getstream docs platform webhooks.md --section "Verifying and Parsing Events" --lang <lang>` (never read all 120 KB of `platform/webhooks.md`). Report doc gaps with `getstream docs --feedback "<what was wrong or missing>"`.

## 2. Non-Negotiable Rules

1. **Raw-body HMAC-SHA256 webhook verification (`x-signature`):**
   - Read the **exact raw unparsed request body bytes** BEFORE JSON parsing (`io.ReadAll(r.Body)` in Go, `express.raw({ type: 'application/json' })` in Express, `await request.body()` in FastAPI/Django, `request.raw_post` in Rails).
   - **Never verify against re-serialized JSON** (`JSON.stringify(req.body)` or `json.dumps(data)` breaks verification).
   - Use **constant-time comparison** (`hmac.Equal` in Go, `crypto.timingSafeEqual` in Node, `hmac.compare_digest` in Python, `MessageDigest.isEqual` in Java, `ActiveSupport::SecurityUtils.secure_compare` in Ruby, `hash_equals` in PHP, `CryptographicOperations.FixedTimeEquals` in .NET) - or the SDK verifier (`client.verifyWebhook(rawBody, signature)` in `@stream-io/node-sdk`; see `platform/webhooks.md`).
   - Reject missing/invalid signatures with HTTP `401` (or `403`) BEFORE parsing JSON or executing any side effects, and handle events idempotently (`moderation.flagged`, `moderation.action_executed`, `message.flagged`, `user.flagged`).
2. **Blocklists & automod policies:** Always call `ListBlockLists` before `CreateBlockList` to avoid duplicate-name errors (note: method names use capital `L` `BlockList`, while JSON response fields stay lowercase `blocklist`/`blocklists`). Attach blocklists inside `UpsertConfig` (`key` + optional `team`, behavior `block`/`flag`/`shadow_block`). Confirm with the user after `getstream status` before mutating a live app (`stream` -> `cli-shared-rules.md`).
3. **Flagging & moderator actions:** Confirm exact `flag` (`entity_type`, `entity_id`, `entity_creator_id`, `reason`, `user_id`), `mute` (`MuteRequest`, separate from `submitAction` - there is no `MuteActionRequestPayload`), and `submitAction` (`ban`, `shadow_ban`, `delete_message`, `mark_reviewed`, `unban` using `UnbanActionRequestPayload`) payload shapes in `getstream docs moderation/<lang>`. Across typed unified server SDKs (Go `getstream-go/v8`, Java `stream-sdk-java`, .NET `getstream-net`, PHP `getstream-php`), `flag` returns `FlagItemResponse` (not `FlagResponse`), `ban` returns `ModerationBanResponse` (not `BanResponse`), `submitAction` returns `SubmitActionResponse`, ID properties use uppercase `ID` (`EntityID`, `EntityCreatorID`, `UserID`, `ItemID`, `TargetUserID`, `BannedByID`), and `ChannelCid`/`channelCid` uses `Cid` (camelCase `$channelCid` in PHP, never `$channelCID`; `verifyAndParseWebhook` returns an `object`, not `array`; in PHP & Java, `MarkReviewedRequestPayload` takes `decisionReason` (not `reason`), and Java's `client.verifyAndParseWebhook(byte[], String)` throws checked `Webhook.InvalidWebhookError`; in Python `http.server`, wrap `dict(self.headers)` for `Mapping[str, str]`; in Go, responses wrap in `*getstream.StreamResponse[T]` with `getstream.PtrTo(...)` for optional `*string`/`*bool` fields).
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
