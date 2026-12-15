# VIDEO-COMPOSE-blueprints - Home / Join-or-Start Call Blueprint

Part of [`VIDEO-COMPOSE-blueprints.md`](VIDEO-COMPOSE-blueprints.md).

## Home / Join-or-Start Call Blueprint

Lets the user enter a call ID to join an existing call, or start a new one. Permissions are requested up front so `call.join(...)` does not silently start with disabled tracks.

```kotlin
import androidx.compose.runtime.*
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import io.getstream.result.Result
import io.getstream.video.android.compose.permission.LaunchCallPermissions
import io.getstream.video.android.compose.theme.VideoTheme
import io.getstream.video.android.core.Call
import io.getstream.video.android.core.StreamVideo
import kotlinx.coroutines.launch
import java.util.UUID

@Composable
fun HomeScreen(
    onJoined: (Call) -> Unit,
    onLogout: () -> Unit,
) {
    val streamVideo = StreamVideo.instance()
    val scope = rememberCoroutineScope()
    var callId by remember { mutableStateOf("") }
    var error by remember { mutableStateOf<String?>(null) }
    var pendingCall by remember { mutableStateOf<Call?>(null) }

    pendingCall?.let { LaunchCallPermissions(call = it) }

    Column(
        modifier = Modifier.fillMaxSize().padding(24.dp),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text("Video Call", style = MaterialTheme.typography.headlineMedium)
        Spacer(Modifier.height(16.dp))
        OutlinedTextField(
            value = callId,
            onValueChange = { callId = it },
            label = { Text("Call ID") },
        )
        Spacer(Modifier.height(8.dp))
        Button(
            enabled = callId.isNotBlank(),
            onClick = {
                val call = streamVideo.call(type = "default", id = callId)
                pendingCall = call
                scope.launch {
                    when (val result = call.join(create = true)) {
                        is Result.Success -> onJoined(call)
                        is Result.Failure -> error = result.value.message
                    }
                }
            },
        ) { Text("Join Call") }
        Spacer(Modifier.height(8.dp))
        Button(
            onClick = {
                val call = streamVideo.call(type = "default", id = UUID.randomUUID().toString())
                pendingCall = call
                scope.launch {
                    when (val result = call.join(create = true)) {
                        is Result.Success -> onJoined(call)
                        is Result.Failure -> error = result.value.message
                    }
                }
            },
        ) { Text("New Call") }
        error?.let {
            Spacer(Modifier.height(16.dp))
            Text(it, color = MaterialTheme.colorScheme.error)
        }
        Spacer(Modifier.height(24.dp))
        TextButton(onClick = onLogout) { Text("Sign out") }
    }
}
```

**Wiring:**
- `streamVideo.call("default", id)` returns the same `Call` instance for the same `(type, id)` pair - safe to call repeatedly.
- `call.join(create = true)` joins an existing call or creates one if it does not exist (no ringing).
- `LaunchCallPermissions(call)` requests `CAMERA` / `RECORD_AUDIO` (and `BLUETOOTH_CONNECT` on Android 12+) - wire it as soon as you have a `Call` so permissions are granted before `join` resolves.
- `runCatching` is not enough here - `call.join` returns `Result.Failure` on protocol errors; surface its `.value.message` instead of waiting for an exception.

---

## Active Call Blueprint (CallContent)

`CallContent` is the complete in-call screen with participant grid, app bar, and controls. Use it unless you are building a fully custom layout. Pass the same `Call` instance you obtained for `join(...)` - never construct a second one.

```kotlin
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import io.getstream.video.android.compose.theme.VideoTheme
import io.getstream.video.android.compose.ui.components.call.activecall.CallContent
import io.getstream.video.android.compose.ui.components.call.renderer.LayoutType
import io.getstream.video.android.core.StreamVideo

class CallActivity : ComponentActivity() {

    private val callId: String
        get() = intent.getStringExtra(KEY_CALL_ID) ?: error("Missing call id")

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val call = StreamVideo.instance().call(type = "default", id = callId)

        setContent {
            VideoTheme {
                CallContent(
                    call = call,
                    layout = LayoutType.DYNAMIC,
                    onBackPressed = { finish() },
                )
            }
        }
    }

    override fun onDestroy() {
        super.onDestroy()
        // Use leave() - end() terminates the call for everyone.
        StreamVideo.instanceOrNull()?.call("default", callId)?.leave()
    }

    companion object {
        private const val KEY_CALL_ID = "callId"
        fun createIntent(context: Context, callId: String) =
            Intent(context, CallActivity::class.java).putExtra(KEY_CALL_ID, callId)
    }
}
```

