# Stream Moderation - .NET (Server) Quick Reference

Uses the official multi-product generated NuGet package `getstream-net` (namespace `GetStream`) to run AI/blocklist content checks, manage the review queue, execute moderation actions, and verify moderation webhooks.

## Install & Imports

```bash
dotnet add package getstream-net
```

```csharp
using GetStream;
using GetStream.Models;
```

## Client Init

`StreamClient` (root) has no `.Moderation` property. Build both `StreamClient` (tasks, `BlockUsersAsync`, webhook verification) and `ModerationClient` from the same `ClientBuilder` so they share one HTTP connection pool.

```csharp
// Reads STREAM_API_KEY and STREAM_API_SECRET (+ .env in cwd unless .SkipEnvLoad() is called)
var builder = new ClientBuilder(); // or .ApiKey(apiKey).ApiSecret(apiSecret).SkipEnvLoad()
var root = builder.Build();
var mod  = builder.BuildModerationClient();
```

## Checking & Flagging Content

Every operation is async (`*Async`) and returns `Task<StreamResponse<T>>` with nullable `.Data`. `CheckAsync` evaluates text, images (max 30), videos, and audio (max 10) against `ConfigKey`; media checks may finish async (`Status == "partial"` with `TaskID`).

```csharp
// Synchronous / async AI & blocklist check
var checkResp = await mod.CheckAsync(new CheckRequest
{
    EntityType = "post", EntityID = "post-123", EntityCreatorID = "user-456",
    ModerationPayload = new ModerationPayload
    {
        Texts = new List<string> { "Suspicious post text" },
        Images = new List<string> { "https://example.com/photo.jpg" },
        Videos = new List<string> { "https://example.com/clip.mp4" },
    },
    ConfigKey = "my_config",
});
var action = checkResp.Data?.RecommendedAction; // "keep", "flag", "remove", "shadow", "bounce"

// Flag a chat message, user ("stream:user"), activity ("stream:feeds:v2:activity"), or call ("stream:v1:call")
var flagResp = await mod.FlagAsync(new FlagRequest
{
    EntityType = "stream:chat:v1:message", EntityID = messageId, EntityCreatorID = "author-1",
    Reason = "spam", Custom = new Dictionary<string, object> { ["user_comment"] = "Repeated links" },
    UserID = moderatorId, // required server-side
});
var itemId = flagResp.Data!.ItemID;
```

## Review Queue & Moderation Actions

Query flagged items via `QueryReviewQueueAsync` (sort on `created_at`; paginate with `Next`) and apply moderator decisions via `SubmitActionAsync`, or call direct `BanAsync`/`UnbanAsync` and `MuteAsync`/`UnmuteAsync` (`Timeout` is in minutes).

```csharp
// Query unreviewed queue items
var qResp = await mod.QueryReviewQueueAsync(new QueryReviewQueueRequest
{
    Filter = new Dictionary<string, object> { ["entity_type"] = "stream:chat:v1:message", ["reviewed"] = false },
    Sort = new List<SortParam> { new() { Field = "created_at", Direction = -1 } },
    Limit = 20,
});
var items = qResp.Data?.Items;

// SubmitActionAsync: mark_reviewed, delete_message, ban, restore (replaces deprecated unblock), shadow_block, custom
await mod.SubmitActionAsync(new SubmitActionRequest
{
    ActionType = "mark_reviewed", ItemID = itemId, UserID = moderatorId,
    MarkReviewed = new MarkReviewedRequestPayload { Reason = "Context checked" },
});
await mod.SubmitActionAsync(new SubmitActionRequest { ActionType = "delete_message", ItemID = itemId, UserID = moderatorId });
await mod.SubmitActionAsync(new SubmitActionRequest
{
    ActionType = "restore", ItemID = itemId, UserID = moderatorId,
    Restore = new RestoreActionRequestPayload { Reason = "False positive", DecisionReason = "Restored" },
});
await mod.SubmitActionAsync(new SubmitActionRequest
{
    ActionType = "ban", ItemID = itemId, UserID = moderatorId,
    Ban = new BanActionRequestPayload { Reason = "Harassment", Timeout = 1440, ChannelCid = "messaging:general" },
});

// Direct Ban / Unban (omit ChannelCID for app-wide; Shadow = true for shadow ban) & Mute / Unmute
await mod.BanAsync(new BanRequest { TargetUserID = "u1", BannedByID = moderatorId, Reason = "Spam", Timeout = 1440, Shadow = true });
await mod.UnbanAsync(new UnbanRequest { TargetUserID = "u1", CreatedBy = moderatorId });
await mod.MuteAsync(new MuteRequest { TargetIds = new List<string> { "u1" }, UserID = moderatorId, Timeout = 60 });
await mod.UnmuteAsync(new UnmuteRequest { TargetIds = new List<string> { "u1" }, UserID = moderatorId });
```

