# VIDEO-COMPOSE-blueprints - Custom Participant Tile Blueprint

Part of [`VIDEO-COMPOSE-blueprints.md`](VIDEO-COMPOSE-blueprints.md).

## Custom Participant Tile Blueprint

Render a single participant's video track with a name overlay and a speaking border.

```kotlin
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import io.getstream.video.android.compose.ui.components.call.renderer.ParticipantVideo
import io.getstream.video.android.compose.ui.components.call.renderer.RegularVideoRendererStyle
import io.getstream.video.android.core.Call
import io.getstream.video.android.core.ParticipantState

@Composable
fun ParticipantTile(
    call: Call,
    participant: ParticipantState,
    modifier: Modifier = Modifier,
) {
    val name by participant.name.collectAsStateWithLifecycle()
    val isSpeaking by participant.speaking.collectAsStateWithLifecycle()

    Box(
        modifier = modifier
            .clip(RoundedCornerShape(12.dp))
            .border(
                width = if (isSpeaking) 2.dp else 0.dp,
                color = if (isSpeaking) Color.Green else Color.Transparent,
                shape = RoundedCornerShape(12.dp),
            ),
    ) {
        ParticipantVideo(
            call = call,
            participant = participant,
            style = RegularVideoRendererStyle(),
            modifier = Modifier.fillMaxSize(),
        )

        Text(
            text = name,
            color = Color.White,
            style = MaterialTheme.typography.labelSmall,
            modifier = Modifier
                .align(Alignment.BottomStart)
                .padding(8.dp)
                .background(Color.Black.copy(alpha = 0.5f), RoundedCornerShape(4.dp))
                .padding(horizontal = 6.dp, vertical = 2.dp),
        )
    }
}
```

**Wiring:**
- `ParticipantVideo` handles track attach/detach, mirroring for the local participant, and avatar fallback when the camera is off.
- `RegularVideoRendererStyle()` is the default style; subclasses (`ScreenSharingVideoRendererStyle`, etc.) live alongside it - verify against `stream-video-android-ui-compose/.../renderer/VideoRendererStyle.kt` before instantiating.
- Plug the tile into `CallContent` via the `videoRenderer` slot, or call it directly from a custom `ParticipantsLayout`.

---

## Participant Grid Blueprint

Custom layout: remote participants in a 2-column grid, local participant pinned as a floating tile.

```kotlin
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import io.getstream.video.android.core.Call

@Composable
fun ParticipantGrid(call: Call) {
    val remote by call.state.remoteParticipants.collectAsStateWithLifecycle()
    val me by call.state.localParticipant.collectAsStateWithLifecycle()

    Box(Modifier.fillMaxSize()) {
        LazyVerticalGrid(
            columns = GridCells.Fixed(2),
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(8.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            items(remote, key = { it.sessionId }) { participant ->
                ParticipantTile(
                    call = call,
                    participant = participant,
                    modifier = Modifier.aspectRatio(1f),
                )
            }
        }

        me?.let { local ->
            ParticipantTile(
                call = call,
                participant = local,
                modifier = Modifier
                    .align(Alignment.BottomEnd)
                    .padding(16.dp)
                    .size(width = 120.dp, height = 160.dp),
            )
        }
    }
}
```

**Wiring:**
- `remoteParticipants` excludes the local user - avoids showing your own video twice.
- Use `sessionId` as the `LazyVerticalGrid` `key` - `userId` can repeat across multi-device joins.
- For a layout that reacts to pinning and dominant speaker, prefer `ParticipantsLayout(call, layoutType = LayoutType.DYNAMIC)` from the SDK over rolling your own.

---

## Call Deep-link Blueprint

Push notifications and external deep links typically deliver `(callType, callId)`. Launch the call destination directly from the intent - skip the home screen.

