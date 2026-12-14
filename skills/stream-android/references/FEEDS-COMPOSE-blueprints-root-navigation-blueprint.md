# FEEDS-COMPOSE-blueprints - Root Navigation Blueprint

Part of [`FEEDS-COMPOSE-blueprints.md`](FEEDS-COMPOSE-blueprints.md).

## Root Navigation Blueprint

Gate the app on `FeedsSession`. `RootViewModel` is a thin translator from view events to `FeedsSessionManager` calls - it does not own the scope, the state, or the lifecycle policy. `RootScreen` `when`-switches on the sealed state, so each branch knows statically whether a client is available.

```kotlin
import io.getstream.feeds.android.client.api.model.User

class RootViewModel(
    private val sessionManager: FeedsSessionManager,
) : ViewModel() {

    val session: StateFlow<FeedsSession> = sessionManager.session

    fun onLoginClicked(userId: String, displayName: String, token: String) {
        sessionManager.connect(User(id = userId, name = displayName), token)
    }

    fun onLogoutClicked() {
        sessionManager.disconnect()
    }

    companion object {
        fun factory(sessionManager: FeedsSessionManager): ViewModelProvider.Factory =
            viewModelFactory { initializer { RootViewModel(sessionManager) } }
    }
}

@Composable
fun RootScreen(viewModel: RootViewModel) {
    val session by viewModel.session.collectAsStateWithLifecycle()

    when (val s = session) {
        FeedsSession.Disconnected ->
            LoginScreen(isConnecting = false, error = null, onConnect = viewModel::onLoginClicked)
        FeedsSession.Connecting ->
            LoginScreen(isConnecting = true, error = null, onConnect = viewModel::onLoginClicked)
        is FeedsSession.Failed ->
            LoginScreen(isConnecting = false, error = s.message, onConnect = viewModel::onLoginClicked)
        is FeedsSession.Connected ->
            FeedsRoot(client = s.client, onLogout = viewModel::onLogoutClicked)
    }
}
```

**Wiring:**
- The `when` is exhaustive on a sealed interface - adding a new variant (e.g. `Reconnecting`) becomes a compile error until every screen handles it. No nullable client to defend against.
- `RootViewModel` exposes `sessionManager.session` as-is - no private flow, no shadowing. A logout from anywhere (e.g. a deep settings screen) calls `sessionManager.disconnect()` and every observer re-renders.
- Child ViewModels that need the client receive it through their own constructor - created from the `is FeedsSession.Connected` branch with `s.client` in scope, so the ViewModel never sees a nullable client.
- For a single-Activity Compose project, host this inside a `NavHost` and route to feeds destinations from the `Connected` branch.
- Obtain `RootViewModel` from a Compose host with `val app = LocalContext.current.applicationContext as App; viewModel(factory = RootViewModel.factory(app.sessionManager))`. Under Hilt, drop the factory and `@Inject` the `FeedsSessionManager` directly (`@HiltViewModel class RootViewModel @Inject constructor(sessionManager: FeedsSessionManager)`). Child ViewModels (`TimelineViewModel`, `NotificationsViewModel`, etc.) only need the `FeedsClient` - expose `companion object factory(client: FeedsClient)` and obtain them with `viewModel(factory = ...)` from the `is FeedsSession.Connected` branch where `client` is in scope.

---

## Timeline (Activity List) Blueprint

The timeline feed (`timeline:<userId>`) shows posts from feeds the user follows. Build the `Feed` once in a ViewModel and observe its state.

