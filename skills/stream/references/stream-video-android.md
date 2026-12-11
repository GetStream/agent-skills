# Stream Video - Android Quick Reference

Kotlin + Jetpack Compose video calling, ringing, and livestreaming with `stream-video-android-ui-compose` (v1).

## Install & Setup

Stream Android artifacts are published to Stream's Maven repository (`https://stream-io-repo.com`). Requires `minSdk >= 24`.

```kotlin
// settings.gradle.kts
dependencyResolutionManagement {
    repositories { google(); mavenCentral(); maven("https://stream-io-repo.com") }
}

// app/build.gradle.kts (Compose artifact pulls in stream-video-android-core transitively)
dependencies {
    implementation("io.getstream:stream-video-android-ui-compose:<latest>")
    // Optional HLS viewer playback: implementation("io.getstream:stream-video-android-hls:<latest>")
}
```

Mandatory manifest permissions (`CAMERA`, `RECORD_AUDIO`, foreground service) are merged automatically from the SDK library manifest. Request runtime permissions before joining via `LaunchCallPermissions(call)` or `rememberCallPermissionsState(call)` (for audio-only calls, request `Manifest.permission.RECORD_AUDIO` only).

## Client Init & Auth

Build the `StreamVideo` singleton once in `Application.onCreate()` (never in a `@Composable`, `remember`, or `Activity.onCreate()`). Retrieve it anywhere with `StreamVideo.instance()` or `StreamVideo.instanceOrNull()`.

```kotlin
import android.app.Application
import io.getstream.video.android.core.StreamVideo
import io.getstream.video.android.core.StreamVideoBuilder
import io.getstream.video.android.core.socket.common.token.TokenProvider
import io.getstream.video.android.model.User

class App : Application() {
    override fun onCreate() {
        super.onCreate()
        val user = User(id = "alice", name = "Alice", image = "https://example.com/a.png")
        val tokenProvider = object : TokenProvider {
            override suspend fun loadToken(): String = authRepo.fetchVideoToken(user.id)
        }
        StreamVideoBuilder(
            context = applicationContext,
            apiKey = BuildConfig.STREAM_API_KEY,
            user = user,
            token = initialToken,
            tokenProvider = tokenProvider,
        ).build()
    }
}
```

Logout / user switch (delete push device first so the old user's calls stop ringing, then clear singleton):

```kotlin
val sv = StreamVideo.instance()
sv.getDevice().first()?.let { sv.deleteDevice(it) }
StreamVideo.removeClient()
```

## Creating & Joining Calls

Call types: `"default"`, `"livestream"`, `"audio_room"`, `"audio_call"`, `"agent"`. All lifecycle methods except `leave()` are `suspend` and return `io.getstream.result.Result<T>`.

```kotlin
val call = StreamVideo.instance().call(type = "default", id = "call-123")

// Inside a ViewModel / lifecycle coroutine scope (never a Composable body):
when (val res = call.join(create = true)) {
    is Result.Success -> { /* joined */ }
    is Result.Failure -> { /* surface res.value */ }
}

call.leave()           // synchronous local exit
// call.end()          // suspend; terminates call for all (requires permission)
```

## Call UI & Media Controls

Wrap every Stream Video Composable in `VideoTheme { ... }`. Use `CallContent` for a drop-in active call screen (`ParticipantsLayout` + `ControlActions` + `CallAppBar`).

```kotlin
import io.getstream.video.android.compose.theme.VideoTheme
import io.getstream.video.android.compose.ui.components.call.activecall.CallContent

@Composable
fun CallScreen(call: Call, onExit: () -> Unit) {
    VideoTheme {
        CallContent(call = call, onBackPressed = { call.leave(); onExit() })
    }
}
```

Collect `StateFlow`s with `collectAsStateWithLifecycle()`:

```kotlin
val participants by call.state.participants.collectAsStateWithLifecycle() // key lists by p.sessionId
val connection by call.state.connection.collectAsStateWithLifecycle()
val camOn by call.camera.isEnabled.collectAsStateWithLifecycle()
val micOn by call.microphone.isEnabled.collectAsStateWithLifecycle()
val speakerOn by call.speaker.isEnabled.collectAsStateWithLifecycle()

call.camera.setEnabled(!camOn)     // call.camera.flip() swaps front/back
call.microphone.setEnabled(!micOn)
call.speaker.setEnabled(!speakerOn)
// Screen share: pass MediaProjection ActivityResult intent data to call.startScreenSharing(data) / call.stopScreenSharing()
```

## Ringing / Livestream Basics

```kotlin
// Outgoing ring (fresh UUID per ring; include caller in memberIds)
val ringCall = StreamVideo.instance().call("default", UUID.randomUUID().toString())
ringCall.create(ring = true, memberIds = listOf("caller-id", "callee-id"))
// Observe client.state.ringingCall and render RingingCallContent(call, onAcceptedContent = { ... })
// Accept: call.accept(); call.join() | Reject/cancel: call.reject(); call.leave()

// Livestream host & viewer
val live = StreamVideo.instance().call("livestream", "live-1")
live.join(create = true)
live.goLive() // viewers can now join; check call.state.backstage and call.state.endedAt
// Drop-in viewer: LivestreamPlayer(call = live)
```

## Common Pitfalls

- **Missing `VideoTheme { ... }`**: rendering `CallContent`, `RingingCallContent`, or `ParticipantVideo` outside `VideoTheme` throws `"No colors provided!"` at runtime.
- **Wrong Maven repository**: Stream publishes current releases to `https://stream-io-repo.com`; Maven Central only has older versions.
- **Rebuilding without `StreamVideo.removeClient()`**: calling `StreamVideoBuilder(...).build()` twice leaks the first singleton; always call `removeClient()` on logout/switch.
- **Ignoring `Result.Failure` on `join()`**: `create`, `join`, `accept`, `reject`, `ring`, and `end` return `Result<T>` rather than throwing; unchecked failures leave UI stuck.
- **Keying participant lists by `userId`**: always use `participant.sessionId` so multi-device joins do not collide.
- **Reused call IDs for ringing**: ringing only fires once per call ID; generate a fresh `UUID.randomUUID().toString()` per ring, and never ring yourself.

## Deeper Docs

```bash
d=$(getstream docs video/android)
cat "$d/INDEX.md"
```