**Wiring:**
- `LayoutType` lives in `io.getstream.video.android.compose.ui.components.call.renderer` - values: `DYNAMIC`, `SPOTLIGHT`, `GRID`.
- `CallContent` already wires `appBarContent`, `controlsContent`, a default `videoRenderer`, and a permission handler from `permissions = rememberCallPermissionsState(call)`. Override slots only when you need to.
- Do **not** wrap `CallContent` in a `Scaffold` - it ships its own Scaffold internally. Use the `appBarContent` / `controlsContent` slots instead.
- `onCallAction` defaults to `DefaultOnCallActionHandler.onCallAction(call, action)` which already handles mic/camera/speaker toggles and `LeaveCall`. Override only to add side effects (analytics, custom navigation on leave).

---

## Ringing Call Blueprint

`RingingCallContent` reads `call.state.ringingState` and routes between `IncomingCallContent`, `OutgoingCallContent`, and your accepted / rejected / no-answer slots. Pair it with the client-level `ringingCall` flow to surface incoming calls from anywhere in the app.

### Surfacing an incoming call from the app shell

```kotlin
@Composable
fun AppShell(content: @Composable () -> Unit) {
    val streamVideo = StreamVideo.instance()
    val ringingCall by streamVideo.state.ringingCall.collectAsStateWithLifecycle()

    VideoTheme {
        Box(Modifier.fillMaxSize()) {
            content()

            ringingCall?.let { call ->
                RingingCallContent(
                    call = call,
                    isVideoType = true,
                    onAcceptedContent = {
                        // Route into the active-call screen
                        ActiveCallScreen(call = call)
                    },
                    onRejectedContent = { /* dismiss */ },
                    onNoAnswerContent = { /* show "no answer" */ },
                    onBackPressed = { call.leave() },
                )
            }
        }
    }
}
```

### Starting an outgoing ringing call

```kotlin
@Composable
fun RingPeerButton(peerId: String) {
    val streamVideo = StreamVideo.instance()
    val scope = rememberCoroutineScope()

    Button(onClick = {
        val call = streamVideo.call(type = "default", id = UUID.randomUUID().toString())
        scope.launch {
            // create + ring in one shot
            call.create(
                memberIds = listOf(streamVideo.userId, peerId),
                ring = true,
            )
        }
    }) { Text("Call $peerId") }
}
```

`Call.create(...)` accepts both `memberIds` and `ring` named args (plus optional `members`, `custom`, `settings`, `team`, `notify`, `video`); the same effect can be achieved with `call.create(memberIds = ...)` followed by `call.ring()` if you need to defer ringing.

### Accepting / rejecting an incoming call manually

```kotlin
val scope = rememberCoroutineScope()

Button(onClick = { scope.launch { call.accept(); call.join() } }) { Text("Accept") }
Button(onClick = { scope.launch { call.reject(); call.leave() } }) { Text("Reject") }
```

