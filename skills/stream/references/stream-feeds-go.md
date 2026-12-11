# Stream Activity Feeds (v3) - Go (Server) Quick Reference

Server-side Go quick reference for Stream Activity Feeds v3 via the unified `getstream-go/v8` SDK (`client.Feeds()`; replaces legacy v2 `stream-go2`).

## Install & Imports

```bash
go get github.com/GetStream/getstream-go/v8
```

```go
import (
	"context"
	"os"
	"time"

	"github.com/GetStream/getstream-go/v8"
)
```

## Client Init & User Token Generation

```go
// Explicit credentials (reads STREAM_API_KEY and STREAM_API_SECRET)
client, err := getstream.NewClient(os.Getenv("STREAM_API_KEY"), os.Getenv("STREAM_API_SECRET"))
// Or read STREAM_API_KEY, STREAM_API_SECRET, STREAM_BASE_URL, STREAM_HTTP_TIMEOUT automatically:
// client, err := getstream.NewClientFromEnvVars()
if err != nil {
	return err
}

// Mint a user JWT for client-side SDKs (omit WithExpiration for a non-expiring token; iat is auto-set)
token, err := client.CreateToken("john", getstream.WithExpiration(24*time.Hour))
```

## Feeds & Activities

```go
ctx := context.Background()
feeds := client.Feeds()

// Create or fetch a feed (user_id is required server-side; auto-creates user if missing)
feed := feeds.Feed("user", "john")
feedResp, err := feed.GetOrCreate(ctx, &getstream.GetOrCreateFeedRequest{
	UserID: getstream.PtrTo("john"),
	Limit:  getstream.PtrTo(10),
	Data:   &getstream.FeedInput{Name: getstream.PtrTo("John"), Visibility: getstream.PtrTo(getstream.FeedVisibilityPublic)},
})
// Read fields off resp.Data; paginate with Next from the previous response
activities := feedResp.Data.Activities
if feedResp.Data.Next != nil {
	nextPage, err := feed.GetOrCreate(ctx, &getstream.GetOrCreateFeedRequest{UserID: getstream.PtrTo("john"), Limit: getstream.PtrTo(10), Next: feedResp.Data.Next})
	_, _ = nextPage, err
}

// Add an activity to one or more feeds (max 25 feeds per activity by default)
addResp, err := feeds.AddActivity(ctx, &getstream.AddActivityRequest{
	Type: "post", Feeds: []string{"user:john"}, Text: getstream.PtrTo("Hello world"),
	UserID: getstream.PtrTo("john"), Custom: map[string]any{"color": "blue"},
})
activityID := addResp.Data.Activity.ID

// Search activities globally (for exploration, not regular feed reads)
queryResp, err := feeds.QueryActivities(ctx, &getstream.QueryActivitiesRequest{
	Filter: getstream.PtrTo(map[string]any{"activity_type": "post"}),
	Sort:   getstream.PtrTo([]getstream.SortParamRequest{{Field: getstream.PtrTo("created_at"), Direction: getstream.PtrTo(-1)}}),
	Limit:  getstream.PtrTo(10),
})
_ = queryResp.Data.Activities

// Full replace (UpdateActivity), partial patch (UpdateActivityPartial), and soft/hard delete
_, err = feeds.UpdateActivity(ctx, activityID, &getstream.UpdateActivityRequest{Text: getstream.PtrTo("Replaced"), UserID: getstream.PtrTo("john")})
_, err = feeds.UpdateActivityPartial(ctx, activityID, &getstream.UpdateActivityPartialRequest{
	UserID: getstream.PtrTo("john"),
	Set:    getstream.PtrTo(map[string]any{"text": "Edited"}),
	Unset:  getstream.PtrTo([]string{"custom.color"}),
})
_, err = feeds.DeleteActivity(ctx, activityID, &getstream.DeleteActivityRequest{HardDelete: getstream.PtrTo(false)})
```

## Follows, Reactions & Comments