```kotlin
import io.getstream.feeds.android.client.api.FeedsClient
import io.getstream.feeds.android.client.api.model.ActivityData
import io.getstream.feeds.android.client.api.model.FeedId
import io.getstream.feeds.android.client.api.model.FeedInputData
import io.getstream.feeds.android.client.api.model.FeedMemberRequestData
import io.getstream.feeds.android.client.api.model.FeedVisibility
import io.getstream.feeds.android.client.api.state.Feed
import io.getstream.feeds.android.client.api.state.query.FeedQuery
import io.getstream.feeds.android.network.models.AddReactionRequest

class TimelineViewModel(private val client: FeedsClient) : ViewModel() {

    val timeline: Feed = client.feed(
        FeedQuery(
            fid = FeedId("timeline", client.user.id),
            data = FeedInputData(
                members = listOf(FeedMemberRequestData(client.user.id)),
                visibility = FeedVisibility.Public,
            ),
        )
    )
    val ownTimeline: Feed = client.feed(FeedId("user", client.user.id))

    private val _error = MutableStateFlow<String?>(null)
    val error: StateFlow<String?> = _error.asStateFlow()

    init {
        viewModelScope.launch {
            timeline.getOrCreate()
                .onFailure { _error.value = it.message }
                .onSuccess {
                    // Ensure timeline:<user_id> follows user:<user_id> so own posts show up.
                    // Skip this if your backend already handles that. This is just a client-side fallback.
                    if (timeline.state.following.first().none { it.targetFeed.fid == ownTimeline.fid }) {
                        timeline.follow(ownTimeline.fid, createNotificationActivity = false)
                    }
                }
        }
    }

    fun onScrolledToEnd() {
        if (!timeline.state.canLoadMoreActivities) return
        viewModelScope.launch { timeline.queryMoreActivities() }
    }

    fun onPullToRefresh() {
        viewModelScope.launch { timeline.getOrCreate() }
    }

    fun onLikeClicked(activity: ActivityData) {
        viewModelScope.launch {
            if (activity.ownReactions.any { it.type == "heart" }) {
                timeline.deleteActivityReaction(activity.id, "heart")
            } else {
                timeline.addActivityReaction(
                    activity.id,
                    AddReactionRequest(type = "heart", createNotificationActivity = true),
                )
            }
        }
    }

    fun onRepostClicked(activityId: String) {
        viewModelScope.launch { timeline.repost(activityId, text = null) }
    }

    fun onBookmarkClicked(activity: ActivityData) {
        viewModelScope.launch {
            if (activity.ownBookmarks.isNotEmpty()) timeline.deleteBookmark(activity.id)
            else timeline.addBookmark(activity.id)
        }
    }

    companion object {
        fun factory(client: FeedsClient): ViewModelProvider.Factory = viewModelFactory {
            initializer { TimelineViewModel(client) }
        }
    }
}
```

```kotlin
@Composable
fun TimelineScreen(
    viewModel: TimelineViewModel,
    onCommentClick: (activityId: String, feedId: String) -> Unit,
    onCreatePostClick: () -> Unit,
) {
    val activities by viewModel.timeline.state.activities.collectAsStateWithLifecycle()
    val listState = rememberLazyListState()

    // Pagination trigger
    LaunchedEffect(listState) {
        snapshotFlow { listState.layoutInfo.visibleItemsInfo.lastOrNull()?.index }
            .distinctUntilChanged()
            .collect { lastVisible ->
                if (lastVisible != null && lastVisible >= activities.lastIndex - 2) {
                    viewModel.onScrolledToEnd()
                }
            }
    }

    Scaffold(
        floatingActionButton = {
            FloatingActionButton(onClick = onCreatePostClick) { Icon(Icons.Default.Add, "Post") }
        },
    ) { padding ->
        LazyColumn(state = listState, contentPadding = padding) {
            items(activities, key = { it.id }) { activity ->
                ActivityRow(
                    activity = activity,
                    onLikeClick = { viewModel.onLikeClicked(activity) },
                    onRepostClick = { viewModel.onRepostClicked(activity.id) },
                    onBookmarkClick = { viewModel.onBookmarkClicked(activity) },
                    onCommentClick = { onCommentClick(activity.id, viewModel.timeline.fid.rawValue) },
                )
                HorizontalDivider()
            }
        }
    }
}
```

**Wiring:**
- Build the `Feed` object **once** in `init` of the ViewModel. Don't recreate it per recomposition.
- `feed.state.activities` is a `StateFlow<List<ActivityData>>`. Use `collectAsStateWithLifecycle()`.
- `getOrCreate()` is idempotent - call it again from a swipe-to-refresh.
- Obtain from a Compose host inside the `is FeedsSession.Connected` branch: `val viewModel: TimelineViewModel = viewModel(factory = TimelineViewModel.factory(s.client))`. The other client-bound ViewModels in this file (`NotificationsViewModel`, `ProfileViewModel`, `CommentsViewModel`) follow the same shape - add a `companion object factory(client: FeedsClient, ...) { viewModelFactory { initializer { ... } } }` and obtain them the same way. Under Hilt, drop the factory and use `hiltViewModel()`.
- The `timeline:<userId>` feed does **not** automatically follow `user:<userId>`. Add the self-follow once after `getOrCreate()` if the user should see their own posts.
- This blueprint puts posts and stories in **separate feed groups** (`timeline:<userId>` for posts, `story:<userId>` for stories), so no `expiresAt` filter is needed. If your project mixes both into one group, add `activityFilter = ActivitiesFilterField.expiresAt.doesNotExist()` to the `FeedQuery` here so stories don't leak into the timeline.
- **Surface failures, don't swallow them.** SDK suspend operations return `Result<...>` - chain `.onFailure { }` to expose errors as a `StateFlow<String?>` the screen can render (snackbar / banner). A bare `viewModelScope.launch { feed.getOrCreate() }` hides network failures and leaves the UI stuck on an empty list. Apply the same pattern in `NotificationsViewModel`, `ProfileViewModel`, `CommentsViewModel`.

