# Stream Moderation - Java (Server) Quick Reference

Uses the official multi-product generated SDK `io.getstream:stream-sdk-java` to run AI/blocklist content checks, manage the review queue, execute moderation actions, and verify moderation webhooks.

## Install & Imports

Published to the Stream Maven repository (`https://stream-io-repo.com`).

```groovy
// Gradle (Maven: add <repository> https://stream-io-repo.com and same GAV)
repositories { mavenCentral(); maven { url "https://stream-io-repo.com" } }
dependencies { implementation 'io.getstream:stream-sdk-java:11.0.0' }
```

```java
import io.getstream.models.*;
import io.getstream.services.framework.StreamSDKClient;
import java.util.List;
import java.util.Map;
```

## Client Init

Share one `StreamSDKClient` per process. Moderation operations live on `client.moderation()`; blocklists, tasks, `blockUsers`, and webhook verification live on root `client`. Every call returns a lazy `StreamRequest<T>` -- you **must** call `.execute()`.

```java
// Reads STREAM_API_KEY and STREAM_API_SECRET (+ STREAM_BASE_URL, STREAM_API_TIMEOUT)
var client = new StreamSDKClient(); // or new StreamSDKClient(apiKey, apiSecret)
var mod = client.moderation();
```

## Checking & Flagging Content

`check` evaluates text, images (max 30), videos, and audio (max 10) against a policy (`configKey`) and returns `recommendedAction` (`keep`, `flag`, `remove`, `shadow`, `bounce`, `mask`). Media checks may finish async (`status` = `"partial"` with `taskID`). `flag` queues messages, users, activities, calls, or custom entities for review.

```java
// Synchronous / async AI & blocklist check
CheckResponse checkResp = mod.check(CheckRequest.builder()
    .entityType("post")
    .entityID("post-123")
    .entityCreatorID("user-456")
    .moderationPayload(ModerationPayload.builder()
        .texts(List.of("Suspicious post text"))
        .images(List.of("https://example.com/photo.jpg"))
        .videos(List.of("https://example.com/clip.mp4"))
        .build())
    .configKey("my_config")
    .build()).execute().getData();
String action = checkResp.getRecommendedAction(); // "keep", "flag", "remove", "shadow", "bounce"

// Flag a chat message, user ("stream:user"), activity ("stream:feeds:v2:activity"), or call ("stream:v1:call")
var flagResp = mod.flag(FlagRequest.builder()
    .entityType("stream:chat:v1:message")
    .entityID(messageId)
    .entityCreatorID("author-1")
    .reason("spam")
    .custom(Map.of("user_comment", "Repeated links"))
    .userID(moderatorId) // required server-side
    .build()).execute().getData();
String itemId = flagResp.getItemID();
```

## Review Queue & Moderation Actions

Query flagged items via `queryReviewQueue` (sort on `created_at`; paginate with `next`) and apply moderator decisions via `submitAction`, or call direct `ban`/`unban` and `mute`/`unmute` (`timeout` is in minutes).

```java
// Query unreviewed queue items
var qResp = mod.queryReviewQueue(QueryReviewQueueRequest.builder()
    .filter(Map.of("entity_type", "stream:chat:v1:message", "reviewed", false))
    .sort(List.of(SortParam.builder().field("created_at").direction(-1).build()))
    .limit(20)
    .build()).execute().getData();
var items = qResp.getItems();

// submitAction: mark_reviewed, delete_message, ban, restore (replaces deprecated unblock), shadow_block, custom
mod.submitAction(SubmitActionRequest.builder()
    .actionType("mark_reviewed").itemID(itemId).userID(moderatorId)
    .markReviewed(MarkReviewedRequestPayload.builder().reason("Context checked").build())
    .build()).execute();
mod.submitAction(SubmitActionRequest.builder().actionType("delete_message").itemID(itemId).userID(moderatorId).build()).execute();
mod.submitAction(SubmitActionRequest.builder()
    .actionType("restore").itemID(itemId).userID(moderatorId)
    .restore(RestoreActionRequestPayload.builder().reason("False positive").decisionReason("Restored").build())
    .build()).execute();
mod.submitAction(SubmitActionRequest.builder()
    .actionType("ban").itemID(itemId).userID(moderatorId)
    .ban(BanActionRequestPayload.builder().reason("Harassment").timeout(1440).channelCid("messaging:general").build())
    .build()).execute();

// Direct ban / unban (omit channelCID for app-wide; shadow(true) for shadow ban) & mute / unmute
mod.ban(BanRequest.builder().targetUserID("u1").bannedByID(moderatorId).reason("Spam").timeout(1440).shadow(true).build()).execute();
mod.unban(UnbanRequest.builder().targetUserID("u1").createdBy(moderatorId).build()).execute();
mod.mute(MuteRequest.builder().targetIds(List.of("u1")).userID(moderatorId).timeout(60).build()).execute();
mod.unmute(UnmuteRequest.builder().targetIds(List.of("u1")).userID(moderatorId).build()).execute();
```

