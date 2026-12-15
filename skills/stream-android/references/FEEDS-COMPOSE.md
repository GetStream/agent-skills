# Feeds - Android Kotlin SDK Setup & Integration

Stream Feeds Android is a **headless data SDK** - there are no pre-built UI components. You build all Composables yourself; the SDK exposes observable `StateFlow`s on `FeedState` and `ActivityState` that drive your UI. This file covers Gradle setup, client setup, authentication, and the major data operations. For Compose blueprints, see [FEEDS-COMPOSE-blueprints.md](FEEDS-COMPOSE-blueprints.md).

Rules: [../RULES.md](../RULES.md) (secrets, no fake credentials, client lifetime, version lookup).

- **Blueprint** - Compose screen structure for common Feeds surfaces
- **Wiring** - SDK calls per feature with exact property paths
- **No pre-built UI** - every screen is custom; the SDK owns the data layer only

## Quick ref

- **Artifact:** `io.getstream:stream-feeds-android-client` from Stream's Maven repository, `maven("https://stream-io-repo.com")` ([`../builder.md`](../builder.md) "Install the SDKs")
- **First:** Installation -> Manifest -> `FeedsClient(...)` build -> `client.connect()` -> create `Feed` objects -> observe `FeedState` -> build Composables
- **Per feature:** Jump to the relevant section or blueprint when implementing a screen
- **Docs:** Run `getstream docs activity-feeds/android` (or `getstream docs search activity-feeds/android "<symbol>"`) and see the source at `https://github.com/GetStream/stream-feeds-android`.

Full Compose blueprints: [FEEDS-COMPOSE-blueprints.md](FEEDS-COMPOSE-blueprints.md) - load only the section you are implementing.

---

## App Integration

### Installation (Gradle)

Check whether the SDK is already on the classpath. If not:

**With version catalog (`gradle/libs.versions.toml`):**

```toml
[versions]
stream-feeds = "<latest>"

[libraries]
stream-feeds-client = { module = "io.getstream:stream-feeds-android-client", version.ref = "stream-feeds" }
```

```kotlin
// app/build.gradle.kts
dependencies {
    implementation(libs.stream.feeds.client)
}
```

**Without version catalog:**

```kotlin
// app/build.gradle.kts
dependencies {
    implementation("io.getstream:stream-feeds-android-client:<latest>")
}
```

