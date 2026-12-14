# VIDEO-COMPOSE - Compose Components

Part of [`VIDEO-COMPOSE.md`](VIDEO-COMPOSE.md).

## Compose Components

All Stream Video Composables must be hosted inside `VideoTheme { ... }` - calling them outside throws at runtime ("No colors provided!").

| Composable | Purpose |
|---|---|
| `VideoTheme(...)` | Theme + composition-locals wrapper. Wrap every Stream surface. |
| `CallContent(call)` | Drop-in active-call screen: app bar + participant layout + control bar |
| `RingingCallContent(call, onAcceptedContent = { ... })` | Auto-routes between `IncomingCallContent`, `OutgoingCallContent`, and the accepted/rejected/no-answer slots based on `ringingState` |
| `IncomingCallContent(call, isVideoType, ...)` | Incoming-ringing UI |
| `OutgoingCallContent(call, isVideoType, ...)` | Outgoing-ringing UI |
| `ParticipantsLayout(call, layoutType)` | Renders all participants in `DYNAMIC` / `SPOTLIGHT` / `GRID` layouts |
| `ParticipantVideo(call, participant, style)` | Renders a single participant's video track |
| `FloatingParticipantVideo(...)` | Picture-in-picture style local-participant tile |
| `ControlActions(call, onCallAction)` | Default mute / camera / leave / flip control bar |

### `CallContent` slots

`CallContent(call, ...)` exposes slot lambdas for the app bar, control bar, video grid, individual participant renderer, floating local-participant tile, and PiP content. The defaults already wire `ParticipantsLayout`, `ControlActions`, `CallAppBar`, and a permission handler - override only the slots you need.

> **Never guess slot names or default-content shapes.** Check the source (`stream-video-android-ui-compose/.../activecall/CallContent.kt`) before writing an override - slot lambdas evolve between versions.

### `CallAction` sealed interface

`onCallAction` receives a `CallAction` from `io.getstream.video.android.core.call.state.CallAction`. The default handler (`DefaultOnCallActionHandler`) already toggles camera/mic/speaker, flips the camera, and leaves the call. Override `onCallAction` only when you need extra behavior (analytics, custom navigation on `LeaveCall`, etc.):

| Action | Purpose |
|---|---|
| `ToggleMicrophone(isEnabled)` | Mute/unmute |
| `ToggleCamera(isEnabled)` | Camera on/off |
| `ToggleSpeakerphone(isEnabled)` | Speakerphone on/off |
| `FlipCamera` | Front/back camera flip |
| `LeaveCall` | Leave the local session |
| `AcceptCall` / `DeclineCall` / `CancelCall` | Ringing actions |
| `Reaction` / `ChooseLayout` / `ShowCallParticipantInfo` | UX helpers |

When you handle an action yourself, fall through to the default if you only want to add side effects:

```kotlin
onCallAction = { action ->
    when (action) {
        is LeaveCall -> { analytics.track("call_left"); call.leave(); finish() }
        else -> DefaultOnCallActionHandler.onCallAction(call, action)
    }
}
```

---

## Permissions

`CAMERA` and `RECORD_AUDIO` (and `BLUETOOTH_CONNECT` on Android 12+) are runtime permissions. The Compose SDK ships two helpers in `io.getstream.video.android.compose.permission`:

```kotlin
// One-shot: request permissions once when the Composable enters the composition
@Composable
fun JoinScreen(call: Call) {
    LaunchCallPermissions(call = call)
    // ... your join UI ...
}

// Stateful: control when to launch and react to results
@Composable
fun JoinScreen(call: Call) {
    val permissions = rememberCallPermissionsState(
        call = call,
        onAllPermissionsGranted = {
            call.join(create = true)
        },
    )

    Button(onClick = { permissions.launchPermissionRequest() }) {
        Text("Join")
    }
}
```

`CallContent` already invokes a `DefaultPermissionHandler` internally using the `permissions` parameter - pass a custom `VideoPermissionsState` only if you want a different request shape.

**Audio-only calls (voice agents, audio rooms):** `LaunchCallPermissions` / `rememberCallPermissionsState` request **both** `CAMERA` and `RECORD_AUDIO`, which is the wrong prompt for a mic-only experience. For audio-only, request just `RECORD_AUDIO` yourself - either the platform `ActivityResultContracts.RequestPermission`, or `LaunchPermissionRequest(permissions = listOf(Manifest.permission.RECORD_AUDIO)) { AllPermissionsGranted { ... } }` from the same package - then, after `join`, disable the camera track with `call.camera.setEnabled(false)` (keep `call.microphone` / `call.speaker` on). Joining a voice-agent call still uses `join(create = true)` so the call exists before your backend attaches the agent.

---

## Customization

### `VideoTheme`

`VideoTheme` is the entry point for colors, dimensions, typography, shapes, ripple, and reaction mapping. Build it once at the top of every Stream surface - `CallContent`, `RingingCallContent`, and friends require a hosting `VideoTheme`.

```kotlin
import io.getstream.video.android.compose.theme.VideoTheme
import io.getstream.video.android.compose.theme.StreamColors

@Composable
fun BrandVideoTheme(content: @Composable () -> Unit) {
    val colors = if (isSystemInDarkTheme()) {
        StreamColors.defaultColors()
    } else {
        StreamColors.defaultColors()  // override here when light/dark differ
    }
    VideoTheme(
        colors = colors,
        content = content,
    )
}
```

Read tokens at the call site via `VideoTheme.colors.<token>`, `VideoTheme.dimens.<token>`, etc.

### Custom participant rendering

`CallContent` accepts a `videoRenderer` lambda - replace the default `ParticipantVideo` to draw your own tile:

