# FEEDS-COMPOSE-blueprints - Comments Sheet Blueprint

Part of [`FEEDS-COMPOSE-blueprints.md`](FEEDS-COMPOSE-blueprints.md).

## Comments Sheet Blueprint

Comments live on an `Activity` handle obtained from the client. `ActivityState.comments: StateFlow<List<ThreadedCommentData>>` holds threaded comments after `activity.get()` resolves.

```kotlin
import io.getstream.feeds.android.client.api.FeedsClient
import io.getstream.feeds.android.client.api.model.FeedId
import io.getstream.feeds.android.client.api.model.ThreadedCommentData
import io.getstream.feeds.android.client.api.model.request.ActivityAddCommentRequest
import io.getstream.feeds.android.client.api.state.Activity
import io.getstream.feeds.android.network.models.AddCommentReactionRequest

class CommentsViewModel(
    client: FeedsClient,
    activityId: String,
    feedId: FeedId,
) : ViewModel() {

    val activity: Activity = client.activity(activityId, feedId)
    val currentUserId: String = client.user.id

    private val _replyParentId = MutableStateFlow<String?>(null)
    val replyParentId = _replyParentId.asStateFlow()

    init {
        viewModelScope.launch { activity.get() }
    }

    fun onReplyClicked(parentId: String?) { _replyParentId.value = parentId }

    fun onSendClicked(text: String) {
        if (text.isBlank()) return
        viewModelScope.launch {
            activity.addComment(
                ActivityAddCommentRequest(
                    comment = text,
                    activityId = activity.activityId,
                    parentId = _replyParentId.value,
                    createNotificationActivity = true,
                )
            )
            _replyParentId.value = null
        }
    }

    fun onLikeClicked(comment: ThreadedCommentData) {
        viewModelScope.launch {
            if (comment.ownReactions.any { it.type == "heart" }) {
                activity.deleteCommentReaction(comment.id, "heart")
            } else {
                activity.addCommentReaction(
                    comment.id,
                    AddCommentReactionRequest(type = "heart", createNotificationActivity = true),
                )
            }
        }
    }
}
```

```kotlin
@Composable
fun CommentsSheet(viewModel: CommentsViewModel, onDismiss: () -> Unit) {
    val comments by viewModel.activity.state.comments.collectAsStateWithLifecycle()
    val replyParent by viewModel.replyParentId.collectAsStateWithLifecycle()
    var text by remember { mutableStateOf("") }

    val flat = remember(comments) { flattenComments(comments) }

    ModalBottomSheet(onDismissRequest = onDismiss) {
        Column(Modifier.fillMaxWidth().heightIn(max = 600.dp)) {
            LazyColumn(Modifier.weight(1f)) {
                items(flat, key = { it.comment.id }) { (comment, depth) ->
                    CommentRow(
                        comment = comment,
                        depth = depth,
                        currentUserId = viewModel.currentUserId,
                        onReplyClick = { viewModel.onReplyClicked(comment.parentId ?: comment.id) },
                        onLikeClick = { viewModel.onLikeClicked(comment) },
                    )
                }
            }

            Row(
                Modifier.fillMaxWidth().padding(8.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                OutlinedTextField(
                    value = text,
                    onValueChange = { text = it },
                    placeholder = { Text(if (replyParent != null) "Reply..." else "Add a comment...") },
                    modifier = Modifier.weight(1f),
                )
                IconButton(
                    enabled = text.isNotBlank(),
                    onClick = {
                        viewModel.onSendClicked(text)
                        text = ""
                    },
                ) { Icon(Icons.Default.Send, null) }
            }
        }
    }
}

private data class FlatComment(val comment: ThreadedCommentData, val depth: Int)

private fun flattenComments(
    comments: List<ThreadedCommentData>,
    depth: Int = 0,
): List<FlatComment> = comments.flatMap { c ->
    listOf(FlatComment(c, depth)) + flattenComments(c.replies.orEmpty(), depth + 1)
}

@Composable
private fun CommentRow(
    comment: ThreadedCommentData,
    depth: Int,
    currentUserId: String,
    onReplyClick: () -> Unit,
    onLikeClick: () -> Unit,
) {
    val hasLiked = comment.ownReactions.any { it.type == "heart" }
    Row(Modifier.fillMaxWidth().padding(start = (12 + depth * 24).dp, end = 12.dp, top = 12.dp, bottom = 12.dp)) {
        Box(Modifier.size(32.dp)) // avatar placeholder
        Spacer(Modifier.width(8.dp))
        Column(Modifier.weight(1f)) {
            Text(comment.user.name ?: comment.user.id, style = MaterialTheme.typography.titleSmall)
            comment.text?.let { Text(it) }
            Row {
                TextButton(onClick = onReplyClick) { Text("Reply") }
                TextButton(onClick = onLikeClick) {
                    Icon(if (hasLiked) Icons.Default.Favorite else Icons.Default.FavoriteBorder, null)
                    Spacer(Modifier.width(4.dp))
                    Text("${comment.reactionGroups["heart"]?.count ?: 0}")
                }
            }
        }
    }
}
```

