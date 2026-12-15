# FEEDS-COMPOSE - Activity Operations

Part of [`FEEDS-COMPOSE.md`](FEEDS-COMPOSE.md).

## Activity Operations

### Create (post)

```kotlin
import io.getstream.feeds.android.client.api.model.FeedAddActivityRequest

feed.addActivity(
    FeedAddActivityRequest(
        type = "post",
        text = "Hello, Stream Feeds!",
        feeds = listOf(feed.fid.rawValue),
    )
)
```

### Create with attachments

```kotlin
import io.getstream.feeds.android.client.api.file.FeedUploadPayload
import io.getstream.feeds.android.client.api.file.FileType

feed.addActivity(
    request = FeedAddActivityRequest(
        type = "post",
        text = "Trip photos",
        feeds = listOf(feed.fid.rawValue),
        attachmentUploads = files.map { FeedUploadPayload(file = it, type = FileType.Image) },
    ),
    attachmentUploadProgress = { payload, progress ->
        // optional progress callback
    },
)
```

`FileType` values: `Image` for images, `Other` for everything else (video, audio, generic files - there is no dedicated `Video` / `File` value). The SDK uploads each `FeedUploadPayload`, attaches the resulting URL to the activity, and fires the optional `attachmentUploadProgress` callback per file.

Picker results on Android come back as `content://` URIs, which aren't readable as plain `File`s. Copy each URI into `cacheDir` on `Dispatchers.IO`, then wrap `addActivity` in a `try { ... } finally { files.forEach { it.delete() } }` so cancellation or failure mid-upload doesn't leak temp files.

```kotlin
val files = withContext(Dispatchers.IO) {
    uris.map { uri ->
        File(context.cacheDir, "att_${System.currentTimeMillis()}_${uri.hashCode()}.tmp")
            .also { out ->
                context.contentResolver.openInputStream(uri)?.use { input ->
                    out.outputStream().use(input::copyTo)
                }
            }
    }
}
try {
    feed.addActivity(/* request with attachmentUploads = files.map { FeedUploadPayload(it, FileType.Image) } */)
} finally {
    files.forEach { runCatching { it.delete() } }
}
```

### Create a story (expires in 24h)

Stories are activities with `expiresAt` set. Filter posts vs stories with `ActivitiesFilterField.expiresAt.exists()` / `.doesNotExist()`.

```kotlin
import kotlin.time.Clock
import kotlin.time.Duration.Companion.days

storiesFeed.addActivity(
    FeedAddActivityRequest(
        type = "post",
        text = null,
        feeds = listOf(storiesFeed.fid.rawValue),
        expiresAt = Clock.System.now().plus(1.days).toString(),
    )
)
```

> `kotlin.time.Clock` was stabilized in Kotlin 2.1; on older toolchains either keep the `@OptIn(ExperimentalTime::class)` annotation or fall back to `java.time.Instant.now().plusSeconds(86_400).toString()` (or `kotlinx-datetime`). The wire format is ISO-8601, which all three produce.

### Update

```kotlin
import io.getstream.feeds.android.network.models.UpdateActivityRequest

feed.updateActivity(id = activity.id, request = UpdateActivityRequest(text = newText))
```

### Delete

```kotlin
feed.deleteActivity(id = activity.id)
```

### Repost

```kotlin
feed.repost(activityId = original.id, text = "Adding my take")
```

The reposted activity has `parent` set to the original `ActivityData`.

---

## ActivityData Model

Central data model for a single activity:

| Property | Type | Description |
|---|---|---|
| `id` | `String` | Unique activity id |
| `text` | `String?` | Post text |
| `type` | `String` | Activity type (e.g. `"post"`) |
| `user` | `UserData` | Author |
| `createdAt` / `updatedAt` | `Date` | Timestamps |
| `attachments` | `List<Attachment>` | Image / video / file attachments |
| `poll` | `PollData?` | Embedded poll |
| `parent` | `ActivityData?` | Original activity for reposts |
| `ownReactions` | `List<FeedsReactionData>` | Current user's reactions |
| `reactionGroups` | `Map<String, ReactionGroupData>` | Reactions keyed by type |
| `reactionCount` | `Int` | Total reactions |
| `ownBookmarks` | `List<BookmarkData>` | Current user's bookmarks |
| `bookmarkCount` | `Int` | Total bookmarks |
| `commentCount` | `Int` | Total comments |
| `shareCount` | `Int` | Total shares |
| `expiresAt` | `Date?` | `null` for posts, set for stories |
| `visibility` | `ActivityDataVisibility` | `Public` / `Private` / `Tag` / `Unknown` |
| `mentionedUsers` | `List<UserData>` | Tagged users |
| `hidden` | `Boolean` | True if the current user has hidden it via `activityFeedback(hide = true)` |
| `isWatched` / `isRead` / `isSeen` | `Boolean?` | Story / notification flags |
| `custom` | `Map<String, Any?>` | Custom extra data |