## Policies, Blocklists & Webhooks

Manage blocklists (`CreateBlockListAsync`, `UpdateBlockListAsync`, `ListBlockListsAsync`, `DeleteBlockListAsync`) and verify webhooks on `StreamClient` (`root`), and attach blocklists to policies via `mod.UpsertConfigAsync`.

```csharp
// Create blocklist (word, domain, domain_allowlist, email, email_allowlist, regex) & attach to policy
await root.CreateBlockListAsync(new CreateBlockListRequest
{
    Name = "profanity_custom", Words = new List<string> { "badword1", "badword2" }, Type = "word",
});
await mod.UpsertConfigAsync(new UpsertConfigRequest
{
    Key = "my_config",
    AiTextConfig = new AITextConfig
    {
        Rules = new List<BodyguardRule>
        {
            new() { Label = "SPAM", Action = "flag" },
            new() { Label = "HATRED", SeverityRules = new List<BodyguardSeverityRule> { new() { Severity = "low", Action = "flag" }, new() { Severity = "high", Action = "remove" } } },
        },
    },
    BlockListConfig = new BlockListConfig { Rules = new List<BlockListRule> { new() { Name = "profanity_custom", Action = "remove" } } },
    AiImageConfig = new AIImageConfig { Rules = new List<AWSRekognitionRule> { new() { Label = "Non-Explicit Nudity", Action = "flag" } } },
});

// Verify and parse webhook (raw byte[] + X-Signature header). Throws StreamInvalidWebhookException.
// Events: review_queue_item.new/updated, moderation_check.completed, moderation_rule.triggered, moderation.custom_action
var ev = root.VerifyAndParseWebhook(rawBodyBytes, signature);
// Stateless: GetStream.Webhook.VerifyAndParseWebhook(rawBodyBytes, signature, apiSecret);
```

## Common Pitfalls

- **Separate clients & nullable `.Data`**: `StreamClient` has no `.Moderation` property, and `BlockUsersAsync` / `VerifyAndParseWebhook` live on `StreamClient` (not `ModerationClient`). Build both from one `ClientBuilder` and guard nullable `resp.Data`.
- **Inconsistent `CID` / `ID` casing**: `BanRequest` uses `ChannelCID`, whereas `BanActionRequestPayload` uses `ChannelCid`; `MuteRequest` uses `TargetIds` (`Ids`), whereas `BanRequest` uses `TargetUserID` (`ID`).
- **Timeout units & auto `.env` load**: `BanAsync`/`MuteAsync` `Timeout` are in **minutes** (Rule Builder `ban_options.duration` is seconds). `ClientBuilder` loads `.env` from cwd unless `.SkipEnvLoad()` is called.
- **Standalone vs Stream content**: `delete_message`, `restore`, `mute`, and channel bans only apply to Stream Chat/Feeds/Video. For standalone content, submit `ActionType = "custom"` (set `Custom.ID`), handle `moderation.custom_action`, then `mark_reviewed`.
- **Deprecated `unblock` & NLP labels**: Use `restore` instead of deprecated `unblock`. `HARASSMENT` is not a valid NLP label -- use `HATRED`, `INSULT`, `SEXUAL_HARASSMENT`, or `MORAL_HARASSMENT`.

## Deeper Docs

```bash
d=$(getstream docs moderation/dotnet-csharp)  # $d/content-moderation/check.md, flag-mute-ban.md, review-queue.md, actions.md, webhooks.md, $d/configuration/policies.md, filters.md
p=$(getstream docs platform)                  # $p/webhooks.md, $p/async-operations.md, $p/backend-sdks.md
```