**Wiring:**
- `activity.get()` populates `activityState.comments`.
- `parentId` on `addComment` drives reply threading: `null` for top-level, set to the parent comment id for a reply. Replies arrive under `comment.replies`.
- `client.activity(...)` returns the `Activity` handle - distinct from `ActivityData`. Build it once in the ViewModel `init`.
- The threaded tree is flattened to a list before rendering so every comment lives directly inside `LazyColumn`'s `items {}` block. Rendering replies via a nested `forEach` would put them outside the item scope, so `LazyColumn` couldn't key/reuse/animate them.

---

## Profile / Follow Graph Blueprint

```kotlin
import io.getstream.feeds.android.client.api.FeedsClient
import io.getstream.feeds.android.client.api.model.FeedId
import io.getstream.feeds.android.client.api.model.FeedSuggestionData
import io.getstream.feeds.android.client.api.state.Feed

class ProfileViewModel(client: FeedsClient) : ViewModel() {
    val feed: Feed = client.feed(FeedId("user", client.user.id))

    private val _suggestions = MutableStateFlow<List<FeedSuggestionData>>(emptyList())
    val suggestions = _suggestions.asStateFlow()

    init {
        viewModelScope.launch {
            feed.getOrCreate()
            _suggestions.value = feed.queryFollowSuggestions(limit = 10).getOrDefault(emptyList())
        }
    }

    fun onFollowClicked(target: FeedId) {
        viewModelScope.launch { feed.follow(target, createNotificationActivity = true) }
    }
    fun onUnfollowClicked(target: FeedId) { viewModelScope.launch { feed.unfollow(target) } }
    fun onAcceptFollowClicked(source: FeedId) { viewModelScope.launch { feed.acceptFollow(source) } }
    fun onRejectFollowClicked(source: FeedId) { viewModelScope.launch { feed.rejectFollow(source) } }
}

@Composable
fun ProfileScreen(viewModel: ProfileViewModel) {
    val following by viewModel.feed.state.following.collectAsStateWithLifecycle()
    val followers by viewModel.feed.state.followers.collectAsStateWithLifecycle()
    val requests by viewModel.feed.state.followRequests.collectAsStateWithLifecycle()
    val suggestions by viewModel.suggestions.collectAsStateWithLifecycle()

    LazyColumn(Modifier.fillMaxSize()) {
        if (requests.isNotEmpty()) {
            item { SectionHeader("Follow Requests") }
            items(requests, key = { it.sourceFeed.fid.rawValue }) { req ->
                Row(Modifier.fillMaxWidth().padding(12.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text(req.sourceFeed.createdBy.name ?: req.sourceFeed.fid.id, modifier = Modifier.weight(1f))
                    Button(onClick = { viewModel.onAcceptFollowClicked(req.sourceFeed.fid) }) { Text("Accept") }
                    Spacer(Modifier.width(8.dp))
                    OutlinedButton(onClick = { viewModel.onRejectFollowClicked(req.sourceFeed.fid) }) { Text("Reject") }
                }
            }
        }

        item { SectionHeader("Following (${following.size})") }
        items(following, key = { it.targetFeed.fid.rawValue }) { f ->
            Row(Modifier.fillMaxWidth().padding(12.dp), verticalAlignment = Alignment.CenterVertically) {
                Text(f.targetFeed.createdBy.name ?: f.targetFeed.fid.id, modifier = Modifier.weight(1f))
                OutlinedButton(onClick = { viewModel.onUnfollowClicked(f.targetFeed.fid) }) { Text("Unfollow") }
            }
        }

        item { SectionHeader("Followers (${followers.size})") }
        items(followers, key = { it.sourceFeed.fid.rawValue }) { f ->
            Text(
                f.sourceFeed.createdBy.name ?: f.sourceFeed.fid.id,
                Modifier.fillMaxWidth().padding(12.dp),
            )
        }

        if (suggestions.isNotEmpty()) {
            item { SectionHeader("Who to Follow") }
            items(suggestions, key = { it.feed.fid.rawValue }) { suggestion ->
                Row(Modifier.fillMaxWidth().padding(12.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text(suggestion.feed.createdBy.name ?: suggestion.feed.fid.id, modifier = Modifier.weight(1f))
                    Button(onClick = { viewModel.onFollowClicked(suggestion.feed.fid) }) { Text("Follow") }
                }
            }
        }
    }
}

@Composable
private fun SectionHeader(text: String) {
    Text(text, style = MaterialTheme.typography.titleMedium, modifier = Modifier.padding(16.dp))
}
```

