# Stream Moderation - Node.js (Server) Quick Reference

Uses the official multi-product generated SDK `@stream-io/node-sdk` to run AI/blocklist content checks, manage the review queue, execute moderation actions, and verify moderation webhooks.

## Install & Imports

```bash
npm install @stream-io/node-sdk
```

```ts
import { StreamClient, InvalidWebhookError, verifyAndParseWebhook } from "@stream-io/node-sdk";
```

## Client Init

Reuse one `StreamClient` per process. Moderation operations live on `client.moderation`; blocklists, tasks, `blockUsers`, and webhook verification live on root `client`.

```ts
const client = new StreamClient(process.env.STREAM_API_KEY!, process.env.STREAM_API_SECRET!);
const mod = client.moderation;
```

## Checking & Flagging Content

`check` evaluates text, images (max 30), videos, and audio (max 10) against a policy (`config_key`) and returns `recommended_action` (`keep`, `flag`, `remove`, `shadow`, `bounce`, `mask`). Media checks may finish async (`status === "partial"` with `task_id`). `flag` queues messages, users, activities, calls, or custom entities for review.

```ts
// Synchronous / async AI & blocklist check
const checkResp = await mod.check({
  entity_type: "post",
  entity_id: "post-123",
  entity_creator_id: "user-456",
  moderation_payload: {
    texts: ["Suspicious post text"],
    images: ["https://example.com/photo.jpg"],
    videos: ["https://example.com/clip.mp4"],
  },
  config_key: "my_config",
});
// checkResp.recommended_action: "keep" | "flag" | "remove" | "shadow" | "bounce"
if (checkResp.status === "partial" && checkResp.task_id) {
  const task = await client.getTask({ id: checkResp.task_id });
}

// Flag a chat message, user ("stream:user"), activity ("stream:feeds:v2:activity"), or call ("stream:v1:call")
const { item_id } = await mod.flag({
  entity_type: "stream:chat:v1:message",
  entity_id: messageId,
  entity_creator_id: "author-1",
  reason: "spam",
  custom: { user_comment: "Repeated links" },
  user_id: moderatorId, // required server-side
});
```

## Review Queue & Moderation Actions

Query flagged items via `queryReviewQueue` (sort on `created_at`; paginate with `next`) and apply moderator decisions via `submitAction`, or call direct `ban`/`unban` and `mute`/`unmute` (`timeout` is in minutes).

```ts
// Query unreviewed queue items
const { items, next } = await mod.queryReviewQueue({
  filter: { entity_type: "stream:chat:v1:message", reviewed: false },
  sort: [{ field: "created_at", direction: -1 }],
  limit: 20,
});

// submitAction: mark_reviewed, delete_message, ban, restore (replaces deprecated unblock), shadow_block, custom
await mod.submitAction({
  action_type: "mark_reviewed", item_id, user_id: moderatorId,
  mark_reviewed: { reason: "Context checked" },
});
await mod.submitAction({ action_type: "delete_message", item_id, user_id: moderatorId });
await mod.submitAction({
  action_type: "restore", item_id, user_id: moderatorId,
  restore: { reason: "False positive", decision_reason: "Restored" },
});
await mod.submitAction({
  action_type: "ban", item_id, user_id: moderatorId,
  ban: { reason: "Harassment", timeout: 1440, channel_cid: "messaging:general", channel_ban_only: true },
});

// Direct ban / unban (omit channel_cid for app-wide; shadow: true for shadow ban) & mute / unmute
await mod.ban({ target_user_id: "u1", banned_by_id: moderatorId, reason: "Spam", timeout: 1440, shadow: true });
await mod.unban({ target_user_id: "u1", created_by: moderatorId });
await mod.mute({ target_ids: ["u1"], user_id: moderatorId, timeout: 60 });
await mod.unmute({ target_ids: ["u1"], user_id: moderatorId });
```

## Policies, Blocklists & Webhooks

Blocklist CRUD (`createBlockList`, `updateBlockList`, `listBlockLists`, `deleteBlockList`) lives on root `client`; policies (`upsertConfig`, `getConfig`, `deleteConfig`, `queryModerationConfigs`) live on `client.moderation`.

```ts
// Create blocklist (type: word, domain, domain_allowlist, email, email_allowlist, regex) & attach to policy
await client.createBlockList({ name: "profanity_custom", words: ["badword1", "badword2"], type: "word" });
await mod.upsertConfig({
  key: "my_config",
  ai_text_config: {
    rules: [
      { label: "SPAM", action: "flag" },
      { label: "HATRED", severity_rules: [{ severity: "low", action: "flag" }, { severity: "high", action: "remove" }] },
    ],
  },
  block_list_config: { rules: [{ name: "profanity_custom", action: "remove" }] },
  ai_image_config: { rules: [{ label: "Non-Explicit Nudity", action: "flag", min_confidence: 50 }] },
});

// Verify and parse webhook (raw Buffer/string, e.g. express.raw({ type: "application/json" }))
// Events: review_queue_item.new/updated, moderation_check.completed, moderation_rule.triggered, moderation.custom_action
try {
  const event = client.verifyAndParseWebhook(rawBody, req.headers["x-signature"] as string);
  // Stateless: verifyAndParseWebhook(rawBody, sig, process.env.STREAM_API_SECRET!)
} catch (err) {
  if (err instanceof InvalidWebhookError) { /* reject invalid signature/payload */ }
}
```

## Common Pitfalls

- **Root vs moderation namespace**: `createBlockList`, `updateBlockList`, `listBlockLists`, `deleteBlockList`, `blockUsers`, and `getTask` live on root `client`, not `client.moderation`.
- **Timeout units differ**: `ban` and `mute` `timeout` are in **minutes** (omitting means permanent), while Rule Builder `ban_options.duration` is in **seconds**.
- **Standalone vs Stream content**: `delete_message`, `restore`, `mute`, and channel bans only apply to Stream Chat/Feeds/Video. For standalone content, submit `action_type: "custom"` (always set `custom.id`), handle `moderation.custom_action`, then `mark_reviewed`.
- **Deprecated `unblock` & NLP labels**: Use `restore` instead of deprecated `unblock`. `HARASSMENT` is not a valid NLP label -- use `HATRED`, `INSULT`, `SEXUAL_HARASSMENT`, or `MORAL_HARASSMENT`.
- **UpsertConfig replaces the policy & raw webhook body**: `upsertConfig` overwrites the whole config for `key`. Pass raw `Buffer`/string bytes (not parsed JSON) to `verifyAndParseWebhook` (gzip is handled automatically).

## Deeper Docs

```bash
d=$(getstream docs moderation/node)  # $d/content-moderation/check.md, flag-mute-ban.md, review-queue.md, actions.md, webhooks.md, $d/configuration/policies.md, filters.md
p=$(getstream docs platform)         # $p/webhooks.md, $p/async-operations.md, $p/backend-sdks.md
```