---

## Activity Row Blueprint

```kotlin
import io.getstream.feeds.android.client.api.model.ActivityData

@Composable
fun ActivityRow(
    activity: ActivityData,
    onLikeClick: () -> Unit,
    onRepostClick: () -> Unit,
    onBookmarkClick: () -> Unit,
    onCommentClick: () -> Unit,
) {
    // `base` is the original activity for reposts (used for display). Reactions and
    // bookmarks always attach to the wrapper (`activity`) - that's the thing the
    // current user actually interacted with.
    val base = activity.parent ?: activity
    val hasLiked = activity.ownReactions.any { it.type == "heart" }
    val likeCount = activity.reactionGroups["heart"]?.count ?: 0
    val isBookmarked = activity.ownBookmarks.isNotEmpty()

    Column(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 12.dp)) {
        if (activity.parent != null) {
            Text(
                text = "${activity.user.name ?: activity.user.id} reposted",
                style = MaterialTheme.typography.bodySmall,
            )
            Spacer(Modifier.height(4.dp))
        }

        Row(verticalAlignment = Alignment.Top) {
            // Avatar (use a Coil AsyncImage in real code)
            Box(Modifier.size(40.dp))
            Spacer(Modifier.width(12.dp))
            Column {
                Text(base.user.name ?: base.user.id, style = MaterialTheme.typography.titleSmall)
                base.text?.takeIf { it.isNotBlank() }?.let { Text(it) }
            }
        }

        Spacer(Modifier.height(8.dp))

        Row(horizontalArrangement = Arrangement.spacedBy(24.dp)) {
            TextButton(onClick = onCommentClick) {
                Icon(Icons.Default.ChatBubbleOutline, null)
                Spacer(Modifier.width(4.dp))
                Text("${activity.commentCount}")
            }

            TextButton(onClick = onLikeClick) {
                Icon(if (hasLiked) Icons.Default.Favorite else Icons.Default.FavoriteBorder, null)
                Spacer(Modifier.width(4.dp))
                Text("$likeCount")
            }

            TextButton(onClick = onRepostClick) {
                Icon(Icons.Default.Repeat, null)
                Spacer(Modifier.width(4.dp))
                Text("${activity.shareCount}")
            }

            IconButton(onClick = onBookmarkClick) {
                Icon(if (isBookmarked) Icons.Default.Bookmark else Icons.Default.BookmarkBorder, null)
            }
        }
    }
}
```

