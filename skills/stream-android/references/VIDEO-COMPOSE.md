# Video - Compose SDK Setup & Integration

Stream Video Compose provides pre-built Jetpack Compose components for building video and audio calling experiences. This file covers Gradle setup, client setup, authentication, call flows, customization, and gotchas. For screen blueprints, see [VIDEO-COMPOSE-blueprints.md](VIDEO-COMPOSE-blueprints.md).

Rules: [../RULES.md](../RULES.md) (secrets, no fake credentials, client lifetime).

- **Blueprint** - Compose call-screen structure and initialization
- **Wiring** - SDK calls for each component, exact property paths
- **Requirements** - mandatory permissions are merged in from the SDK manifest, runtime permission grant before joining a call, `minSdk` 24+, Kotlin + Jetpack Compose enabled in the app module.

## Quick ref

- **Artifact (Compose):** `io.getstream:stream-video-android-ui-compose` from Stream's Maven repository, `maven("https://stream-io-repo.com")` ([`../builder.md`](../builder.md) "Install the SDKs")
- **Artifact (core only):** `io.getstream:stream-video-android-core` (pulled in transitively by the Compose artifact)
- **First:** Installation -> Manifest -> `StreamVideoBuilder(...).build()` -> `streamVideo.call(...)` -> `VideoTheme { CallContent(call) }`
- **Per feature:** Jump to the relevant section or blueprint when implementing a screen
- **Docs:** Run `getstream docs video/android` (or `getstream docs search video/android "<symbol>"`) for current Compose signatures and guides.

Full screen blueprints: [VIDEO-COMPOSE-blueprints.md](VIDEO-COMPOSE-blueprints.md) - load only the section you are implementing.

---

## App Integration

### Installation (Gradle)

Check if the SDK is already installed in the project. If not:

**With version catalog (`gradle/libs.versions.toml`):**

```toml
[versions]
stream-video-compose = "<latest>"

[libraries]
stream-video-compose = { module = "io.getstream:stream-video-android-ui-compose", version.ref = "stream-video-compose" }
```

```kotlin
// app/build.gradle.kts
dependencies {
    implementation(libs.stream.video.compose)
}
```

**Without version catalog:**

```kotlin
// app/build.gradle.kts
dependencies {
    implementation("io.getstream:stream-video-android-ui-compose:<latest>")
}
```

The SDK brings Compose in only at runtime, so the app's own Composables need the Compose BOM plus `androidx.compose.foundation:foundation` and `androidx.compose.material3:material3` in the app module; without them `Column`, `Text`, and `MaterialTheme` don't resolve.

If you don't know the latest version, look it up via the sources listed in [`RULES.md` -> Version lookup](../RULES.md#version-lookup) (Stream's Maven repository / GitHub releases). Never use `search.maven.org`.

Mandatory permissions are declared in the SDK's library manifest and merged automatically - you do **not** need to add them to your app manifest. You **do** need to request `CAMERA` / `RECORD_AUDIO` at runtime before joining a call (see [Permissions](#permissions)).

### Client Initialization

Build the `StreamVideo` client **once** at app launch via `StreamVideoBuilder(...).build()`. **Never** create it in a `@Composable` body, in a `remember { ... }` factory, or in an `Activity.onCreate` that re-runs - the builder registers a process-wide singleton.

```kotlin
import android.app.Application
import android.content.pm.ApplicationInfo
import io.getstream.log.Priority
import io.getstream.video.android.core.StreamVideo
import io.getstream.video.android.core.StreamVideoBuilder
import io.getstream.video.android.core.logging.LoggingLevel
import io.getstream.video.android.model.User

class App : Application() {
    override fun onCreate() {
        super.onCreate()

        val user = User(
            id = "user-id",
            name = "User Name",
            image = "https://example.com/avatar.png",
        )

        StreamVideoBuilder(
            context = applicationContext,
            apiKey = "your_api_key",
            user = user,
            token = "your_static_token_here",
            loggingLevel = LoggingLevel(if ((applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE) != 0) Priority.DEBUG else Priority.ERROR),
        ).build()
    }
}
```

Register the `Application` subclass in `AndroidManifest.xml`:

```xml
<application
    android:name=".App"
    ...>
```

After build time, retrieve the client anywhere via `StreamVideo.instance()` (throws if the builder has not run) or `StreamVideo.instanceOrNull()` (returns `null`). The builder registers the singleton automatically - do **not** store your own copy as a top-level `lateinit var`.

> If the user already initializes Stream Chat in the same `Application.onCreate()`, build both clients in the same method. They are independent singletons.

