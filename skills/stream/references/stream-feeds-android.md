# Stream Activity Feeds (v3) - Android Quick Reference

Stream Activity Feeds **v3** Android Kotlin SDK (`io.getstream:stream-feeds-android-client`). Headless coroutine/`StateFlow` data layer (no prebuilt Compose or XML UI components); separate from legacy v2 Feeds.

## Install & Setup

Current releases live on Stream's Maven repository (not Maven Central):

```kotlin
// settings.gradle.kts
dependencyResolutionManagement {
    repositories {
        google()
        mavenCentral()
        maven("https://stream-io-repo.com") { content { includeGroup("io.getstream") } }
    }
}

// app/build.gradle.kts
dependencies {
    implementation("io.getstream:stream-feeds-android-client:<latest>")
    implementation("androidx.lifecycle:lifecycle-runtime-compose:<latest>")
}
```

## Client Init & Auth

`FeedsClient` is a top-level factory bound to **one user for its lifetime** (no global singleton accessor). Own it in `Application` or DI, and always call `client.connect()` explicitly before any feed call.

```kotlin
import io.getstream.core.*
import io.getstream.feeds.android.client.FeedsClient
import io.getstream.feeds.android.client.models.User

val client = FeedsClient(
    context = applicationContext,
    apiKey = StreamApiKey.fromString(apiKey),
    user = User(id = "john", name = "John"),
    tokenProvider = object : StreamTokenProvider {
        override suspend fun loadToken(userId: StreamUserId): StreamToken =
            StreamToken.fromString(fetchTokenFromBackend(userId.value))
    },
)

val connected = client.connect() // suspend, returns Result<StreamConnectedUser>
connected.onFailure { err -> /* handle auth/network error */ }

// Logout or switch user: disconnect, then construct a new FeedsClient
client.disconnect()
```

## Feeds & Watching State

Built-in feed groups: `user`, `timeline`, `foryou`, `notification`, `story`, `stories` (case-sensitive). Pass `watch = true` in `FeedQuery` for real-time WebSocket state updates.

```kotlin
import io.getstream.feeds.android.client.models.FeedId
import io.getstream.feeds.android.client.models.FeedQuery

val feed = client.feed(
    query = FeedQuery(
        fid = FeedId(group = "timeline", id = "john"),
        activityLimit = 20,
        watch = true,
    ),
)
val result = feed.getOrCreate() // returns Result<FeedData>

// Paginate older activities
if (feed.state.canLoadMoreActivities) {
    feed.queryMoreActivities(limit = 20)
}
```

`feed.state` (`FeedState`) exposes `StateFlow`s: `activities`, `aggregatedActivities`, `feed`, `following`, `followers`, `followRequests`, `members`, `pinnedActivities`, `notificationStatus`, plus `canLoadMoreActivities`. Own `Feed` in a `ViewModel` and collect with `collectAsStateWithLifecycle()`:

```kotlin
val activities by viewModel.feed.state.activities.collectAsStateWithLifecycle()
```

Raw WebSocket events: `client.events.filterIsInstance<ActivityAddedEvent>().collect { ... }`.

## Activities, Follows, Reactions & Comments

All operations are `suspend` and return `Result<T>` -- inspect failures instead of ignoring them.

```kotlin
// Add, partially update, or delete an activity
val userFeed = client.feed(group = "user", id = "john")
val added = userFeed.addActivity(
    FeedAddActivityRequest(type = "post", text = "Hello, Stream Feeds!", feeds = listOf(userFeed.fid.rawValue)),
)
val activityId = added.getOrThrow().id
userFeed.updateActivityPartial(activityId, UpdateActivityPartialRequest(set = mapOf("text" to "Edited")))
userFeed.deleteActivity(id = activityId, hardDelete = false)

// Follow / unfollow feeds
val timeline = client.feed(group = "timeline", id = "john")
timeline.follow(targetFid = FeedId("user", "tom"), createNotificationActivity = true)
timeline.unfollow(targetFid = FeedId("user", "tom"))
// Idempotent follow (Android has no single-pair getOrCreateFollow; pass 1+ pairs):
client.getOrCreateFollows(
    FollowBatchRequest(listOf(FollowRequest(source = "timeline:john", target = "user:john"))),
)

// Reactions
feed.addActivityReaction(activityId, AddReactionRequest(type = "like", enforceUnique = true))
feed.deleteActivityReaction(activityId, type = "like")

// Comments and threaded replies
feed.addComment(ActivityAddCommentRequest(comment = "Great post!", activityId = activityId, parentId = null))

// Observe and paginate comments on an Activity handle
val activity = client.activity(activityId = activityId, fid = userFeed.fid)
activity.get()
activity.queryComments() // populates activity.state.comments (StateFlow)
if (activity.state.canLoadMoreComments) activity.queryMoreComments(limit = 10)
```

## Common Pitfalls

- **Wrong Maven repository**: Never look up `stream-feeds-android-client` on Maven Central; always configure `maven("https://stream-io-repo.com")` with `includeGroup("io.getstream")`.
- **Single-user `FeedsClient` & manual `connect()`**: `FeedsClient` does not auto-connect and cannot switch users in place. Call `client.connect()` before any feed call; on logout call `client.disconnect()` and build a fresh `FeedsClient`.
- **Never construct `FeedsClient` or `Feed` inside `@Composable`**: Hold `FeedsClient` in DI/`Application` and `Feed` in a `ViewModel`, collecting `feed.state.*` with `collectAsStateWithLifecycle()`.
- **Case-sensitive `FeedId` & timeline self-follow**: `"User"` != `"user"`. `timeline:<me>` does not auto-follow `user:<me>`; use `client.getOrCreateFollows` to self-follow idempotently.
- **Android-specific API gaps**: There is no single-pair `getOrCreateFollow` (use `getOrCreateFollows` with 1 item) and no `batchQueryActivityReactions` (query per activity via `client.activityReactionList`).
- **Silent `Result` failures & token security**: Handle `Result.onFailure` on every call. Return backend-signed JWTs from `StreamTokenProvider.loadToken`; never embed the API secret in app code.

## Deeper Docs

```bash
d=$(getstream docs activity-feeds/android)
cat "$d/INDEX.md"
```