## Policies, Blocklists & Webhooks

Blocklist CRUD (`createBlockList`, `updateBlockList`, `listBlockLists`, `getBlockList`, `deleteBlockList`) lives on root `client`; policies (`upsertConfig`, `getConfig`, `deleteConfig`, `queryModerationConfigs`) live on `client.moderation()`.

```java
// Create blocklist (word, domain, domain_allowlist, email, email_allowlist, regex) & attach to policy
client.createBlockList(CreateBlockListRequest.builder()
    .name("profanity_custom").words(List.of("badword1", "badword2")).type("word").build()).execute();
mod.upsertConfig(UpsertConfigRequest.builder()
    .key("my_config")
    .aiTextConfig(AITextConfig.builder().rules(List.of(
        BodyguardRule.builder().label("SPAM").action("flag").build(),
        BodyguardRule.builder().label("HATRED").severityRules(List.of(
            BodyguardSeverityRule.builder().severity("low").action("flag").build(),
            BodyguardSeverityRule.builder().severity("high").action("remove").build())).build()
    )).build())
    .blockListConfig(BlockListConfig.builder().rules(List.of(BlockListRule.builder().name("profanity_custom").action("remove").build())).build())
    .aiImageConfig(AIImageConfig.builder().rules(List.of(AWSRekognitionRule.builder().label("Non-Explicit Nudity").action("flag").minConfidence(50).build())).build())
    .build()).execute();

// Verify and parse webhook (raw byte[] + X-Signature header). Throws io.getstream.Webhook.InvalidWebhookError.
// Events: review_queue_item.new/updated, moderation_check.completed, moderation_rule.triggered, moderation.custom_action
var event = client.verifyAndParseWebhook(rawBodyBytes, signature);
// Stateless: io.getstream.Webhook.verifyAndParseWebhook(rawBodyBytes, signature, apiSecret);
```

## Common Pitfalls

- **Forgetting `.execute()`**: Every call on `client` and `client.moderation()` returns a lazy `StreamRequest<T>` that compiles and silently sends nothing unless `.execute()` is called.
- **Builder field casing & Stream Maven repo**: Add `https://stream-io-repo.com` to repositories. Builder IDs use uppercase `ID` (`.entityID()`, `.targetUserID()`, `.userID()`), `BanRequest` uses `.channelCID()`, whereas `BanActionRequestPayload` uses `.channelCid()`, and `MuteRequest` uses `.targetIds()`.
- **Root vs moderation methods & timeout units**: `createBlockList` and `blockUsers` sit on root `client`, not `client.moderation()`. `ban`/`mute` `timeout` are in **minutes** (Rule Builder `ban_options.duration` is seconds).
- **Standalone vs Stream content**: `delete_message`, `restore`, `mute`, and channel bans only apply to Stream Chat/Feeds/Video. For standalone content, submit `actionType("custom")` (set `.id(...)`), handle `moderation.custom_action`, then `mark_reviewed`.
- **Deprecated `unblock` & NLP labels**: Use `restore` instead of deprecated `unblock`. `HARASSMENT` is not a valid NLP label -- use `HATRED`, `INSULT`, `SEXUAL_HARASSMENT`, or `MORAL_HARASSMENT`.

## Deeper Docs

```bash
d=$(getstream docs moderation/java)  # $d/content-moderation/check.md, flag-mute-ban.md, review-queue.md, actions.md, webhooks.md, $d/configuration/policies.md, filters.md
p=$(getstream docs platform)         # $p/webhooks.md, $p/async-operations.md, $p/backend-sdks.md
```