---

## User Authentication

The API key and secret are shared between Stream Chat and Video - one project, one key.

### Static token (no expiry)

Pass the token as a `String` directly to `StreamVideoBuilder`:

```kotlin
val user = User(
    id = "alice",
    name = "Alice Smith",
    image = "https://example.com/alice.jpg",
)

StreamVideoBuilder(
    context = applicationContext,
    apiKey = "your_api_key",
    user = user,
    token = "your_static_token_here",
).build()
```

Token generation: `getstream token <user_id>` (same CLI as Chat - see [`credentials.md`](../credentials.md)).

### Token provider (expiring tokens)

`TokenProvider` has a single `suspend` method. The SDK invokes it automatically when the token expires:

```kotlin
import io.getstream.video.android.core.socket.common.token.TokenProvider

val tokenProvider = object : TokenProvider {
    override suspend fun loadToken(): String =
        yourAuthService.fetchVideoToken(userId = user.id)
}

StreamVideoBuilder(
    context = applicationContext,
    apiKey = "your_api_key",
    user = user,
    token = initialToken,
    tokenProvider = tokenProvider,
).build()
```

`loadToken()` is a `suspend` function - call your backend with coroutines or `withContext(Dispatchers.IO)` inside it.

### Disconnecting / switching users

Tear the client down explicitly before constructing a new one for a different user. Delete the push device first: `logOut()` only clears the local token cache and leaves the device registered to the old user, so their calls keep reaching the phone after logout.

```kotlin
import io.getstream.result.Result
import kotlinx.coroutines.flow.first

// inside a suspend function
val streamVideo = StreamVideo.instance()
val device = streamVideo.getDevice().first()
if (device != null && streamVideo.deleteDevice(device) is Result.Failure) {
    // Keep the user signed in and let them retry: the device would keep ringing for them.
    return
}
StreamVideo.removeClient()

// Then build again with the new user/token
StreamVideoBuilder(context = applicationContext, apiKey = apiKey, user = newUser, token = newToken).build()
```

`StreamVideo.removeClient()` clears the singleton so `StreamVideoBuilder` can register a new one. Skipping it leaves the previous instance live and ignores the new user.

---

## Call object

Calls are obtained from the client by `type` and `id`. The same `(type, id)` pair always returns the same `Call` instance for the lifetime of the client.

```kotlin
val call = StreamVideo.instance().call(type = "default", id = "my-call-id")
```

### Lifecycle methods

All of these are **`suspend`** and return `Result<T>` from `io.getstream.result.Result` - handle both `Result.Success` and `Result.Failure`. The exception is `leave()`, which is synchronous.

| Method | Shape | Purpose |
|---|---|---|
| `call.create()` | `suspend Result<GetOrCreateCallResponse>` | Create the call on the backend without joining |
| `call.join(create: Boolean = false, ring: Boolean = false)` | `suspend Result<RtcSession>` | Join the call. `create = true` creates it if missing; `ring = true` triggers ringing for invited members |
| `call.ring()` | `suspend Result<GetCallResponse>` | Start an outgoing ringing call (does **not** join) |
| `call.accept()` | `suspend Result<AcceptCallResponse>` | Accept an incoming ringing call |
| `call.reject()` | `suspend Result<RejectCallResponse>` | Reject an incoming ringing call |
| `call.end()` | `suspend Result<Unit>` | End the call for all participants (host/owner permission required) |
| `call.leave()` | synchronous | Leave the local session - internal cleanup happens asynchronously |

Call them from a coroutine scope you own (Activity / ViewModel / `LifecycleScope`) - never from a `@Composable` body. Wrap the suspend call in `LaunchedEffect(call)` or kick off via `rememberCoroutineScope().launch { ... }`.

```kotlin
val scope = rememberCoroutineScope()
Button(onClick = {
    scope.launch {
        when (val result = call.join(create = true)) {
            is Result.Success -> { /* joined */ }
            is Result.Failure -> { /* surface error */ }
        }
    }
}) { Text("Join") }
```

### Call types

| Type | Use case |
|---|---|
| `default` | Standard peer-to-peer and small-group video calls |
| `audio_room` | Audio-only group rooms |
| `livestream` | One-to-many broadcasting |

Use `default` for most calling scenarios. `audio_room` and `livestream` have different permission and layout models.

---

## Call State

`Call.state` exposes Kotlin `StateFlow`s for everything you render. Collect them with `collectAsStateWithLifecycle()` in Compose.

