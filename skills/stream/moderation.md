# Stream Moderation Guide

Use Stream Moderation for server-side flagging, review queue actions, blocklists, automod/LLM policies, and webhook verification. Review queues and policy dashboards live in the Stream Dashboard - never build a custom moderation review UI inside an end-user client app.

## 1. Fetch Docs First (CLI)

Pick your server language's single-SDK archive:

```bash
d=$(getstream docs moderation/node)          # also: moderation/python, moderation/go-golang, moderation/java, moderation/ruby, moderation/php, moderation/dotnet-csharp
cat "$d/INDEX.md"
# Fast symbol/topic lookup when supported:
getstream docs search moderation/node "webhook" --limit 6
```

## 2. Server SDK Packages & Auth

Always initialize the server SDK with `STREAM_API_KEY` and `STREAM_API_SECRET` from environment variables (write them with `getstream env --target web`). Never expose `STREAM_API_SECRET` to clients.

| Language | Package | CLI Docs ID |
|---|---|---|
| Node.js / TypeScript | `@stream-io/node-sdk` (`StreamClient`) | `moderation/node` |
| Python | `getstream` (`Stream`) | `moderation/python` |
| Go | `github.com/GetStream/getstream-go` | `moderation/go-golang` |
| Java | `io.getstream:stream-java` | `moderation/java` |
| Ruby | `getstream-ruby` | `moderation/ruby` |
| PHP | `getstream/getstream-php` | `moderation/php` |
| .NET | `GetStream` | `moderation/dotnet-csharp` |

## 3. Core Moderation Operations

Confirm exact method signatures in `$d/INDEX.md` before writing code:

1. **Flag content or users (`moderation.flag`)** - submit a user, message, call, or activity entity (`entity_type`, `entity_id`, `entity_creator_id`, `user_id`, `reason`).
2. **Submit review actions (`moderation.submitAction` / `reviewQueue`)** - ban, shadow-ban, mute, block, delete message, mark reviewed, or escalate items from the review queue.
3. **Policies & blocklists (`upsertConfig`, `createBlockList`)** - configure AI text/image/video/LLM classifiers and custom blocklists per team/type.
4. **Verify webhooks (`verifyWebhook` / HMAC-SHA256)** - validate the raw request body against the `x-signature` header using `STREAM_API_SECRET` (`client.verifyWebhook(rawBody, signature)` in `@stream-io/node-sdk`, or constant-time `crypto.timingSafeEqual` over HMAC-SHA256). Reject missing or mismatched signatures with HTTP `401`/`403` before parsing events.

## 4. CLI Inspection & Local Testing

```bash
# Inspect flagged messages and review queue items
getstream api QueryMessageFlags --request '{"filter_conditions":{}}'
getstream api QueryReviewQueue --request '{"limit":10}'

# Tunnel live moderation webhooks to a local dev server
getstream webhook --port 3000 --path /webhooks/stream --event moderation.flagged --event message.flagged
```

Ask the user before running any app-wide mutating `getstream api` command (blocklist/policy writes) after checking `getstream status`.