**Wiring:**
- All follow operations live on the `Feed` for the **current user** (`user:<currentUserId>`), not the target user's feed.
- `state.following` / `state.followers` / `state.followRequests` are kept in sync by WebSocket events - no need to refetch after a `follow` / `unfollow` call.
- `queryFollowSuggestions(limit)` returns `FeedSuggestionData` (feed + recommendation score + reason). Trigger it once after the feed is loaded.

---

## Notifications Blueprint

The notification feed (`notification:<userId>`) surfaces grouped activity via `aggregatedActivities` instead of `activities`. `notificationStatus.unread` / `unseen` drive the badge count.

```kotlin
import io.getstream.feeds.android.client.api.FeedsClient
import io.getstream.feeds.android.client.api.model.FeedId
import io.getstream.feeds.android.client.api.state.Feed
import io.getstream.feeds.android.network.models.MarkActivityRequest

class NotificationsViewModel(client: FeedsClient) : ViewModel() {
    val feed: Feed = client.feed(FeedId("notification", client.user.id))

    init { viewModelScope.launch { feed.getOrCreate() } }

    fun onMarkAllReadClicked() {
        viewModelScope.launch { feed.markActivity(MarkActivityRequest(markAllRead = true)) }
    }
    fun onNotificationClicked(activityId: String) {
        viewModelScope.launch { feed.markActivity(MarkActivityRequest(markRead = listOf(activityId))) }
    }
}

@Composable
fun NotificationsScreen(viewModel: NotificationsViewModel) {
    val aggregated by viewModel.feed.state.aggregatedActivities.collectAsStateWithLifecycle()
    val status by viewModel.feed.state.notificationStatus.collectAsStateWithLifecycle()

    Scaffold(topBar = {
        TopAppBar(
            title = { Text("Notifications") },
            actions = {
                if ((status?.unread ?: 0) > 0) {
                    TextButton(onClick = viewModel::onMarkAllReadClicked) { Text("Mark all read") }
                }
            },
        )
    }) { padding ->
        LazyColumn(contentPadding = padding) {
            items(aggregated, key = { it.group }) { group ->
                val first = group.activities.firstOrNull()
                val isRead = group.isRead == true
                Row(
                    Modifier
                        .fillMaxWidth()
                        .padding(12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column(Modifier.weight(1f)) {
                        Text(
                            text = displayText(group),
                            style = MaterialTheme.typography.bodyMedium,
                        )
                        first?.createdAt?.let { date ->
                            Text(
                                text = DateUtils.getRelativeTimeSpanString(
                                    date.time,
                                    System.currentTimeMillis(),
                                    DateUtils.MINUTE_IN_MILLIS,
                                ).toString(),
                                style = MaterialTheme.typography.bodySmall,
                            )
                        }
                    }
                    if (!isRead) {
                        Box(Modifier.size(8.dp)) // unread dot
                    }
                }
            }
        }
    }
}

private fun displayText(group: io.getstream.feeds.android.client.api.model.AggregatedActivityData): String {
    val names = group.activities.take(2).map { it.user.name ?: it.user.id }.joinToString(" and ")
    val extra = if (group.userCount > 2) " and ${group.userCount - 2} others" else ""
    return when (group.activities.firstOrNull()?.type) {
        "reaction"         -> "$names$extra reacted to your post"
        "comment"          -> "$names$extra commented on your post"
        "comment_reaction" -> "$names$extra reacted to your comment"
        "follow"           -> "$names$extra followed you"
        else               -> "$names$extra interacted with your post"
    }
}
```