```kotlin
class CallDeepLinkActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val callType = intent.getStringExtra(EXTRA_CALL_TYPE) ?: "default"
        val callId = intent.getStringExtra(EXTRA_CALL_ID) ?: run { finish(); return }

        val call = StreamVideo.instance().call(type = callType, id = callId)

        setContent {
            VideoTheme {
                LaunchCallPermissions(call = call)
                LaunchedEffect(call) { call.join(create = true) }

                CallContent(
                    call = call,
                    onBackPressed = { finish() },
                )
            }
        }
    }

    override fun onDestroy() {
        super.onDestroy()
        StreamVideo.instanceOrNull()
            ?.call(intent.getStringExtra(EXTRA_CALL_TYPE) ?: "default",
                   intent.getStringExtra(EXTRA_CALL_ID) ?: "")
            ?.leave()
    }

    companion object {
        const val EXTRA_CALL_TYPE = "callType"
        const val EXTRA_CALL_ID = "callId"

        fun createIntent(context: Context, callType: String, callId: String) =
            Intent(context, CallDeepLinkActivity::class.java)
                .putExtra(EXTRA_CALL_TYPE, callType)
                .putExtra(EXTRA_CALL_ID, callId)
    }
}
```

**Wiring:**
- `LaunchCallPermissions(call)` runs once when the Composable enters the composition; the permission dialog appears before `call.join` resolves.
- `LaunchedEffect(call)` ties the join coroutine to the Composable's lifecycle - leaving the screen cancels in-flight join.
- For incoming-call deep links delivered via push, prefer the SDK's `RingingCallContent` flow instead of jumping straight into `CallContent` - that keeps accept/reject UX consistent.

---

## Livestream Viewer Blueprint

Watch a livestream (e.g. one published via RTMP/OBS or from another device) with the drop-in `LivestreamPlayer`. The call type is `livestream`. A viewer can be anonymous.

```kotlin
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.runtime.Composable
import io.getstream.video.android.compose.permission.LaunchCallPermissions
import io.getstream.video.android.compose.theme.VideoTheme
import io.getstream.video.android.compose.ui.components.livestream.LivestreamPlayer
import io.getstream.video.android.core.Call
import io.getstream.video.android.core.StreamVideoBuilder
import io.getstream.video.android.model.User

class ViewerActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val client = StreamVideoBuilder(
            context = applicationContext,
            user = User.anonymous(),          // a viewer needs no named identity
            apiKey = "your_api_key",
            token = "your_viewer_token",
        ).build()

        val call = client.call("livestream", "your_call_id")
        setContent {
            VideoTheme {
                LaunchCallPermissions(call = call, onAllPermissionsGranted = { call.join() })
                LivestreamPlayer(call = call)
            }
        }
    }
}
```