```go
// Follow and unfollow feeds (source follows target); use GetOrCreateFollows for idempotent batch follows
_, err = feeds.Follow(ctx, &getstream.FollowRequest{Source: "timeline:john", Target: "user:tom"})
_, err = feeds.GetOrCreateFollows(ctx, &getstream.GetOrCreateFollowsRequest{
	Follows: []getstream.FollowRequest{{Source: "timeline:john", Target: "user:tom"}},
})
_, err = feeds.Unfollow(ctx, "timeline:john", "user:tom", &getstream.UnfollowRequest{})

// Query follow relationships with cursor pagination
followsResp, err := feeds.QueryFollows(ctx, &getstream.QueryFollowsRequest{
	Filter: getstream.PtrTo(map[string]any{"source_feed": "timeline:john"}), Limit: getstream.PtrTo(20),
})
_ = followsResp.Data.Follows

// Reactions are keyed by (activity_id, type, user_id); set EnforceUnique for one reaction per user
_, err = feeds.AddActivityReaction(ctx, activityID, &getstream.AddActivityReactionRequest{
	Type: "like", UserID: getstream.PtrTo("john"), EnforceUnique: getstream.PtrTo(true),
	Custom: getstream.PtrTo(map[string]any{"emoji": "heart"}),
})
_, err = feeds.DeleteActivityReaction(ctx, activityID, "like", &getstream.DeleteActivityReactionRequest{UserID: getstream.PtrTo("john")})

// Comments are first-class entities in v3 (use ParentID to reply to an existing comment)
commentResp, err := feeds.AddComment(ctx, &getstream.AddCommentRequest{
	Comment: getstream.PtrTo("Great post!"), ObjectID: getstream.PtrTo(activityID),
	ObjectType: getstream.PtrTo("activity"), UserID: getstream.PtrTo("john"),
})
commentsResp, err := feeds.GetComments(ctx, &getstream.GetCommentsRequest{
	ObjectType: "activity", ObjectID: activityID, Limit: getstream.PtrTo(10), Sort: getstream.PtrTo("best"),
})
_, _ = commentResp.Data.Comment, commentsResp.Data.Comments
```

## Common Pitfalls

- **Unified v3 SDK vs legacy v2**: Use `github.com/GetStream/getstream-go/v8` (`client.Feeds()`), not legacy v2 `github.com/GetStream/stream-go2`. Env vars are `STREAM_API_KEY` / `STREAM_API_SECRET` (not `STREAM_KEY` / `STREAM_SECRET`).
- **Response wrapper & pointer helpers**: Every API call returns `*StreamResponse[T]`; read fields off `resp.Data.*`. Use `getstream.PtrTo(...)` for optional struct fields.
- **Server-side `user_id` & non-user feeds**: `GetOrCreate`, `AddActivity`, `AddActivityReaction`, and `AddComment` require `UserID` server-side. Non-user feed IDs (e.g. `stock:apple`) fail with `user not found` on `AddActivity` unless created via `GetOrCreate` first or `CreateSystemFeeds: getstream.PtrTo(true)` is set.
- **Full replace vs partial update**: `UpdateActivity` replaces all mutable fields; use `UpdateActivityPartial` (`Set` / `Unset`) to patch. `Type`, `ID`, `UserID`, and `CreatedAt` are immutable.
- **Feed groups & async deletes**: Built-in groups are `user`, `timeline`, `foryou`, `notification`, `story`, `stories`; custom groups (`CreateFeedGroup`, max 100) take up to 30s to propagate. `feed.Delete` is async and returns `resp.Data.TaskID` (poll `client.GetTask`).
- **Cursor pagination & duplicates**: Paginate feeds, queries, and follows with `Next` / `Prev` cursors (not v2 `id_lt`). `Follow` / `Unfollow` error on duplicates or missing links; use `GetOrCreateFollows` / `GetOrCreateUnfollows` for idempotency.

## Deeper Docs

```bash
d=$(getstream docs activity-feeds/go-golang)  # $d/feeds.md, $d/activities.md, $d/follows.md, $d/reactions.md, $d/comments.md, $d/feed-groups.md
p=$(getstream docs platform)                  # $p/authentication.md, $p/users.md, $p/webhooks.md
```