**Wiring:**
- Use `aggregatedActivities`, **not** `activities`, for notification feeds.
- `notificationStatus.unread` is the unread badge; `unseen` is "user has not opened the notifications screen yet".
- `markActivity(markAllRead = true)` clears all unread; `markActivity(markRead = listOf(id))` clears one. Use `markSeen` / `markAllSeen` to clear the *unseen* count without marking activities as read.

---

## Stories Strip Blueprint

Stories are activities with `expiresAt` set, posted to a separate feed group (the sample app uses `story:<userId>` for own stories and `stories:<userId>` for the aggregated stories feed of followed users).

```kotlin
import io.getstream.feeds.android.client.api.model.AggregatedActivityData

@Composable
fun StoriesStrip(
    ownStories: List<io.getstream.feeds.android.client.api.model.ActivityData>,
    storyGroups: List<AggregatedActivityData>,
    onCreateStoryClick: () -> Unit,
    onOpenStories: (List<io.getstream.feeds.android.client.api.model.ActivityData>) -> Unit,
) {
    LazyRow(contentPadding = PaddingValues(8.dp)) {
        item {
            StoryAvatar(
                hasUnwatched = ownStories.any { it.isWatched != true },
                onClick = {
                    if (ownStories.isEmpty()) onCreateStoryClick() else onOpenStories(ownStories)
                },
            )
        }
        items(storyGroups, key = { it.group }) { group ->
            StoryAvatar(
                hasUnwatched = group.activities.any { it.isWatched != true },
                onClick = { onOpenStories(group.activities) },
                modifier = Modifier.padding(horizontal = 8.dp),
            )
        }
    }
}

@Composable
private fun StoryAvatar(
    hasUnwatched: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    contentDescription: String = "Open stories",
) {
    val color = if (hasUnwatched)
        MaterialTheme.colorScheme.primary
    else
        MaterialTheme.colorScheme.onSurface.copy(alpha = 0.4f)

    Box(
        modifier = modifier
            .size(72.dp)
            .clip(CircleShape)
            .clickable(onClick = onClick, role = Role.Button, onClickLabel = contentDescription)
            .border(3.dp, color, CircleShape)
            .semantics { this.contentDescription = contentDescription },
    )
}
```

**Wiring:**
- The own-stories feed is filtered to `expiresAt.exists()` - build it via `FeedQuery(activityFilter = ActivitiesFilterField.expiresAt.exists())`.
- The aggregated stories feed surfaces `aggregatedActivities` (one group per user). Use `group.activities` for the actual stories to display in the viewer.
- Mark a story as watched after the user views it: `storiesFeed.markActivity(MarkActivityRequest(markWatched = listOf(storyId)))`.