**Check whether the current user has reacted:**

```kotlin
val hasLiked = activity.ownReactions.any { it.type == "heart" }
val likeCount = activity.reactionGroups["heart"]?.count ?: 0
```

---

## Reactions

```kotlin
import io.getstream.feeds.android.network.models.AddReactionRequest

// Add
feed.addActivityReaction(
    activityId = activity.id,
    request = AddReactionRequest(type = "heart", createNotificationActivity = true),
)

// Remove
feed.deleteActivityReaction(activityId = activity.id, type = "heart")
```

You define the reaction types - common ones are `"heart"`, `"like"`, `"wow"`, `"sad"`. The SDK is type-agnostic.

---

## Bookmarks

```kotlin
// Add - returns Result<BookmarkData> for the new bookmark
feed.addBookmark(activityId = activity.id)

// Remove - also returns Result<BookmarkData> (the bookmark that was deleted), not Result<Unit>
feed.deleteBookmark(activityId = activity.id)

// Has the current user bookmarked it?
val isBookmarked = activity.ownBookmarks.isNotEmpty()
```

Use `AddBookmarkRequest(folderId = "...")` to add to a specific folder.

---

## Comments

Comments live on an `Activity` object (different from `ActivityData`). Get the handle from the client and observe its `ActivityState`:

```kotlin
val activity = client.activity(activityId = activityId, fid = feed.fid)
val activityState = activity.state  // ActivityState
```

**Load comments:**

```kotlin
activity.get()
// activityState.comments: StateFlow<List<ThreadedCommentData>>
```

**Add a comment / reply:**

```kotlin
import io.getstream.feeds.android.client.api.model.request.ActivityAddCommentRequest

activity.addComment(
    ActivityAddCommentRequest(
        comment = text,
        activityId = activity.activityId,
        parentId = parentCommentId,        // null for top-level, set for replies
        createNotificationActivity = true,
    )
)
```

**Update / Delete:**

```kotlin
import io.getstream.feeds.android.network.models.UpdateCommentRequest

activity.updateComment(commentId = id, request = UpdateCommentRequest(comment = newText))
activity.deleteComment(commentId = id)
```

**React to a comment:**

```kotlin
import io.getstream.feeds.android.network.models.AddCommentReactionRequest

activity.addCommentReaction(
    commentId = comment.id,
    request = AddCommentReactionRequest(type = "heart", createNotificationActivity = true),
)
activity.deleteCommentReaction(commentId = comment.id, type = "heart")
```

**`ThreadedCommentData`** key fields: `id`, `text`, `user`, `replies: List<ThreadedCommentData>?`, `replyCount`, `reactionGroups`, `ownReactions`, `parentId`.

---

## Follow Graph