**Wiring:**
- `call.accept()` records acceptance with the backend; you still need to call `join()` to actually enter the media session.
- `call.reject()` rejects the call for the current user; pair with `leave()` to drop any local references.
- `RingingCallContent` exposes `onIncomingContent` and `onOutgoingContent` slots if you want to fully replace the default ringing UIs - match the lambda signatures defined in the SDK source.
- `onAcceptedContent` is **required** (no default).
- This section rings only while the app is open and connected. For calls that ring with the app in the background or killed, also follow the [Ringing with Push Blueprint](#ringing-with-push-blueprint).

---

## Ringing with Push Blueprint

Calls that ring when the app is in the background or killed. Four pieces must all be in place, and a missing one fails silently - the phone just doesn't ring:

1. a Firebase push provider in the Stream dashboard
2. the Firebase push artifact and a `FirebasePushDeviceGenerator` on the builder
3. a saved session, so `Application.onCreate` can build the client before the push is handled
4. an incoming-call screen that can open over the lock screen

**1. Dashboard push provider.** It needs the Firebase service-account JSON (Firebase console -> Project settings -> Service accounts). Create a Firebase provider named `firebase` in the dashboard (Push Notifications -> New Configuration), or with `getstream api UpsertPushProvider` (`--schema` prints the body). The JSON and the app's `google-services.json` come from the user - never invent them.

**2. Gradle.** Add the Firebase push artifact and the Google services plugin:

```kotlin
// app/build.gradle.kts
plugins {
    id("com.google.gms.google-services")
}

dependencies {
    implementation("io.getstream:stream-video-android-ui-compose:<video-version>")
    implementation("io.getstream:stream-android-push-firebase:<push-version>")
}
```

- `<push-version>`: the `stream-android-push` version the Video SDK already pulls in (`./gradlew :app:dependencies --configuration debugRuntimeClasspath | grep stream-android-push`), so the push modules stay on one version. Versions newer than Maven Central's are only on Stream's Maven repository (`maven("https://stream-io-repo.com")` under `dependencyResolutionManagement.repositories`).
- Google services plugin: declare it in the root `plugins` block with `apply false`; the current version is the `<release>` in `https://dl.google.com/dl/android/maven2/com/google/gms/google-services/maven-metadata.xml`.
- `google-services.json` goes in the app module. The build fails without it: until the user adds theirs, leave the plugin unapplied and tell them the app won't ring until it's there.

**3. Session and client.** Save the user and last token at login, and build the client from them in `Application.onCreate` - no network call there. A push that arrives before `build()` is dropped ("StreamVideo is not initialised"). The token is a credential: keep it in app-private storage, as below.

```kotlin
package com.example.streamvideo

import android.app.Application
import android.content.Context
import io.getstream.android.push.firebase.FirebasePushDeviceGenerator
import io.getstream.video.android.core.StreamVideo
import io.getstream.video.android.core.StreamVideoBuilder
import io.getstream.video.android.core.notifications.NotificationConfig
import io.getstream.video.android.core.socket.common.token.TokenProvider
import io.getstream.video.android.model.User

// BuildConfig.STREAM_API_KEY comes from `getstream env` (see credentials.md).

data class Session(val userId: String, val name: String, val token: String)

class SessionStore(context: Context) {
    private val prefs = context.getSharedPreferences("stream_session", Context.MODE_PRIVATE)

    fun load(): Session? {
        val userId = prefs.getString("user_id", null) ?: return null
        val token = prefs.getString("token", null) ?: return null
        return Session(userId, prefs.getString("name", userId) ?: userId, token)
    }

    fun save(session: Session) {
        prefs.edit()
            .putString("user_id", session.userId)
            .putString("name", session.name)
            .putString("token", session.token)
            .apply()
    }

    fun saveToken(token: String) = prefs.edit().putString("token", token).apply()

    fun clear() = prefs.edit().clear().apply()
}

object StreamSession {
    // Must match the provider name in the Stream dashboard.
    private const val PUSH_PROVIDER_NAME = "firebase"

    fun connect(context: Context, session: Session) {
        // Already built for this process. Logout (below) removes the client
        // before a different user connects.
        if (StreamVideo.isInstalled) return
        val store = SessionStore(context)
        StreamVideoBuilder(
            context = context.applicationContext,
            apiKey = BuildConfig.STREAM_API_KEY,
            user = User(id = session.userId, name = session.name),
            token = session.token,
            // With expiring tokens from your backend: called when the token
            // expires. Omit it for a never-expiring `getstream token`.
            tokenProvider = object : TokenProvider {
                override suspend fun loadToken(): String =
                    yourAuthService.fetchVideoToken(session.userId).also(store::saveToken)
            },
            notificationConfig = NotificationConfig(
                pushDeviceGenerators = listOf(
                    FirebasePushDeviceGenerator(
                        providerName = PUSH_PROVIDER_NAME,
                        context = context.applicationContext,
                    ),
                ),
            ),
        ).build()
    }
}

class App : Application() {
    override fun onCreate() {
        super.onCreate()
        val store = SessionStore(this)
        val session = store.load() ?: return
        // build() throws on a blank key or token; don't crash every launch on a bad session.
        runCatching { StreamSession.connect(this, session) }.onFailure { store.clear() }
    }
}
```

At login, connect first and save the session only once `build()` returned: `StreamSession.connect(context, session)` then `SessionStore(context).save(session)` (see [Login / Connect User Blueprint](#login--connect-user-blueprint)).

`build()` connects in the background and only logs a failure. Don't watch for `ConnectionState.Failed`: the client doesn't set it for its socket, and a rejected token ends as `ConnectionState.Disconnected`, the same state as a logout or a lost network. The `tokenProvider` covers expired tokens.

At logout, delete the device, remove the client, and clear the session. Don't tear down on a failed delete: the device would stay registered to this user and keep ringing for them. In the [Root Navigation Blueprint](#root-navigation-blueprint), call this from `onLogout` in place of the inline teardown, so the session is cleared too.

```kotlin
import io.getstream.result.Result
import kotlinx.coroutines.flow.first

suspend fun logout(context: Context): Boolean {
    val streamVideo = StreamVideo.instanceOrNull() ?: return true
    val device = streamVideo.getDevice().first()
    if (device != null && streamVideo.deleteDevice(device) is Result.Failure) return false
    StreamVideo.removeClient()
    SessionStore(context).clear()
    return true
}
```

**4. Incoming-call screen.** The Compose SDK registers `ComposeStreamCallActivity` for the incoming, accept, and outgoing call actions, with `showWhenLocked` and `turnScreenOn`, so a push opens it with no manifest changes. It handles accept, reject, permissions, and leaving. Use it as the only incoming UI: don't also render `RingingCallContent` from `state.ringingCall` in an app shell, or the app shows two incoming screens while it's open. Start outgoing calls through it too:

```kotlin
import android.content.Context
import io.getstream.video.android.compose.ui.ComposeStreamCallActivity
import io.getstream.video.android.core.notifications.NotificationHandler
import io.getstream.video.android.model.StreamCallId
import io.getstream.video.android.ui.common.StreamCallActivity
import java.util.UUID

fun startOutgoingCall(context: Context, calleeIds: List<String>) {
    context.startActivity(
        StreamCallActivity.callIntent(
            context = context,
            // A new ID per ringing call: a call ID rings only once.
            cid = StreamCallId(type = "default", id = UUID.randomUUID().toString()),
            members = calleeIds,
            leaveWhenLastInCall = true,
            action = NotificationHandler.ACTION_OUTGOING_CALL,
            clazz = ComposeStreamCallActivity::class.java,
        ),
    )
}
```

**Wiring:**
- The SDK asks for `POST_NOTIFICATIONS` on launch (`NotificationConfig.requestPermissionOnAppLaunch`); without it no ringing notification shows on Android 13+.
- Don't remove `USE_FULL_SCREEN_INTENT`, `FOREGROUND_SERVICE_PHONE_CALL`, or `POST_NOTIFICATIONS` from the merged manifest with `tools:node="remove"`.
- A custom `FirebaseMessagingService` must forward to `FirebaseMessagingDelegate.handleRemoteMessage` and register new tokens with `FirebaseMessagingDelegate.registerFirebaseToken` - see `getstream docs video/android`, `advanced/incoming-calls/push-providers/firebase.md`.
- To replace the SDK call screen, subclass `ComposeStreamCallActivity` and give the subclass the same intent actions, `showWhenLocked`, and `turnScreenOn` - see `advanced/incoming-calls/push-notifications.md`.
- Test on two physical devices. Both users log in once first, which registers their devices; a user who never logged in has nothing to ring. Then swipe the app away on one and ring it from the other.

---

## Custom Call Controls Blueprint

Replace the SDK's default controls bar with your own. Drive call state through `call.camera`, `call.microphone`, `call.speaker`, and `call.leave()`.

```kotlin
import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import io.getstream.video.android.core.Call
import kotlinx.coroutines.launch

@Composable
fun CustomCallControls(call: Call) {
    val isCameraOn by call.camera.isEnabled.collectAsStateWithLifecycle()
    val isMicOn by call.microphone.isEnabled.collectAsStateWithLifecycle()

    Row(
        Modifier.fillMaxWidth().padding(16.dp),
        horizontalArrangement = Arrangement.SpaceEvenly,
    ) {
        IconButton(onClick = { call.microphone.setEnabled(!isMicOn) }) {
            Icon(
                imageVector = if (isMicOn) Icons.Default.Mic else Icons.Default.MicOff,
                contentDescription = "Mic",
            )
        }
        IconButton(onClick = { call.camera.setEnabled(!isCameraOn) }) {
            Icon(
                imageVector = if (isCameraOn) Icons.Default.Videocam else Icons.Default.VideocamOff,
                contentDescription = "Camera",
            )
        }
        IconButton(onClick = { call.camera.flip() }) {
            Icon(Icons.Default.Cameraswitch, contentDescription = "Flip camera")
        }
        IconButton(onClick = { call.leave() }) {
            Icon(Icons.Default.CallEnd, contentDescription = "Leave", tint = MaterialTheme.colorScheme.error)
        }
    }
}
```

Wire the custom bar via `CallContent(controlsContent = { CustomCallControls(it) })`.

**Wiring:**
- `call.camera.setEnabled(...)` / `call.microphone.setEnabled(...)` accept a `Boolean`. The internal `StateFlow<Boolean>` flips automatically - collect it for UI.
- `call.camera.flip()` is synchronous - call it directly from the click handler. (The internal `flipInternal()` it delegates to is suspend, but the public API is not.)
- `call.leave()` is synchronous; the rest of teardown happens internally.

---