**Wiring:**
- `LivestreamPlayer(call)` renders the host video plus a default overlay (live badge, viewer count, duration, pause/play). Customize with `overlayContent = { ... }` and/or `rendererContent = { ... }`; drop to `VideoRenderer` for a fully custom player.
- Viewer state lives on `call.state`: `totalParticipants` (viewer count), `duration`, `backstage` (true until the host goes live - viewers can't join a backstage call), `livestream` (the host video track as `StateFlow<ParticipantState.Media?>`).
- Publishing the source (RTMP push from OBS, or a broadcaster device) is a separate concern - see the broadcaster blueprint below.

---

## Livestream Broadcaster Blueprint

Broadcast a livestream **from the device camera** over WebRTC, using backstage -> go-live. The broadcaster's user needs a broadcast-capable role (`host` or `admin`). There is **no** drop-in broadcaster component - build the host screen from `call.state`.

Create the user with a broadcast role and get the `livestream` call (build the client once in `Application` per the [Application Class Blueprint](#application-class-blueprint)):

```kotlin
val user = User(id = "broadcaster_id", name = "Broadcaster", role = "host")
// ...StreamVideoBuilder(... user = user ...).build()
val call = StreamVideo.instance().call("livestream", "your_call_id")
```

Gate on camera + mic, then join in backstage and render the host screen:

```kotlin
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import io.getstream.video.android.compose.permission.LaunchPermissionRequest
import io.getstream.video.android.compose.theme.VideoTheme
import io.getstream.video.android.core.Call

@Composable
fun LiveHost(call: Call) {
    LaunchPermissionRequest(
        permissions = listOf(
            android.Manifest.permission.RECORD_AUDIO,
            android.Manifest.permission.CAMERA,
        ),
    ) {
        AllPermissionsGranted {
            LaunchedEffect(call) { call.join(create = true) }  // joins in backstage; goLive() opens it to viewers
            LiveHostContent(call = call)
        }
        NoneGranted { /* explain why camera + mic are required */ }
    }
}
```

`LiveHostContent` - camera preview via `VideoRenderer`, a backstage/live status header, and a start/stop button driven by `call.state.backstage`:

```kotlin
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Button
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Modifier
import io.getstream.video.android.compose.ui.components.video.VideoRenderer
import io.getstream.video.android.core.Call
import io.getstream.video.android.core.RealtimeConnection
import kotlinx.coroutines.launch

@Composable
fun LiveHostContent(call: Call) {
    val connection by call.state.connection.collectAsState()
    val backstage by call.state.backstage.collectAsState()
    val totalParticipants by call.state.totalParticipants.collectAsState()
    val duration by call.state.duration.collectAsState()
    val localParticipant by call.state.localParticipant.collectAsState()
    val video by (localParticipant?.video ?: return).collectAsState()
    val scope = rememberCoroutineScope()

    Scaffold(
        modifier = Modifier.fillMaxSize(),
        topBar = {
            when {
                connection == RealtimeConnection.Connected && !backstage ->
                    Text("Live - $totalParticipants watching - $duration")
                connection == RealtimeConnection.Connected ->
                    Text("The livestream is not started yet")
                connection is RealtimeConnection.Failed ->
                    Text("Connection failed")
            }
        },
        bottomBar = {
            Button(onClick = { scope.launch { if (backstage) call.goLive() else call.stopLive() } }) {
                Text(if (backstage) "Start Broadcast" else "Stop Broadcast")
            }
        },
    ) { padding ->
        VideoRenderer(
            modifier = Modifier.fillMaxSize().padding(padding),
            call = call,
            video = video,               // ParticipantState.Media? - the current overload; do NOT pass videoFallbackContent = {} (deprecated)
        )
    }
}
```

**Wiring:**
- **`call.goLive()` / `call.stopLive()`** flip `call.state.backstage`. Backstage is on by default for the `livestream` call type (configurable in the dashboard) - only after `goLive()` can regular viewers join. `goLive()` returns a `Result`; call it from a coroutine (`rememberCoroutineScope().launch { }`).
- **Role matters:** a plain `user` role can join but not broadcast/go-live. Build the broadcaster `User` with `role = "host"` (or `"admin"`).
- **`VideoRenderer` API (v1.29.x):** the current overload takes `video: ParticipantState.Media?` and a `videoRendererConfig`; the older `videoFallbackContent = { }` lambda overload is **deprecated** - prefer configuring the fallback via `rememberVideoRendererConfig(...)` rather than the deprecated slot.
- **Manifest:** `CAMERA` and `RECORD_AUDIO` are declared by the SDK library manifest and merge in automatically; you only add them if you want them as explicitly-required features. `INTERNET` likewise merges from the SDK.
- **Leaving:** call `call.leave()` when the host exits (stops the foreground service). `call.stopLive()` only ends the broadcast for viewers - it does **not** disconnect the host. Never call `end()` unless you intend to end the call for everyone.
- **Emulator caveat:** the emulator has no real camera (renders the virtual scene) and may hit ICE STUN/TURN errors reaching the SFU - verify broadcast on a physical device.

---

## Audio-Only Voice-Agent Blueprint

Build a mic-only voice experience (e.g. an AI voice assistant, or joining an audio room programmatically) where **there is no camera and no bundled call screen** - you visualize audio from `call.state`. Two things make this different from a normal video call:

1. **Runtime credentials.** The `apiKey` / `token` / `userId` often arrive from a backend at runtime (not baked in, not typed on a login screen), so `StreamVideoBuilder(...).build()` must be **deferred until the async fetch resolves** - do it in an owned scope (a ViewModel), not in `Application.onCreate()`.
2. **Mic-only permissions.** Request `RECORD_AUDIO` only; do not use `LaunchCallPermissions` (it also asks for `CAMERA`).

### Build the client after a runtime fetch (ViewModel-owned)

```kotlin
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import io.getstream.video.android.core.StreamVideo
import io.getstream.video.android.core.StreamVideoBuilder
import io.getstream.video.android.model.User
import kotlinx.coroutines.launch

class VoiceAgentViewModel : ViewModel() {

    fun connect(creds: Credentials) {                 // creds came from GET /credentials
        viewModelScope.launch {
            // Build once. StreamVideoBuilder registers a process singleton, so guard against
            // a rebuild on config-change/retry - reuse the existing client if present.
            val client = StreamVideo.instanceOrNull() ?: StreamVideoBuilder(
                context = appContext,
                apiKey = creds.apiKey,
                user = User(id = creds.userId, name = creds.userId),
                token = creds.token,
            ).build()

            val call = client.call(creds.callType, creds.callId)
            call.join(create = true)                   // create=true: call exists before the agent attaches
            call.camera.setEnabled(false)              // audio-only: no camera track
            call.microphone.setEnabled(true)
            call.speaker.setEnabled(true)
            // ...expose `call` as state for the UI, then POST /{callType}/{callId}/connect to your backend...
        }
    }

    override fun onCleared() {
        StreamVideo.instanceOrNull()?.let { viewModelScope.launch { it.call(/*type*/, /*id*/).leave() } }
    }
}
```

### Request mic-only permission (no camera prompt)

```kotlin
import io.getstream.video.android.compose.permission.LaunchPermissionRequest

@Composable
fun VoiceAgentGate(onGranted: () -> Unit) {
    LaunchPermissionRequest(permissions = listOf(android.Manifest.permission.RECORD_AUDIO)) {
        AllPermissionsGranted { onGranted() }
        NoneGranted { /* explain why the mic is required */ }
    }
}
// Or the platform API: rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { ... }
```

### Visualize who's talking (the audio flows)

```kotlin
@Composable
fun AudioVisualizer(call: Call) {
    val activeSpeakers by call.state.activeSpeakers.collectAsStateWithLifecycle()
    val speaker = activeSpeakers.firstOrNull()
    val level by (speaker?.audioLevel ?: MutableStateFlow(0f)).collectAsStateWithLifecycle()
    val name by (speaker?.userNameOrId ?: MutableStateFlow("")).collectAsStateWithLifecycle()

    // Scale/pulse a circle by `level` (0f..1f); label it with `name`.
    Box(
        modifier = Modifier
            .size((80 + level * 120).dp)
            .clip(CircleShape)
            .background(VideoTheme.colors.brandPrimary),
        contentAlignment = Alignment.Center,
    ) { Text(if (name.isBlank()) "Listening..." else "$name speaking") }
}
```

**Wiring:**
- **`call.state.activeSpeakers`** (`StateFlow<List<ParticipantState>>`, loudest first) is the primary input; for an agent UI the agent is usually the first active speaker. Per participant, **`audioLevel`** (`StateFlow<Float>` 0f..1f) drives a single pulsing shape and **`audioLevels`** (`StateFlow<List<Float>>`, a 5-sample window) drives a smooth waveform/equalizer. **`userNameOrId`** gives a label without a null dance.
- **Never** collect a nullable flow with `by` directly - fall back to a `MutableStateFlow(default)` (as above) or guard with `?.let`, so recomposition stays stable when there's no active speaker.
- Build the client in the **ViewModel**, not `Application`, precisely because credentials are async here - this is the one sanctioned exception to the "build in Application" rule. Still build **once** (`instanceOrNull()` guard) and `leave()` on `onCleared()`.
- The backend contract (`GET /credentials`, `POST /{callType}/{callId}/connect`) and any HTTP client (Retrofit, Ktor) are ordinary app code - not part of this skill. For a localhost dev backend on the emulator, use `http://10.0.2.2:3000/` and add a `network_security_config.xml` permitting cleartext to that host.
