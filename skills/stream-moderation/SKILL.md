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

Read your SDK's start page first (`_index.md`: install, client, policy, check, error class, then under "Common operations and webhooks" a flag, a ban, a mute, a review-queue action, the webhook verifier with its error and the event types to handle first), write the code from it, then verify what it does not show in ONE search. For most moderation backends that page and the one search are all the reading there is. `<id>` is ALWAYS the first positional argument:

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

For a client held in a typed field and for JWT minting, read the Chat start page of your language (`chat/<lang> _index.md`). Open another page only for what the task names and the start page does not show, by section (`platform webhooks.md` is 148 KB; `content-moderation/webhooks.md` is 67 KB, and its `--section "Webhook events"` lists every event type in 4 KB). Report doc gaps with `getstream docs --feedback "<what was wrong or missing>"`.

## 2. Non-Negotiable Rules

1. **Raw-body webhook verification (HMAC-SHA256 signature header):**
   - Read the **exact raw unparsed request body bytes** BEFORE JSON parsing. Most web frameworks parse the body by default: switch that off for the webhook route, as the page shows for yours.
   - **Never verify against re-serialized JSON**: encoding the parsed body again changes the bytes and breaks verification.
   - Use the SDK's verify-and-parse call, which raises one webhook error for every failure mode. When you compare signatures yourself, use your language's **constant-time comparison**, never plain equality.
   - Answer a missing or invalid signature with HTTP 401 (or 403) BEFORE parsing JSON or running any side effect, and handle events idempotently.
   - The start page shows the call and its error. Where the raw body comes from in your web framework: `getstream docs platform webhooks.md --section "Where each argument comes from" --lang <lang>`.
2. **Blocklists and policies:** Always list the blocklists (`getstream api ListBlockLists`) before creating one, to avoid duplicate-name errors. Method names and JSON response fields spell the word differently (one has a capital in the middle): copy both from `configuration/filters.md`. A blocklist does nothing until it is attached to a policy, with the action to take on a match (`configuration/filters.md --section "Attach a Blocklist to a Policy"`); a policy is scoped by its key and an optional team. Confirm with the user after `getstream status` before mutating a live app (`stream` -> `cli-shared-rules.md`).
3. **Flagging and moderator actions:** Take the payload of a flag, a mute, a ban and a review-queue action from the start page's sample, never from memory. For a field or an action type it does not show, read one section of `content-moderation/flag-mute-ban.md` or `content-moderation/actions.md` (18-20 KB each when read by their top headings). What breaks code written from memory:
   - **Mute is its own call** with its own request; it is not a review-queue action.
   - **One payload per action type, and they differ:** some take a reason (an internal moderator note), some a decision reason (shown to the user on an appeal), some both. `content-moderation/actions.md --section "Request Parameters"` says which.
   - **Response types are not named after the call:** flag and ban return types with their own names. Let the compiler infer them; when you must declare one: `getstream docs platform backend-sdks.md --section "Responses"`.
   - **Typed SDKs capitalize id fields differently per language:** copy field names from the sample of your language (`--lang <lang>`), not from another language's.
   - **The entity type of a flag is a namespaced string** per product, as in the start page's flag; a short name such as message or user compiles and fails at the API (other products: `content-moderation/flag-mute-ban.md --section "Flag Content"`).
4. **Client UI boundary:** Never build a custom moderation review queue or admin dashboard inside end-user client apps - Stream Dashboard already provides it. Expose only end-user actions (flag/report, mute, block) in clients.

## 3. CLI & Debugging

```bash
getstream status   # verify linked app before app-wide writes
getstream api QueryMessageFlags --request '{"filter_conditions":{}}'
getstream api QueryReviewQueue --request '{"filter_conditions":{}}'
getstream api ListBlockLists
getstream webhook --port 3000 --path /webhooks/stream --event moderation.flagged
```

## 4. Specialized Workflows

- **Blocklist lifecycle, policies and entity types:** Read [`references/blocklists.md`](references/blocklists.md).
