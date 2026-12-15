# Video Compose - Screen Blueprints

Load only the section you are implementing. For setup, client initialization, permissions, and gotchas, see [VIDEO-COMPOSE.md](VIDEO-COMPOSE.md).

Per [`RULES.md`](../RULES.md) -> *Blueprints are mandatory, on every turn*: any Stream Video screen, Composable, ringing handler, deep-link route, or UI customization must be preceded by reading the matching section below - including on follow-up turns inside an existing session.

---

## Request -> Blueprint section

Use this table to resolve a user request to the section(s) you must read before writing code. If multiple rows match, read all of them. If none match, say so explicitly instead of improvising.

| User request signal | Section(s) to read |
|---|---|
| "set up Stream Video", "initialize StreamVideo", `Application` class, manifest wiring | [Application Class Blueprint](#application-class-blueprint) |
| "login screen", "sign in to call", connect user before joining a call | [Login / Connect User Blueprint](#login--connect-user-blueprint) |
| "navigate between screens", "skip login if already logged in", root host, app entry | [Root Navigation Blueprint](#root-navigation-blueprint) |
| "join a call", "call lobby", "enter call ID", join-or-create flow | [Home / Join-or-Start Call Blueprint](#home--join-or-start-call-blueprint) |
| "active call screen", `CallContent`, in-call UI, layout switcher | [Active Call Blueprint (CallContent)](#active-call-blueprint-callcontent) |
| "ringing", incoming call, outgoing call, accept/decline, `RingingCallContent` | [Ringing Call Blueprint](#ringing-call-blueprint) |
| ring when the app is closed or in the background, call push notifications, "phone doesn't ring", Firebase for calls | [Ringing with Push Blueprint](#ringing-with-push-blueprint) |
| "custom controls", mic/camera/leave bar, replace control buttons | [Custom Call Controls Blueprint](#custom-call-controls-blueprint) |
| "custom participant tile", custom video renderer, participant overlay | [Custom Participant Tile Blueprint](#custom-participant-tile-blueprint) |
| "participant grid", custom layout, local PiP | [Participant Grid Blueprint](#participant-grid-blueprint) |
| "theme", colors, dark mode, `VideoTheme` | [VIDEO-COMPOSE.md -> Customization -> VideoTheme](VIDEO-COMPOSE.md#videotheme) |
| "Chat + Video", combined app, in-call chat | [VIDEO-COMPOSE.md -> Gotchas](VIDEO-COMPOSE.md#gotchas) (the "Chat + Video coexist" bullet) |
| "deep link", push notification -> call, intent extras for `cid` / call id | [Call Deep-link Blueprint](#call-deep-link-blueprint) |
| "watch a livestream", "livestream viewer", `LivestreamPlayer`, RTMP/OBS stream, viewer count | [Livestream Viewer Blueprint](#livestream-viewer-blueprint) |
| "broadcast a livestream", "go live from the device", `livestream` call, backstage, `goLive` / `stopLive`, host/broadcaster screen | [Livestream Broadcaster Blueprint](#livestream-broadcaster-blueprint) |
| "voice agent", "AI voice assistant", audio-only call, audio visualization / speaking indicator, mic-only, fetch credentials from a backend at runtime | [Audio-Only Voice-Agent Blueprint](#audio-only-voice-agent-blueprint) |

If the request is something not covered, do not fabricate APIs - say the blueprint is not bundled and fall back per [`RULES.md`](../RULES.md).

---

## Application Class Blueprint

Build `StreamVideo` once in `Application.onCreate()`. The builder registers a process-wide singleton; retrieve it elsewhere via `StreamVideo.instance()`.

```kotlin
package com.example.streamvideo

import android.app.Application
import android.content.pm.ApplicationInfo
import io.getstream.log.Priority
import io.getstream.video.android.core.StreamVideoBuilder
import io.getstream.video.android.core.logging.LoggingLevel
import io.getstream.video.android.model.User

class App : Application() {
    override fun onCreate() {
        super.onCreate()

        val user = User(
            id = "your-user-id",
            name = "Your Name",
            image = "https://example.com/avatar.png",
        )

        StreamVideoBuilder(
            context = applicationContext,
            apiKey = "your_api_key",
            user = user,
            token = "your_static_token_here",
            loggingLevel = LoggingLevel(
                priority = if ((applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE) != 0) Priority.DEBUG else Priority.ERROR,
            ),
        ).build()
    }
}
```

Register it in `AndroidManifest.xml`:

```xml
<application
    android:name=".App"
    android:label="@string/app_name">
    <!-- activities ... -->
</application>
```

**Wiring:**
- `Application.onCreate()` runs before any Activity, so `StreamVideo.instance()` is safe to call from any Composable lifecycle.
- `CAMERA`, `RECORD_AUDIO`, `BLUETOOTH_CONNECT`, `MODIFY_AUDIO_SETTINGS`, and `FOREGROUND_SERVICE` are merged in from the SDK manifest - do not redeclare them.
- For combined Chat + Video apps, build both clients here in the same `onCreate`.

---

## Login / Connect User Blueprint

Stream Video's "connect user" is `StreamVideoBuilder(... user = ..., token = ...).build()` - there is no separate `connectUser` call like Chat. To support a login screen, defer the `build()` until after the user picks an identity.

```kotlin
import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.runtime.*
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import io.getstream.video.android.compose.theme.VideoTheme
import io.getstream.video.android.core.StreamVideo
import io.getstream.video.android.core.StreamVideoBuilder
import io.getstream.video.android.model.User

class LoginActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            VideoTheme {
                LoginScreen(
                    onConnected = {
                        startActivity(Intent(this, HomeActivity::class.java))
                        finish()
                    },
                )
            }
        }
    }
}

@Composable
fun LoginScreen(onConnected: () -> Unit) {
    val context = LocalContext.current.applicationContext
    var userId by remember { mutableStateOf("") }
    var name by remember { mutableStateOf("") }
    var error by remember { mutableStateOf<String?>(null) }

    Column(
        modifier = Modifier.fillMaxSize().padding(24.dp),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text("Sign In", style = MaterialTheme.typography.headlineMedium)
        Spacer(Modifier.height(16.dp))
        OutlinedTextField(value = userId, onValueChange = { userId = it }, label = { Text("User ID") })
        Spacer(Modifier.height(8.dp))
        OutlinedTextField(value = name, onValueChange = { name = it }, label = { Text("Display name") })
        error?.let {
            Spacer(Modifier.height(8.dp))
            Text(it, color = MaterialTheme.colorScheme.error)
        }
        Spacer(Modifier.height(16.dp))
        Button(
            enabled = userId.isNotBlank(),
            onClick = {
                error = null
                runCatching {
                    // Demo wiring only. In production, fetch the token from your backend and pass
                    // a tokenProvider into StreamVideoBuilder instead of a static string.
                    // Ringing apps: StreamSession.connect(...), then SessionStore(context).save(...)
                    // from the Ringing with Push Blueprint instead.
                    StreamVideoBuilder(
                        context = context,
                        apiKey = BuildConfig.STREAM_API_KEY,
                        user = User(id = userId, name = name.ifBlank { userId }),
                        token = Config.USER_TOKEN,
                    ).build()
                    onConnected()
                }.onFailure { error = it.message }
            },
        ) { Text("Connect") }
    }
}
```

**Wiring:**
- For an expiring token, swap the `token` argument for both an initial token and a `tokenProvider` (see [VIDEO-COMPOSE.md - User Authentication](VIDEO-COMPOSE.md#user-authentication)).
- Skipping login on the next launch needs a saved session that `Application.onCreate` builds the client from: in a new process `StreamVideo.instanceOrNull()` is `null` until something calls `build()`. If the app rings with push, it needs this anyway - save the session and connect through `StreamSession.connect` from the [Ringing with Push Blueprint](#ringing-with-push-blueprint) instead of calling the builder here.
- To switch users, delete the push device (the device from `getDevice().first()`; stop if `deleteDevice` fails), then call `StreamVideo.removeClient()` before the new `build()`. `logOut()` only clears the local token cache and leaves the device registered.

---

## Root Navigation Blueprint

Gate the app on whether the video client has been built. Skips login if a previous session is still alive.

```kotlin
import androidx.compose.runtime.rememberCoroutineScope
import io.getstream.result.Result
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch

@Composable
fun RootScreen() {
    var isConnected by remember { mutableStateOf(StreamVideo.instanceOrNull() != null) }
    val scope = rememberCoroutineScope()

    if (isConnected) {
        VideoTheme {
            HomeScreen(
                onLogout = {
                    scope.launch {
                        val streamVideo = StreamVideo.instance()
                        val device = streamVideo.getDevice().first()
                        // On a failed delete, stay signed in: the device would keep ringing for this user.
                        if (device != null && streamVideo.deleteDevice(device) is Result.Failure) return@launch
                        StreamVideo.removeClient()
                        isConnected = false
                    }
                },
            )
        }
    } else {
        VideoTheme {
            LoginScreen(onConnected = { isConnected = true })
        }
    }
}
```

**Wiring:**
- `StreamVideo.instanceOrNull()` returns `null` until `StreamVideoBuilder(...).build()` has run; check it instead of caching a bool yourself.
- For multi-Activity apps, route `LoginActivity` -> `HomeActivity` -> `CallActivity` instead of toggling Composables.

---
---

## Reference Modules (Load Only What You Need)

| Module | Covers | Size |
|---|---|---:|
| [`VIDEO-COMPOSE-blueprints-home-join-or-start-call-blueprin.md`](VIDEO-COMPOSE-blueprints-home-join-or-start-call-blueprin.md) | Home / Join-or-Start Call Blueprint; Active Call Blueprint (CallContent); Ringing Call Blueprint | 19.9 KB |
| [`VIDEO-COMPOSE-blueprints-custom-participant-tile-blueprin.md`](VIDEO-COMPOSE-blueprints-custom-participant-tile-blueprin.md) | Custom Participant Tile Blueprint; Participant Grid Blueprint; Call Deep-link Blueprint | 18.6 KB |