For the current version, follow [`RULES.md` -> Version lookup](../RULES.md#version-lookup) (Stream's Maven repository / GitHub releases - never `search.maven.org`).

**Compose deps the blueprints rely on.** The default Android Studio "Empty Compose Activity" template ships Material3, the Compose BOM, and `lifecycle-runtime-ktx`, but **not** the three below. The blueprints in [`FEEDS-COMPOSE-blueprints.md`](FEEDS-COMPOSE-blueprints.md) won't compile without them:

- `androidx.lifecycle:lifecycle-runtime-compose`
- `androidx.lifecycle:lifecycle-viewmodel-compose`
- `androidx.compose.material:material-icons-extended`

Add them to the app module - via the version catalog if one is in use, otherwise inline in `app/build.gradle.kts`.

### Client Initialization

> **`FeedsClient` is bound to one user for its lifetime.** `FeedsClient(...)` is a top-level factory function that returns a `FeedsClient` interface implementation; the `User` and `tokenProvider` you pass in are fixed and cannot be swapped afterwards. To operate as a different user, `disconnect()` the current client and call `FeedsClient(...)` again with the new `User`. *You* own the reference; the SDK does not register a global accessor.

Because of this, construction happens at login. Model the lifecycle as a sealed `FeedsSession` so the `Connected` variant carries the client. A singleton **`FeedsSessionManager`** owns the state, the long-lived coroutine scope, *and* the connect/disconnect logic - ViewModels are thin translators that call `manager.connect(...)` / `manager.disconnect()` and observe `manager.session`. Provide the manager via `@Singleton` (Hilt) / `single { ... }` (Koin), or own it from `Application` for non-DI samples.

```kotlin
import android.content.Context
import android.content.pm.ApplicationInfo
import io.getstream.android.core.api.authentication.StreamTokenProvider
import io.getstream.android.core.api.model.value.StreamApiKey
import io.getstream.android.core.api.model.value.StreamToken
import io.getstream.android.core.api.model.value.StreamUserId
import io.getstream.feeds.android.client.api.FeedsClient
import io.getstream.feeds.android.client.api.logging.HttpLoggingLevel
import io.getstream.feeds.android.client.api.logging.LoggingConfig
import io.getstream.feeds.android.client.api.model.FeedsConfig
import io.getstream.feeds.android.client.api.model.User
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock

sealed interface FeedsSession {
    data object Disconnected : FeedsSession
    data object Connecting : FeedsSession
    data class Connected(val client: FeedsClient) : FeedsSession
    data class Failed(val message: String) : FeedsSession
}

class FeedsSessionManager(
    private val context: Context,
    private val apiKey: String,
) {
    // The manager's job is connect/disconnect - long-lived async work that must
    // outlive any one screen. Owning the scope here keeps lifetime explicit.
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    // Serializes ops so a switch-user flow (disconnect() then connect(next))
    // can't interleave - the second op waits for the first to finish.
    private val mutex = Mutex()

    private val _session = MutableStateFlow<FeedsSession>(FeedsSession.Disconnected)
    val session: StateFlow<FeedsSession> = _session.asStateFlow()

    fun connect(user: User, token: String) {
        scope.launch {
            mutex.withLock {
                if (_session.value is FeedsSession.Connecting || _session.value is FeedsSession.Connected) return@withLock
                _session.value = FeedsSession.Connecting
                val client = buildClient(user, token)
                client.connect().fold(
                    onSuccess = { _session.value = FeedsSession.Connected(client) },
                    onFailure = { _session.value = FeedsSession.Failed(it.message ?: "Connection failed") },
                )
            }
        }
    }

    fun disconnect() {
        scope.launch {
            mutex.withLock {
                val current = _session.value
                if (current is FeedsSession.Disconnected) return@withLock
                (current as? FeedsSession.Connected)?.client?.disconnect()
                _session.value = FeedsSession.Disconnected
            }
        }
    }

    private fun buildClient(user: User, token: String): FeedsClient {
        val tokenProvider = object : StreamTokenProvider {
            override suspend fun loadToken(userId: StreamUserId): StreamToken =
                StreamToken.fromString(token)
        }
        return FeedsClient(
            context = context.applicationContext,
            apiKey = StreamApiKey.fromString(apiKey),
            user = user,
            tokenProvider = tokenProvider,
            config = FeedsConfig(
                loggingConfig = LoggingConfig(
                    httpLoggingLevel = if ((context.applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE) != 0) HttpLoggingLevel.Body else HttpLoggingLevel.None,
                ),
            ),
        )
    }
}

class App : Application() {
    val sessionManager: FeedsSessionManager by lazy {
        FeedsSessionManager(this, apiKey = "<api_key_from_step_A>")
    }
}
```

Register the application class in `AndroidManifest.xml`:

```xml
<application
    android:name=".App"
    ...>
```

`FeedsClient` does **not** auto-connect. The manager handles it - `client.connect()` is a suspend fun that returns `Result<StreamConnectedUser>`, and the manager flips `_session` to `Connected` / `Failed` based on the result.

For the full login + logout + user-switch flow, see [`FEEDS-COMPOSE-blueprints.md` -> Login / Connect User Blueprint](FEEDS-COMPOSE-blueprints.md#login--connect-user-blueprint).

### User Authentication

The SDK takes a `StreamTokenProvider` for both static and expiring tokens. The provider's `loadToken(userId)` is `suspend` - return the token from your backend, or return a stored static token.

**Static token (no expiry):**

```kotlin
val tokenProvider = object : StreamTokenProvider {
    override suspend fun loadToken(userId: StreamUserId): StreamToken =
        StreamToken.fromString("eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...")
}
```

**Backend-issued (expiring) token:**

```kotlin
val tokenProvider = object : StreamTokenProvider {
    override suspend fun loadToken(userId: StreamUserId): StreamToken {
        val tokenString = yourAuthService.fetchFeedsToken(userId.value)
        return StreamToken.fromString(tokenString)
    }
}
```

The SDK calls `loadToken` again automatically when the token expires - no extra wiring.

### Disconnecting / switching users

The signed-in user is fixed at construction time. To switch identity, drive both calls through the manager - `disconnect()` then `connect(nextUser, nextToken)`:

```kotlin
sessionManager.disconnect()                  // tears down current client, flips state to Disconnected
sessionManager.connect(nextUser, nextToken)  // builds a fresh FeedsClient and connects
```

Both calls are non-suspending (they enqueue onto the manager's internal scope).  UI observes `manager.session` and re-renders on each transition; no manual state writes from the call site.

If you need to chain the two synchronously (e.g. wait for disconnect to complete before connecting), expose a `suspend fun switchUser(user, token)` on the manager rather than coordinating from the call site.

---

## Feeds and FeedId

A feed is identified by a `FeedId(group, id)` - a group name (e.g. `"user"`, `"timeline"`, `"notification"`) plus a user/entity id.

```kotlin
import io.getstream.feeds.android.client.api.model.FeedId

val userFeedId         = FeedId("user", client.user.id)         // "user:alice"
val timelineFeedId     = FeedId("timeline", client.user.id)
val notificationFeedId = FeedId("notification", client.user.id)
```

**Get a `Feed` handle from the client - three forms:**

```kotlin
import io.getstream.android.core.api.filter.doesNotExist
import io.getstream.feeds.android.client.api.state.query.ActivitiesFilterField
import io.getstream.feeds.android.client.api.state.query.FeedQuery

// Simple lookup by group + id
val userFeed = client.feed(group = "user", id = "alice")

// By FeedId
val feed = client.feed(FeedId("timeline", "alice"))

// With a query (filter + initial data)
val query = FeedQuery(
    fid = FeedId("user", client.user.id),
    activityFilter = ActivitiesFilterField.expiresAt.doesNotExist(), // exclude stories
    data = FeedInputData(
        members = listOf(FeedMemberRequestData(client.user.id)),
        visibility = FeedVisibility.Public,
    ),
)
val feed = client.feed(query)
```

`Feed` is the primary handle for operations on a single feed. It exposes a `state: FeedState` observable.

---

## FeedState

`FeedState` exposes `StateFlow`s - collect them with `collectAsStateWithLifecycle()` in Compose.

```kotlin
import androidx.lifecycle.compose.collectAsStateWithLifecycle

val activities by feed.state.activities.collectAsStateWithLifecycle()
```

**Key properties (all `StateFlow<...>`):**

| Property | Type | Description |
|---|---|---|
| `activities` | `StateFlow<List<ActivityData>>` | Regular activities (paginated) |
| `aggregatedActivities` | `StateFlow<List<AggregatedActivityData>>` | Grouped activities (notification feeds) |
| `feed` | `StateFlow<FeedData?>` | Feed metadata |
| `following` | `StateFlow<List<FollowData>>` | Feeds this feed follows |
| `followers` | `StateFlow<List<FollowData>>` | Feeds following this feed |
| `followRequests` | `StateFlow<List<FollowData>>` | Pending incoming follow requests |
| `members` | `StateFlow<List<FeedMemberData>>` | Feed members |
| `pinnedActivities` | `StateFlow<List<ActivityPinData>>` | Pinned activities |
| `notificationStatus` | `StateFlow<NotificationStatusResponse?>` | `unread`/`unseen` counts and read activity ids |
| `canLoadMoreActivities` | `Boolean` | `true` while pagination is available |

`fid` and `feedQuery` are plain non-flow properties.

---

## Fetching Activities

```kotlin
// Initial load (or create if it doesn't exist)
feed.getOrCreate()  // suspend, Result<FeedData>

// Refresh (idempotent - same call)
feed.getOrCreate()

// Pagination - `limit: Int? = null` lets the server pick the page size; pass an Int to override.
if (feed.state.canLoadMoreActivities) {
    feed.queryMoreActivities()
}
```

Render `feed.state.activities` in a `LazyColumn` after the first `getOrCreate()` resolves.

---
---

## Reference Modules (Load Only What You Need)

| Module | Covers | Size |
|---|---|---:|
| [`FEEDS-COMPOSE-activity-operations.md`](FEEDS-COMPOSE-activity-operations.md) | Activity Operations; ActivityData Model; Reactions | 13.8 KB |