**Wiring:**
- Reactions live on `activity.ownReactions` (current user's) and `activity.reactionGroups[type]?.count` (totals). Compute booleans inline; don't cache them across recompositions.
- Reposts surface as activities with `parent != null`. Render the parent's text/attachments and a small "reposted" header.
- The row is callback-only - no `Feed` reference, no `rememberCoroutineScope()`. Mutations run in `viewModelScope` so they survive the row scrolling out of composition (a `rememberCoroutineScope()` inside the row would cancel a half-finished like/repost the moment the user scrolled).

---

## Activity Composer Blueprint

The actual `addActivity` call runs in `viewModelScope`, never `rememberCoroutineScope()` - dismissing the sheet (or the user backgrounding the app) must not abort the post, especially with attachment uploads in flight. The Composable is dumb: it owns the text field state and forwards user intent.

```kotlin
import io.getstream.feeds.android.client.api.FeedsClient
import io.getstream.feeds.android.client.api.model.FeedAddActivityRequest
import io.getstream.feeds.android.client.api.model.FeedId
import io.getstream.feeds.android.client.api.state.Feed

class ComposerViewModel(
    client: FeedsClient,
    postingFid: FeedId,
    storiesFid: FeedId,
) : ViewModel() {

    private val postingFeed: Feed = client.feed(postingFid)
    private val storiesFeed: Feed = client.feed(storiesFid)

    sealed interface UiState {
        data object Idle : UiState
        data object Posting : UiState
        data object Done : UiState
        data class Error(val message: String) : UiState
    }

    private val _state = MutableStateFlow<UiState>(UiState.Idle)
    val state: StateFlow<UiState> = _state.asStateFlow()

    @OptIn(ExperimentalTime::class)
    fun onPostClicked(text: String, asStory: Boolean) {
        if (text.isBlank() || _state.value is UiState.Posting) return
        viewModelScope.launch {
            _state.value = UiState.Posting
            val target = if (asStory) storiesFeed else postingFeed
            val expiresAt = if (asStory) Clock.System.now().plus(1.days).toString() else null
            target.addActivity(
                FeedAddActivityRequest(
                    type = "post",
                    text = text,
                    feeds = listOf(target.fid.rawValue),
                    expiresAt = expiresAt,
                )
            ).fold(
                onSuccess = { _state.value = UiState.Done },
                onFailure = { _state.value = UiState.Error(it.message ?: "Post failed") },
            )
        }
    }

    fun onDismissed() {
        // Sheet went away - clear surfaced result/error state so the next open is fresh.
        // An in-flight Posting keeps running in viewModelScope (intended).
        if (_state.value !is UiState.Posting) _state.value = UiState.Idle
    }

    companion object {
        fun factory(client: FeedsClient, postingFid: FeedId, storiesFid: FeedId): ViewModelProvider.Factory =
            viewModelFactory { initializer { ComposerViewModel(client, postingFid, storiesFid) } }
    }
}
```

```kotlin
@Composable
fun ActivityComposerSheet(
    viewModel: ComposerViewModel,
    onDismiss: () -> Unit,
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    var text by rememberSaveable { mutableStateOf("") }
    var postAsStory by rememberSaveable { mutableStateOf(false) }

    val dismiss: () -> Unit = {
        viewModel.onDismissed()
        onDismiss()
    }

    LaunchedEffect(state) {
        if (state is ComposerViewModel.UiState.Done) dismiss()
    }

    ModalBottomSheet(onDismissRequest = dismiss) {
        Column(Modifier.fillMaxWidth().padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            OutlinedTextField(
                value = text,
                onValueChange = { text = it },
                label = { Text("What's happening?") },
                modifier = Modifier.fillMaxWidth().heightIn(min = 120.dp),
            )

            Row(verticalAlignment = Alignment.CenterVertically) {
                Switch(checked = postAsStory, onCheckedChange = { postAsStory = it })
                Spacer(Modifier.width(8.dp))
                Text("Post as Story (24h)")
            }

            val posting = state is ComposerViewModel.UiState.Posting
            Button(
                enabled = text.isNotBlank() && !posting,
                onClick = { viewModel.onPostClicked(text, postAsStory) },
            ) { Text(if (posting) "Posting..." else "Post") }

            (state as? ComposerViewModel.UiState.Error)?.let {
                Text(it.message, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall)
            }
        }
    }
}
```

**Wiring:**
- All SDK calls run in `viewModelScope` - the post (and any attachment uploads) survives sheet dismissal, config changes, and recomposition. **Don't** use `rememberCoroutineScope()` for SDK operations: it's tied to the Composable's lifetime, and a dismiss mid-upload silently aborts the post.
- The VM exposes view-events (`onPostClicked`, `onDismissed`) - "*this happened in the view*" - and decides internally what state to transition to. The Composable never reaches in to clear specific state (e.g. no `consumeDone()`); it just tells the VM what the user did. Apply this convention across every VM in this file: `onLikeClicked`, `onScrolledToEnd`, `onPullToRefresh`, `onSendClicked`, `onFollowClicked`, `onMarkAllReadClicked`, etc. - never imperative names like `toggleLike`, `loadMore`, `submit`, `markAllRead`.
- The composer takes both feed ids; the story toggle picks which feed receives the activity *and* whether `expiresAt` is set. Keeping stories in a separate group means no `expiresAt` filter is needed in the timeline.
- The Composable owns only transient UI state (`text`, `postAsStory`) via `rememberSaveable` so rotation preserves typed input. All operation state (`Posting`/`Done`/`Error`) lives on the ViewModel.
- For attachments, see [FEEDS-COMPOSE.md -> Create with attachments](FEEDS-COMPOSE.md#create-with-attachments). The picker + URI-copy work belongs in `ComposerViewModel.onPostClicked(...)` too - the cacheDir cleanup `try { ... } finally { files.forEach { it.delete() } }` shown there must run in `viewModelScope` for the same reason.

---