All follow operations are called on a `Feed` (typically the current user's feed):

```kotlin
// Follow another feed
feed.follow(
    targetFid = FeedId("user", targetUserId),
    createNotificationActivity = true,
)

// Unfollow
feed.unfollow(FeedId("user", targetUserId))

// Accept / reject a follow request (private feeds)
feed.acceptFollow(FeedId("user", requestingUserId))
feed.rejectFollow(FeedId("user", requestingUserId))
```

**Read state from `FeedState`:**

```kotlin
val following by feed.state.following.collectAsStateWithLifecycle()
val followers by feed.state.followers.collectAsStateWithLifecycle()
val requests by feed.state.followRequests.collectAsStateWithLifecycle()
```

`FollowData` exposes `sourceFeed: FeedData`, `targetFeed: FeedData`, `status: FollowStatus` (`Accepted` / `Pending` / `Rejected` / `Unknown`). There is no `isFollowing` / `isFollower` boolean - distinguish via `state.following` vs `state.followers`.

**Follow suggestions:**

```kotlin
val suggestions: List<FeedSuggestionData> =
    feed.queryFollowSuggestions(limit = 10).getOrDefault(emptyList())
```

`FeedSuggestionData` exposes `feed: FeedData` plus three nullable hints - `recommendationScore: Float?`, `reason: String?`, and `algorithmScores: Map<String, Float>?`. Treat all three as nullable in the UI.

> The `timeline:<userId>` feed does **not** automatically follow the user's own `user:<userId>` feed. If you want the user to see their own posts in the timeline, follow `user:<userId>` from `timeline:<userId>` once after `getOrCreate()`. The sample app does this in `FeedViewModel.followSelfIfNeeded(...)`.

---

## Notification Feed

The notification feed uses the `"notification"` group and surfaces grouped activity via `aggregatedActivities` instead of `activities`.

```kotlin
val notifications = client.feed(FeedId("notification", client.user.id))
notifications.getOrCreate()

val aggregated by notifications.state.aggregatedActivities.collectAsStateWithLifecycle()
val status by notifications.state.notificationStatus.collectAsStateWithLifecycle()
// status?.unread, status?.unseen, status?.readActivities
```

**Mark activities as read:**

```kotlin
import io.getstream.feeds.android.network.models.MarkActivityRequest

// All read
notifications.markActivity(MarkActivityRequest(markAllRead = true))

// Specific activities read
notifications.markActivity(MarkActivityRequest(markRead = listOf(activityId)))

// Specific activities seen (without marking them read)
notifications.markActivity(MarkActivityRequest(markSeen = listOf(activityId)))

// Mark all unread as seen
notifications.markActivity(MarkActivityRequest(markAllSeen = true))

// Mark a story as watched
storiesFeed.markActivity(MarkActivityRequest(markWatched = listOf(storyId)))
```

`AggregatedActivityData` key fields: `activities: List<ActivityData>`, `activityCount`, `userCount`, `group`, `isRead`, `isSeen`, `isWatched`. `group` is unique within the list - use it as the `LazyColumn`/`LazyRow` key.

---

## Push Notifications

After `connect()` completes and the FCM device token is available, register the device:

```kotlin
import io.getstream.feeds.android.client.api.model.PushNotificationsProvider

client.createDevice(
    id = deviceTokenString,
    pushProvider = PushNotificationsProvider.FIREBASE,
    pushProviderName = "your-firebase-config-name",
)
```

Other supported providers: `PushNotificationsProvider.HUAWEI`, `PushNotificationsProvider.XIAOMI`. The `pushProviderName` matches the push config you configured in the Stream dashboard.

---

## Logging

Pass a `LoggingConfig` via `FeedsConfig` at client construction:

```kotlin
import io.getstream.feeds.android.client.api.logging.HttpLoggingLevel
import io.getstream.feeds.android.client.api.logging.LoggingConfig
import io.getstream.feeds.android.client.api.model.FeedsConfig

FeedsClient(
    context = applicationContext,
    apiKey = StreamApiKey.fromString(apiKey),
    user = user,
    tokenProvider = tokenProvider,
    config = FeedsConfig(
        loggingConfig = LoggingConfig(
            httpLoggingLevel = HttpLoggingLevel.Body,
        ),
    ),
)
```

`HttpLoggingLevel` values: `None`, `Basic`, `Headers`, `Body`.

---

## WebSocket Events and Connection State

```kotlin
// Connection state
client.state.collect { state -> /* StreamConnectionState */ }

// Raw WebSocket events (when you need a custom side-effect on a particular event)
client.events.collect { event -> /* WSEvent */ }
```

Most UI doesn't need the raw stream - `FeedState` already updates on the right events automatically.

---

## Custom Extra Data

`ActivityData`, `UserData`, comments, and reactions all carry a `custom: Map<String, Any?>`:

```kotlin
feed.addActivity(
    FeedAddActivityRequest(
        type = "post",
        text = "Just scored!",
        feeds = listOf(feed.fid.rawValue),
        custom = mapOf("category" to "sports", "score" to 42),
    )
)

val category = activity.custom["category"] as? String
val score = (activity.custom["score"] as? Number)?.toInt()
```

Custom values round-trip through JSON, so cast defensively (`String`, `Number`, `Boolean`, `Map<*, *>`, `List<*>`).

---

## Gotchas

- **`FeedsClient` is bound to one user for its lifetime.** `FeedsClient(...)` is a top-level factory function; the `User` and `tokenProvider` you pass in are fixed and there is no method to change the signed-in user afterwards. The SDK does not register a global accessor either - *you* hold the reference, ideally inside a `FeedsSessionManager` (Hilt `@Singleton` / Koin `single` / Application field). To operate as a different user, drive `manager.disconnect()` then `manager.connect(nextUser, nextToken)` - the manager serializes the two so the new client doesn't overlap the old one.
- **Always `client.connect()` before any feed call.**  Connect once per user session, after the user logs in.
- **Don't overlap `FeedsClient` instances for the same user.** They will potentially desync state and waste a WebSocket connection.
- **`feed.state` is the same instance across calls.** Don't replace it - keep one `Feed` reference per surface and observe its `state` flows directly.
- **Use `viewModels { factory }` / `hiltViewModel()` for state holders.** Don't `remember { FeedsClient(...) }` or build `Feed` objects inside a Composable body - hoist them into a ViewModel that takes the client as a constructor arg.
- **`FeedId` group names are case-sensitive** and must match the feed groups configured on your Stream dashboard. `"User"` and `"user"` are different groups; the wrong case silently creates a new (empty) feed group.
- **`timeline:<userId>` does not automatically follow `user:<userId>`.** If you want the user to see their own posts in the timeline, call `timelineFeed.follow(FeedId("user", userId))` once after `getOrCreate()` (typically `createNotificationActivity = false` to avoid notifying yourself).
