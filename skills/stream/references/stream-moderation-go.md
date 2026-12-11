# Stream Moderation - Go (Server) Quick Reference

Uses the official multi-product generated SDK `github.com/GetStream/getstream-go/v8` to run AI/blocklist content checks, manage the review queue, execute moderation actions, and verify moderation webhooks.

## Install & Imports

```bash
go get github.com/GetStream/getstream-go/v8
```

```go
import (
	"context"
	"errors"
	"github.com/GetStream/getstream-go/v8"
)
```

## Client Init

Share one `*getstream.Stream` client per process. Moderation operations live on `client.Moderation()`; blocklists, tasks, `BlockUsers`, and webhook verification live on root `client`.

```go
client, err := getstream.NewClient(apiKey, apiSecret)
// Or read STREAM_API_KEY + STREAM_API_SECRET (+ STREAM_BASE_URL, STREAM_HTTP_TIMEOUT):
client, err := getstream.NewClientFromEnvVars()
mod := client.Moderation()
```

## Checking & Flagging Content

`Check` evaluates text, images (max 30), videos, and audio (max 10) against a policy (`config_key`) and returns `RecommendedAction` (`keep`, `flag`, `remove`, `shadow`, `bounce`, `mask`). Image/video/audio checks may finish asynchronously (`Status == "partial"` with `TaskID`). `Flag` queues messages, users, activities, calls, or custom entities for review.

```go
ctx := context.Background()
// Synchronous / async AI & blocklist check
checkResp, err := mod.Check(ctx, &getstream.CheckRequest{
	EntityType: "post", EntityID: "post-123", EntityCreatorID: "user-456",
	ModerationPayload: &getstream.ModerationPayload{
		Texts:  []string{"Suspicious post text"},
		Images: []string{"https://example.com/photo.jpg"},
		Videos: []string{"https://example.com/clip.mp4"},
	},
	ConfigKey: getstream.PtrTo("my_config"),
})
action := checkResp.Data.RecommendedAction // "keep", "flag", "remove", "shadow", "bounce"
if checkResp.Data.Status == "partial" && checkResp.Data.TaskID != nil {
	task, _ := client.GetTask(ctx, *checkResp.Data.TaskID)
	_ = task
}

// Flag a chat message, user ("stream:user"), activity ("stream:feeds:v2:activity"), or call ("stream:v1:call")
flagResp, err := mod.Flag(ctx, &getstream.FlagRequest{
	EntityType: "stream:chat:v1:message", EntityID: msgID, EntityCreatorID: getstream.PtrTo("author-1"),
	Reason: getstream.PtrTo("spam"), Custom: getstream.PtrTo(map[string]any{"user_comment": "Repeated links"}),
	UserID: getstream.PtrTo(moderatorID), // required server-side
})
itemID := flagResp.Data.ItemID
```

## Review Queue & Moderation Actions

Query flagged items via `QueryReviewQueue` (sort on `created_at`; paginate with `Next`) and apply moderator decisions via `SubmitAction`, or call direct `Ban`/`Unban` and `Mute`/`Unmute` (`Timeout` is in minutes).

```go
// Query unreviewed queue items
qResp, err := mod.QueryReviewQueue(ctx, &getstream.QueryReviewQueueRequest{
	Filter: getstream.PtrTo(map[string]any{"entity_type": "stream:chat:v1:message", "reviewed": false}),
	Sort:   []getstream.SortParam{{Field: "created_at", Direction: getstream.PtrTo(-1)}},
	Limit:  getstream.PtrTo(20),
})
items := qResp.Data.Items

// SubmitAction: mark_reviewed, delete_message, ban, restore (replaces deprecated unblock), shadow_block, custom
_, err = mod.SubmitAction(ctx, &getstream.SubmitActionRequest{
	ActionType: "mark_reviewed", ItemID: getstream.PtrTo(itemID), UserID: getstream.PtrTo(moderatorID),
	MarkReviewed: &getstream.MarkReviewedRequestPayload{Reason: getstream.PtrTo("Context checked")},
})
_, err = mod.SubmitAction(ctx, &getstream.SubmitActionRequest{
	ActionType: "delete_message", ItemID: getstream.PtrTo(itemID), UserID: getstream.PtrTo(moderatorID),
})
_, err = mod.SubmitAction(ctx, &getstream.SubmitActionRequest{
	ActionType: "restore", ItemID: getstream.PtrTo(itemID), UserID: getstream.PtrTo(moderatorID),
	Restore: &getstream.RestoreActionRequestPayload{Reason: getstream.PtrTo("False positive"), DecisionReason: getstream.PtrTo("Restored")},
})
_, err = mod.SubmitAction(ctx, &getstream.SubmitActionRequest{
	ActionType: "ban", ItemID: getstream.PtrTo(itemID), UserID: getstream.PtrTo(moderatorID),
	Ban: &getstream.BanActionRequestPayload{Reason: getstream.PtrTo("Harassment"), Timeout: getstream.PtrTo(1440), ChannelCid: getstream.PtrTo("messaging:general")},
})

// Direct Ban / Unban (omit ChannelCid for app-wide; set Shadow: true for shadow ban) & Mute / Unmute
_, err = mod.Ban(ctx, &getstream.BanRequest{TargetUserID: "u1", BannedByID: getstream.PtrTo(moderatorID), Reason: getstream.PtrTo("Spam"), Timeout: getstream.PtrTo(1440), Shadow: getstream.PtrTo(true)})
_, err = mod.Unban(ctx, &getstream.UnbanRequest{TargetUserID: "u1", CreatedBy: getstream.PtrTo(moderatorID)})
_, err = mod.Mute(ctx, &getstream.MuteRequest{TargetIds: []string{"u1"}, UserID: getstream.PtrTo(moderatorID), Timeout: getstream.PtrTo(60)})
_, err = mod.Unmute(ctx, &getstream.UnmuteRequest{TargetIds: []string{"u1"}, UserID: getstream.PtrTo(moderatorID)})
```

