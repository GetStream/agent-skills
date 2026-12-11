# Stream Activity Feeds (v3) - .NET / C# (Server) Quick Reference

Server-side .NET quick reference for Stream Activity Feeds v3 via the unified `getstream-net` SDK (`FeedsV3Client`; replaces legacy v2 `stream-net`).

## Install & Imports

```bash
dotnet add package getstream-net
```

```csharp
using GetStream;
using GetStream.Models;
```

## Client Init & User Token Generation

```csharp
// Reads STREAM_API_KEY and STREAM_API_SECRET (auto-loads .env unless .SkipEnvLoad() is called)
// Share one ClientBuilder so StreamClient and FeedsV3Client reuse the same HttpClient pool
var builder = new ClientBuilder();
// Explicit credentials: new ClientBuilder().ApiKey(key).ApiSecret(secret).SkipEnvLoad();

var client = builder.Build();             // Root client: users, tokens, tasks
var feeds = builder.BuildFeedsClient();   // FeedsV3Client (StreamClient has no .Feeds property)

// Mint a user JWT for client-side SDKs (defaults to 1 hour if expiration is omitted)
string token = client.CreateUserToken("john", expiration: TimeSpan.FromHours(24));
```

## Feeds & Activities

```csharp
// Create or fetch a feed (UserID is required server-side; auto-creates user if missing)
var feed = feeds.Feed("user", "john");
var firstPage = await feed.GetOrCreateFeedAsync(new GetOrCreateFeedRequest
{
    UserID = "john",
    Limit = 10,
    Data = new FeedInput { Name = "John's Feed", Visibility = "public" },
});
// Responses return StreamResponse<T> with nullable .Data; paginate with Next cursor
var activities = firstPage.Data!.Activities;
if (firstPage.Data.Next is not null)
{
    var secondPage = await feed.GetOrCreateFeedAsync(new GetOrCreateFeedRequest
    {
        UserID = "john",
        Limit = 10,
        Next = firstPage.Data.Next,
    });
}

// Add an activity to one or more feeds (max 25 feeds per activity by default)
var addResp = await feeds.AddActivityAsync(new AddActivityRequest
{
    Feeds = new List<string> { "user:john" },
    Type = "post",
    Text = "Hello world",
    UserID = "john",
    Custom = new Dictionary<string, object> { ["color"] = "blue" },
});
string activityId = addResp.Data!.Activity.ID;

// Search activities globally (for exploration, not regular feed reads)
var queryResp = await feeds.QueryActivitiesAsync(new QueryActivitiesRequest
{
    Limit = 10,
    Filter = new Dictionary<string, object> { ["activity_type"] = "post" },
    Sort = new List<SortParamRequest> { new() { Field = "created_at", Direction = -1 } },
});

// Full replace (UpdateActivityAsync), partial patch (UpdateActivityPartialAsync), and delete
await feeds.UpdateActivityAsync(activityId, new UpdateActivityRequest { Text = "Replaced text", UserID = "john" });
await feeds.UpdateActivityPartialAsync(activityId, new UpdateActivityPartialRequest
{
    UserID = "john",
    Set = new Dictionary<string, object> { ["text"] = "Edited text" },
    Unset = new List<string> { "custom.color" },
});
await feeds.DeleteActivityAsync(activityId, new { hard_delete = false });
```

## Follows, Reactions & Comments

```csharp
// Follow and unfollow feeds (source follows target); use GetOrCreateFollowsAsync for idempotent batch
await feeds.FollowAsync(new FollowRequest { Source = "timeline:john", Target = "user:tom" });
await feeds.GetOrCreateFollowsAsync(new FollowBatchRequest
{
    Follows = new List<FollowRequest> { new() { Source = "timeline:john", Target = "user:tom" } },
});
await feeds.UnfollowAsync("timeline:john", "user:tom", new { user_id = "john" });

// Query follow relationships with cursor pagination
var followsResp = await feeds.QueryFollowsAsync(new QueryFollowsRequest
{
    Filter = new Dictionary<string, object> { ["source_feed"] = "timeline:john" }, Limit = 20,
});
var follows = followsResp.Data!.Follows;

// Reactions use AddReactionRequest for activities (AddCommentReactionRequest for comments)
await feeds.AddActivityReactionAsync(activityId, new AddReactionRequest
{
    Type = "like", UserID = "john", EnforceUnique = true,
    Custom = new Dictionary<string, object> { ["emoji"] = "heart" },
});
await feeds.DeleteActivityReactionAsync(activityId, "like", new { user_id = "john" });

// Comments are first-class entities in v3 (set ParentID to reply to an existing comment)
var commentResp = await feeds.AddCommentAsync(new AddCommentRequest
{
    Comment = "Great post!", ObjectID = activityId, ObjectType = "activity", UserID = "john",
});
var commentsResp = await feeds.GetCommentsAsync(new { object_type = "activity", object_id = activityId, limit = 10, sort = "best" });
var comments = commentsResp.Data!.Comments;
```

## Common Pitfalls

- **Unified v3 SDK & split clients**: Use `getstream-net`, not legacy v2 `stream-net`. `StreamClient` has no `.Feeds` property -- build both `builder.Build()` and `builder.BuildFeedsClient()` from the same `ClientBuilder` so they share one `HttpClient`.
- **Nullable `.Data` & anonymous query objects**: Every `*Async` method returns `StreamResponse<T>` with nullable `resp.Data`. Query parameters on endpoints like `DeleteActivityAsync`, `UnfollowAsync`, `DeleteActivityReactionAsync`, and `GetCommentsAsync` take anonymous objects with snake_case keys (e.g. `new { hard_delete = false }`).
- **Model names & token TTL**: Activity reactions take `AddReactionRequest` (comments take `AddCommentReactionRequest`); batch follows take `FollowBatchRequest`. `CreateUserToken` defaults to 1 hour if `expiration` is omitted.
- **Server-side `UserID` & non-user feeds**: Server-side reads/writes require `UserID`. Non-user feed IDs (e.g. `stock:apple`) fail on `AddActivityAsync` unless created via `GetOrCreateFeedAsync` first or `CreateSystemFeeds = true` is set.
- **Full replace vs partial update & `.env` loading**: `UpdateActivityAsync` replaces all mutable fields (use `UpdateActivityPartialAsync` to patch). `new ClientBuilder()` auto-loads `.env` files unless `.SkipEnvLoad()` is called.
- **Feed groups & cursor pagination**: Built-in groups are `user`, `timeline`, `foryou`, `notification`, `story`, `stories`; custom groups (`CreateFeedGroupAsync`, max 100) take up to 30s to propagate. Paginate with `Next` / `Prev` cursors (not v2 `id_lt`).

## Deeper Docs

```bash
d=$(getstream docs activity-feeds/dotnet-csharp)  # $d/feeds.md, $d/activities.md, $d/follows.md, $d/reactions.md, $d/comments.md, $d/feed-groups.md
p=$(getstream docs platform)                      # $p/authentication.md, $p/users.md, $p/webhooks.md
```
