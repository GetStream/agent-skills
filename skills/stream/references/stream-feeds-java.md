# Stream Activity Feeds (v3) - Java (Server) Quick Reference

Server-side Java quick reference for Stream Activity Feeds v3 via the unified `stream-sdk-java` SDK (`client.feeds()`; replaces legacy v2 `io.getstream.client:stream-java`).

## Install & Imports

```xml
<!-- Add Stream's Maven repository (required) and dependency in pom.xml -->
<repository>
  <id>stream-io</id>
  <url>https://stream-io-repo.com</url>
</repository>
<dependency>
  <groupId>io.getstream</groupId>
  <artifactId>stream-sdk-java</artifactId>
  <version>11.0.0</version>
</dependency>
```

```java
import io.getstream.models.*;
import io.getstream.services.Feed;
import io.getstream.services.Feeds;
import io.getstream.services.framework.StreamSDKClient;
import java.util.List;
import java.util.Map;
```

## Client Init & User Token Generation

```java
// Reads STREAM_API_KEY and STREAM_API_SECRET from env (or new StreamSDKClient(apiKey, apiSecret))
var client = new StreamSDKClient();
Feeds feeds = client.feeds();

// Mint a user JWT for client-side SDKs (expiration in seconds; omit for non-expiring)
String token = client.tokenBuilder().createToken("john", 3600);
```

## Feeds & Activities

```java
// Feed wrapper executes in one step (NO .execute()); userID is required server-side
Feed feed = new Feed("user", "john", feeds);
var firstPage = feed.getOrCreate(
    GetOrCreateFeedRequest.builder()
        .userID("john")
        .limit(10)
        .data(FeedInput.builder().name("John's Feed").visibility("public").build())
        .build()
).getData();
var activities = firstPage.getActivities();
if (firstPage.getNext() != null) {
    var secondPage = feed.getOrCreate(GetOrCreateFeedRequest.builder()
        .userID("john").limit(10).next(firstPage.getNext()).build()).getData();
}

// Calls on Feeds service are two-step: always call .execute().getData()
var addData = feeds.addActivity(AddActivityRequest.builder()
    .type("post").feeds(List.of("user:john")).text("Hello world")
    .userID("john").custom(Map.of("color", "blue")).build()).execute().getData();
String activityId = addData.getActivity().getId();

// Search activities globally (for exploration, not regular feed reads)
var queryData = feeds.queryActivities(
    QueryActivitiesRequest.builder()
        .filter(Map.of("activity_type", "post"))
        .sort(List.of(SortParamRequest.builder().field("created_at").direction(-1).build()))
        .limit(10)
        .build()
).execute().getData();

// Full replace (updateActivity), partial patch (updateActivityPartial), and delete
feeds.updateActivity(activityId, UpdateActivityRequest.builder()
    .text("Replaced text").userID("john").build()).execute().getData();
feeds.updateActivityPartial(activityId, UpdateActivityPartialRequest.builder()
    .userID("john")
    .set(Map.of("text", "Edited text"))
    .unset(List.of("custom.color"))
    .build()).execute().getData();
// Query-param request builders use Capitalized setter names (.HardDelete)
feeds.deleteActivity(activityId, DeleteActivityRequest.builder().HardDelete(false).build()).execute();
```

## Follows, Reactions & Comments

```java
// Follow and unfollow feeds (source follows target); use getOrCreateFollows for idempotent batch
feeds.follow(FollowRequest.builder().source("timeline:john").target("user:tom").build()).execute();
feeds.unfollow("timeline:john", "user:tom", UnfollowRequest.builder().build()).execute();

// Query follow relationships with cursor pagination
var followsData = feeds.queryFollows(
    QueryFollowsRequest.builder()
        .filter(Map.of("source_feed", "timeline:john"))
        .limit(20)
        .build()
).execute().getData();

// Reactions are keyed by (activity_id, type, user_id); set enforceUnique for one reaction per user
feeds.addActivityReaction(activityId, AddActivityReactionRequest.builder()
    .type("like").userID("john").enforceUnique(true)
    .custom(Map.of("emoji", "heart")).build()).execute().getData();
feeds.deleteActivityReaction(activityId, "like",
    DeleteActivityReactionRequest.builder().UserID("john").build()).execute();

// Comments are first-class entities in v3 (set parentID to reply to an existing comment)
var commentData = feeds.addComment(AddCommentRequest.builder()
    .comment("Great post!")
    .objectID(activityId)
    .objectType("activity")
    .userID("john")
    .build()).execute().getData();
var commentsData = feeds.getComments(GetCommentsRequest.builder()
    .ObjectType("activity").ObjectID(activityId).Limit(10).Sort("best").build()).execute().getData();
```

## Common Pitfalls

- **Unified v3 SDK & Maven repo**: Use `io.getstream:stream-sdk-java` from `https://stream-io-repo.com`, not legacy v2 `io.getstream.client:stream-java`.
- **Two-step `.execute()` vs one-step `Feed`**: Methods on `client.feeds()` return a call handle -- forgetting `.execute()` sends no HTTP request. `new Feed(group, id, feeds)` helper methods (`getOrCreate`, `update`, `delete`) execute immediately and return `StreamResponse<T>` (`.getData()`).
- **Capitalized query-param builder methods & `ID` casing**: Query-parameter request builders use capitalized setters (`.HardDelete(false)`, `.UserID(...)` on `DeleteActivityReactionRequest`, `.ObjectType(...)`/`.ObjectID(...)`/`.Limit(...)`/`.Sort(...)` on `GetCommentsRequest`), whereas body builders use `lowerCamelCase` with uppercase `ID` (`.userID()`, `.objectID()`).
- **Server-side `userID` & non-user feeds**: Server-side reads/writes require `userID`. Non-user feed IDs (e.g. `stock:apple`) fail on `addActivity` unless created via `getOrCreate` first or `.createSystemFeeds(true)` is set.
- **Full replace vs partial update & feed groups**: `updateActivity` replaces all mutable fields (use `updateActivityPartial` to patch). Built-in groups are `user`, `timeline`, `foryou`, `notification`, `story`, `stories`; custom groups (`createFeedGroup`, max 100) take up to 30s to propagate.
- **Cursor pagination & async deletes**: Paginate with `.next(prev.getNext())` (not v2 `id_lt`). `feed.delete(...)` is async and returns a task ID.

## Deeper Docs

```bash
d=$(getstream docs activity-feeds/java)  # $d/feeds.md, $d/activities.md, $d/follows.md, $d/reactions.md, $d/comments.md, $d/feed-groups.md
p=$(getstream docs platform)             # $p/authentication.md, $p/users.md, $p/webhooks.md
```