```kotlin
val participants by call.state.participants.collectAsStateWithLifecycle()
val me by call.state.localParticipant.collectAsStateWithLifecycle()
val others by call.state.remoteParticipants.collectAsStateWithLifecycle()
val dominant by call.state.dominantSpeaker.collectAsStateWithLifecycle()
val activeSpeakers by call.state.activeSpeakers.collectAsStateWithLifecycle()
val connection by call.state.connection.collectAsStateWithLifecycle()
val ringing by call.state.ringingState.collectAsStateWithLifecycle()
```

`call.state.activeSpeakers` is a `StateFlow<List<ParticipantState>>` of everyone currently speaking (loudest first) - the primary input for an audio/voice visualization. `dominantSpeaker` is a single `StateFlow<ParticipantState?>` for the current loudest speaker.

### `ringingState` tracks the current ringing phase

`RingingState` is a sealed interface from `io.getstream.video.android.core.RingingState`:

| State | When |
|---|---|
| `Idle` | No active or pending call |
| `Incoming(acceptedByMe)` | Remote user is calling this device |
| `Outgoing(acceptedByCallee)` | Outgoing ringing call, waiting for others to join |
| `Active` | Active call session |
| `RejectedByAll` | Every callee declined the outgoing call |
| `TimeoutNoAnswer` | No callee picked up before the ring timeout |

Use the `RingingCallContent` Composable (see [Compose Components](#compose-components)) to switch between incoming, outgoing, and active UI without authoring the `when` yourself.

### `connection` tracks the realtime socket

`RealtimeConnection` is a sealed interface - match on it to drive reconnect banners or loading spinners:

| State | When |
|---|---|
| `PreJoin` | Call object exists, no socket yet |
| `InProgress` | Joining is in flight |
| `Joined(session)` | Joined; media setup in progress |
| `Connected` | Media flowing |
| `Reconnecting` | Network drop, SDK is recovering |
| `Disconnected` | Cleanly left |
| `Failed(error)` | Terminal failure |

### `ParticipantState` key fields

Each participant is a `ParticipantState`. The renderable bits are also `StateFlow`s - read them with `collectAsStateWithLifecycle()`:

| Property | Type | Description |
|---|---|---|
| `sessionId` | `String` | Unique session id (use as `key` in lists) |
| `userId.value` | `String` | Stable user id |
| `name` | `StateFlow<String>` | Display name |
| `image` | `StateFlow<String>` | Avatar URL |
| `video` | `StateFlow<ParticipantState.Video?>` | Video track + enabled flag |
| `audio` | `StateFlow<ParticipantState.Audio?>` | Audio track + enabled flag |
| `speaking` | `StateFlow<Boolean>` | Currently speaking |
| `dominantSpeaker` | `StateFlow<Boolean>` | Loudest active speaker |
| `videoEnabled` | `StateFlow<Boolean>` | Camera on |
| `audioEnabled` | `StateFlow<Boolean>` | Microphone on |
| `audioLevel` | `StateFlow<Float>` | Current audio level, `0f`..`1f` - drive a pulsing/scaling voice visualizer |
| `audioLevels` | `StateFlow<List<Float>>` | Rolling window (5 samples) of recent audio levels - smooth waveforms / equalizer bars |
| `userNameOrId` | `StateFlow<String>` | Display name, falling back to user id - handy for a "who's speaking" label |

Use `sessionId` as the stable key in `LazyColumn` / `LazyVerticalGrid` `items(...)` calls - `userId` can repeat if the same user joins twice.

For **audio-only / voice-agent UIs** (no camera), you typically don't render `video` at all - instead collect `call.state.activeSpeakers` plus each participant's `audioLevel` (a single value) or `audioLevels` (a smooth window) to animate a visualizer, and `userNameOrId` for a label. See the [Audio-Only Voice-Agent Blueprint](VIDEO-COMPOSE-blueprints.md#audio-only-voice-agent-blueprint).

### Client-level call routing

`StreamVideo.instance().state` also exposes `ringingCall: StateFlow<Call?>` and `activeCall: StateFlow<Call?>` for routing app-level UI (e.g. opening a full-screen incoming-call activity when a remote user calls):

```kotlin
val ringingCall by StreamVideo.instance().state.ringingCall.collectAsStateWithLifecycle()
val activeCall by StreamVideo.instance().state.activeCall.collectAsStateWithLifecycle()
```

---
---

## Reference Modules (Load Only What You Need)

| Module | Covers | Size |
|---|---|---:|
| [`VIDEO-COMPOSE-compose-components.md`](VIDEO-COMPOSE-compose-components.md) | Compose Components; Permissions; Customization | 11.2 KB |