```kotlin
CallContent(
    call = call,
    videoRenderer = { videoModifier, videoCall, participant, videoStyle ->
        BrandedTile(
            modifier = videoModifier,
            call = videoCall,
            participant = participant,
        )
    },
)
```

Drop down to `ParticipantsLayout(call, layoutType, videoRenderer = ...)` when you want the SDK's grid/spotlight logic but a custom tile.

The lowest-level renderer is the standalone `VideoRenderer` composable (`io.getstream.video.android.compose.ui.components.video.VideoRenderer`) - it draws a single track and nothing else. Use it for a livestream host view or a fully custom layout:

```kotlin
val video by call.state.localParticipant.value?.video?.collectAsStateWithLifecycle() ?: return
VideoRenderer(modifier = Modifier.fillMaxSize(), call = call, video = video)
```

> **1.29.x API note:** the current `VideoRenderer` overload takes `video: ParticipantState.Media?` (plus an optional `videoRendererConfig`). The older overload with a `videoFallbackContent = { }` lambda is **deprecated** - configure the fallback via `rememberVideoRendererConfig(...)` instead of passing the lambda.

### Custom controls

Replace the bottom controls bar by passing your own `controlsContent`:

```kotlin
CallContent(
    call = call,
    controlsContent = { _ ->
        MyCustomControls(call = call)
    },
)
```

Inside the custom controls, drive call state with `call.camera`, `call.microphone`, `call.speaker`, and `call.leave()` - see [Call Controls](#call-controls).

---

## Call Controls

Toggle camera, microphone, and speaker during an active call. These read/write `StateFlow`s on the call's media managers:

```kotlin
val camOn by call.camera.isEnabled.collectAsStateWithLifecycle()
val micOn by call.microphone.isEnabled.collectAsStateWithLifecycle()
val speakerOn by call.speaker.isEnabled.collectAsStateWithLifecycle()

call.camera.setEnabled(!camOn)
call.microphone.setEnabled(!micOn)
call.speaker.setEnabled(!speakerOn)

// Front/back camera flip
call.camera.flip()

// Leave call (synchronous; cleanup runs internally)
call.leave()
```

`call.camera`, `call.microphone`, and `call.speaker` are stable for the lifetime of the `Call` - keep references in your ViewModel, not in `remember { ... }`.

---

## Troubleshooting

Source: [getstream.io/video/docs/android/advanced/troubleshooting/](https://getstream.io/video/docs/android/advanced/troubleshooting/)

### Connection issues

A failed WebSocket connection prevents calls from being established.

- **Expired token** - verify at [jwt.io](https://jwt.io). When using expiring tokens always supply a `tokenProvider` so the SDK can refresh automatically.
- **Wrong secret** - tokens must be signed with this app's secret. Tokens copied from docs use a demo secret and will be rejected.
- **User-token mismatch** - the token must be signed for the same user id passed to `StreamVideoBuilder(user = ...)`.

### Ringing call issues

- **App in foreground:** ringing UI shows via the active socket. Fix connection issues first.
- **App in background or killed:** requires a dashboard push provider, a push device generator on the builder, and a client built in `Application.onCreate` from a saved session - see the [Ringing with Push Blueprint](VIDEO-COMPOSE-blueprints.md#ringing-with-push-blueprint). Don't strip the SDK's call permissions or service from the merged manifest.
- **Calling yourself** - caller and callee must be different users; a user cannot ring themselves.
- **Unknown member** - the callee must have connected to Stream at least once so the platform knows their device token.
- **Reused call ID** - ringing fires only once per call ID. Use a fresh `UUID().toString()` (or a server-issued id) for every ringing call.

### Logs

Pass `loggingLevel` to `StreamVideoBuilder` to surface socket and SFU events in Logcat:

```kotlin
loggingLevel = LoggingLevel(priority = if ((applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE) != 0) Priority.DEBUG else Priority.ERROR)
```

Levels (from the `io.getstream.log.Priority` enum): `Priority.VERBOSE`, `DEBUG`, `INFO`, `WARN`, `ERROR`, `ASSERT`. There is **no** `Priority.NONE` - use `Priority.ERROR` (or `ASSERT`) for the quietest release logging. Configure it before `build()` returns; setting it after has no effect on existing connections.

---

## Gotchas

- **Build `StreamVideo` once in `Application.onCreate()`, before any Stream Composable renders.** `StreamVideoBuilder(...).build()` registers a singleton (a second build without `StreamVideo.removeClient()` leaks the previous instance); `StreamVideo.instance()` throws until that first build completes - use `instanceOrNull()` for code paths that may run pre-init.
- **Never instantiate the client in a `@Composable` body or `remember { ... }`.** It survives recompositions; recreating it tears down the WebSocket and orphans the active call.
- **Every Stream Composable needs a hosting `VideoTheme { ... }`.** Calling `CallContent`, `RingingCallContent`, etc. outside a `VideoTheme` throws "No colors provided!" at runtime.
- **All call lifecycle methods (`create`, `join`, `accept`, `reject`, `end`, `ring`) are `suspend` and return `Result<T>`.** Call them from a coroutine scope you own; never from a `@Composable` body. Handle `Result.Failure` - silently swallowing it leaves the UI stuck mid-state.
- **`call.leave()` is synchronous; the rest are not.** `leave()` is the right way to exit the local session - kicking off `end()` on the host side ends the call for everyone.
- **Use `sessionId` as the list key for participants, not `userId`.** The same user may join twice (multi-device); `sessionId` is unique per session.
- **Do not request `CAMERA` / `RECORD_AUDIO` lazily inside the call screen.** Use `LaunchCallPermissions(call)` (or `rememberCallPermissionsState`) before `call.join(...)` runs - joining without granted permissions starts the call but with disabled tracks.