## Policies, Blocklists & Webhooks

Blocklist CRUD (`CreateBlockList`, `UpdateBlockList`, `ListBlockLists`, `DeleteBlockList`) lives on root `client`; policies (`UpsertConfig`, `GetConfig`, `DeleteConfig`, `QueryModerationConfigs`) live on `client.Moderation()`.

```go
// Create blocklist (type: word, domain, domain_allowlist, email, email_allowlist, regex) & attach to policy
_, err = client.CreateBlockList(ctx, &getstream.CreateBlockListRequest{
	Name: getstream.PtrTo("profanity_custom"), Words: []string{"badword1", "badword2"}, Type: getstream.PtrTo("word"),
})
_, err = mod.UpsertConfig(ctx, &getstream.UpsertConfigRequest{
	Key: "my_config",
	AiTextConfig: &getstream.AITextConfig{
		Rules: []getstream.BodyguardRule{
			{Label: "SPAM", Action: getstream.PtrTo("flag")},
			{Label: "HATRED", SeverityRules: []getstream.BodyguardSeverityRule{{Severity: "low", Action: "flag"}, {Severity: "high", Action: "remove"}}},
		},
	},
	BlockListConfig: &getstream.BlockListConfig{Rules: []getstream.BlockListRule{{Name: getstream.PtrTo("profanity_custom"), Action: "remove"}}},
	AiImageConfig:   &getstream.AIImageConfig{Rules: []getstream.AWSRekognitionRule{{Label: "Non-Explicit Nudity", Action: getstream.ModerationActionFlag, MinConfidence: 50}}},
})

// Verify and parse moderation webhook (review_queue_item.new/updated, moderation_check.completed, moderation_rule.triggered, moderation.custom_action)
event, err := client.VerifyAndParseWebhookBytes(rawBodyBytes, r.Header.Get("X-Signature"))
if errors.Is(err, getstream.ErrInvalidWebhook) { /* reject invalid signature/payload */ }
// Stateless: getstream.VerifyAndParseWebhookBytes(rawBodyBytes, sig, apiSecret)
```

## Common Pitfalls

- **Response wrapper & root vs moderation methods**: Read every field off `resp.Data` (`*StreamResponse[T]`). `CreateBlockList`, `GetTask`, and `BlockUsers` sit on root `client`, not `client.Moderation()`.
- **Timeout units differ**: `Ban` and `Mute` `Timeout` are in **minutes** (omitting means permanent), while Rule Builder `ban_options.duration` is in **seconds**.
- **Standalone vs Stream content**: `delete_message`, `restore`, `mute`, and channel bans only apply to Stream Chat/Feeds/Video. For standalone content, trigger `action_type: "custom"` (always set `Custom.ID`), handle `moderation.custom_action`, then `mark_reviewed`.
- **Deprecated `unblock` & NLP labels**: Use `restore` instead of deprecated `unblock`. `HARASSMENT` is not a valid NLP label -- use `HATRED`, `INSULT`, `SEXUAL_HARASSMENT`, or `MORAL_HARASSMENT`.
- **UpsertConfig replaces the policy & raw webhook bytes**: `UpsertConfig` overwrites the full config for `Key`. Always pass raw unparsed bytes to `VerifyAndParseWebhookBytes` (handles gzip automatically).

## Deeper Docs

```bash
d=$(getstream docs moderation/go-golang)  # $d/content-moderation/check.md, flag-mute-ban.md, review-queue.md, actions.md, webhooks.md, $d/configuration/policies.md, filters.md
p=$(getstream docs platform)              # $p/webhooks.md, $p/async-operations.md, $p/backend-sdks.md
```
