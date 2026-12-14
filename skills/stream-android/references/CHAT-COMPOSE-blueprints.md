# Chat Compose - Screen Blueprints

Load only the section you are implementing. For setup, client initialization, and gotchas, see [CHAT-COMPOSE.md](CHAT-COMPOSE.md).

Per [`RULES.md`](../RULES.md) -> *Blueprints are mandatory, on every turn*: any Stream Chat screen, Composable, navigation handler, deep-link route, or UI customization must be preceded by reading the matching section below - including on follow-up turns inside an existing session.

---

## Request -> Blueprint section

Use this table to resolve a user request to the section(s) you must read before writing code. If multiple rows match, read all of them. If none match, say so explicitly instead of improvising.

| User request signal | Section(s) to read |
|---|---|
| "set up Stream", "initialize ChatClient", `Application` class, manifest wiring | [Application Class Blueprint](#application-class-blueprint) |
| "login screen", "connect user", `connectUser`, token wiring | [Login / Connect User Blueprint](#login--connect-user-blueprint) |
| "navigate between screens", "skip login if connected", auto-reconnect, app entry, root host | [Root Navigation Blueprint](#root-navigation-blueprint) |
| "channel list", "channels screen", `ChannelsScreen`, `ChannelList`, channel filters/sort | [Channel List Blueprint](#channel-list-blueprint) |
| "channel list header", custom top bar above channels | [Custom Channel List Header Blueprint](#custom-channel-list-header-blueprint) |
| "channel screen", "message list", "open a channel", `ChannelScreen`, `MessagesScreen`, message composer | [Channel (Message List) Blueprint](#channel-message-list-blueprint) |
| "navigate to channel", "open channel on tap", "tap a channel", channel click handler, route from list to messages | [Channel Tap Handling / Deep-link Blueprint](#channel-tap-handling--deep-link-blueprint) + [Channel (Message List) Blueprint](#channel-message-list-blueprint) |
| "deep link", push notification -> channel, intent extras for `cid` | [Channel Tap Handling / Deep-link Blueprint](#channel-tap-handling--deep-link-blueprint) |
| "theme", colors, typography, dark mode, branding | [Custom ChatTheme Blueprint](#custom-chattheme-blueprint) |
| "custom channel item", channel row layout, avatar/preview override | [Custom Channel Item Blueprint](#custom-channel-item-blueprint) |
| "custom channel header", per-channel top bar, message-list header | [Custom Channel Header Blueprint](#custom-channel-header-blueprint) |
| state flows, observing channels/messages outside the bundled screens | [State Layer Compose Blueprint](#state-layer-compose-blueprint) |

If the request is something not covered (Video, Feeds, XML, or a Compose surface not listed above), do not fabricate APIs - say the blueprint is not bundled and fall back per [`RULES.md`](../RULES.md).

---

## Application Class Blueprint

Build `ChatClient` once in `Application.onCreate()`. The Builder registers a singleton; retrieve it elsewhere via `ChatClient.instance()`.

```kotlin
package com.example.streamchat

import android.app.Application
import android.content.pm.ApplicationInfo
import io.getstream.chat.android.client.ChatClient
import io.getstream.chat.android.client.logger.ChatLogLevel

class App : Application() {
    override fun onCreate() {
        super.onCreate()

        val logLevel = if ((applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE) != 0) ChatLogLevel.ALL else ChatLogLevel.NOTHING

        ChatClient.Builder("your_api_key", applicationContext)
            .logLevel(logLevel)
            .build()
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
- `Application.onCreate()` runs before any Activity, so `ChatClient.instance()` is safe to call from any Composable lifecycle.
- The Compose artifact transitively pulls in offline and state management; no extra Builder calls are required for default state-layer behavior.

---

## Login / Connect User Blueprint

Show a login screen before connecting. Invoke `connectUser` once per user session, not on every Composable entry.

```kotlin
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import io.getstream.chat.android.client.ChatClient
import io.getstream.chat.android.compose.ui.theme.ChatTheme
import io.getstream.chat.android.models.User
import io.getstream.result.Result

class LoginActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            ChatTheme {
                LoginScreen(
                    onConnected = {
                        startActivity(Intent(this, ChannelsActivity::class.java))
                        finish()
                    },
                )
            }
        }
    }
}

@Composable
fun LoginScreen(onConnected: () -> Unit) {
    var userId by remember { mutableStateOf("") }
    var name by remember { mutableStateOf("") }
    var isConnecting by remember { mutableStateOf(false) }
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
            enabled = userId.isNotBlank() && !isConnecting,
            onClick = {
                isConnecting = true
                error = null
                val user = User(id = userId, name = name.ifBlank { userId })
                // Demo wiring only. In production, fetch the token from your backend and pass
                // a TokenProvider to connectUser instead of a static string.
                ChatClient.instance()
                    .connectUser(user, token = "your_static_token_here")
                    .enqueue { result ->
                        isConnecting = false
                        when (result) {
                            is Result.Success -> onConnected()
                            is Result.Failure -> error = result.value.message
                        }
                    }
            },
        ) {
            if (isConnecting) CircularProgressIndicator(strokeWidth = 2.dp) else Text("Connect")
        }
    }
}
```

**Wiring:**
- `connectUser(...).enqueue { ... }` already hops back to the main thread for the callback - state updates are safe to write directly.
- For an expiring token, swap the `token = "..."` argument for a `TokenProvider` (see [CHAT-COMPOSE.md - User Authentication](CHAT-COMPOSE.md#user-authentication)).
- Auto-reconnect across app launches: check `ChatClient.instance().getCurrentUser() != null` before showing the login screen.

---

## Root Navigation Blueprint

Gate the app on connection state. Skips login if a previous session is still connected.

```kotlin
@Composable
fun RootScreen() {
    val currentUser = ChatClient.instance().getCurrentUser()
    var isConnected by remember { mutableStateOf(currentUser != null) }

    if (isConnected) {
        ChannelsScreenHost(
            onChannelClick = { /* navigate to ChannelScreen */ },
            onLogout = {
                ChatClient.instance().disconnect(flushPersistence = false).enqueue {
                    isConnected = false
                }
            },
        )
    } else {
        LoginScreen(onConnected = { isConnected = true })
    }
}
```

**Wiring:**
- `ChatClient.instance().getCurrentUser()` is non-null while a user is connected and survives process restarts when offline persistence is enabled (default in the Compose artifact).
- For a single-Activity Compose project, host this inside a `NavHost` and route to a separate channel-screen destination.

---

## Channel List Blueprint

### Drop-in `ChannelsScreen`

```kotlin
import io.getstream.chat.android.compose.ui.channels.ChannelsScreen
import io.getstream.chat.android.compose.ui.channels.SearchMode

@Composable
fun ChannelsScreenHost(
    onChannelClick: (cid: String) -> Unit,
    onLogout: () -> Unit,
) {
    ChannelsScreen(
        title = "Messages",
        isShowingHeader = true,
        searchMode = SearchMode.Channels,
        onChannelClick = { channel -> onChannelClick(channel.cid) },
        onHeaderAvatarClick = { onLogout() },
        onBackPressed = { /* finish or pop */ },
    )
}
```

### Custom filters and sort

```kotlin
import io.getstream.chat.android.client.ChatClient
import io.getstream.chat.android.compose.viewmodel.channels.ChannelListViewModelFactory
import io.getstream.chat.android.models.Filters
import io.getstream.chat.android.models.querysort.QuerySortByField

@Composable
fun FilteredChannelsScreen(onChannelClick: (cid: String) -> Unit) {
    val currentUserId = ChatClient.instance().getCurrentUser()?.id ?: return

    ChannelsScreen(
        viewModelFactory = ChannelListViewModelFactory(
            filters = Filters.and(
                Filters.eq("type", "messaging"),
                Filters.`in`("members", listOf(currentUserId)),
            ),
            querySort = QuerySortByField.descByName("last_updated"),
            channelLimit = 30,
        ),
        title = "Stream Chat",
        onChannelClick = { onChannelClick(it.cid) },
    )
}
```

**Wiring:**
- `ChannelsScreen` already includes its own header, search bar, list, and back-handling. Don't wrap it in another `Scaffold`.
- Set the title via the `title` parameter; `isShowingHeader = false` hides the header entirely.
- `searchMode` accepts `SearchMode.None`, `SearchMode.Channels`, or `SearchMode.Messages`.
- Navigation between the channel list and a channel screen is **not** automatic - implement `onChannelClick` and route to your channel destination.

### Bound `ChannelList` (custom shell)

```kotlin
import androidx.lifecycle.viewmodel.compose.viewModel
import io.getstream.chat.android.compose.ui.channels.list.ChannelList
import io.getstream.chat.android.compose.viewmodel.channels.ChannelListViewModel
import io.getstream.chat.android.compose.viewmodel.channels.ChannelListViewModelFactory

@Composable
fun CustomChannelListShell(onChannelClick: (cid: String) -> Unit) {
    val factory = ChannelListViewModelFactory(filters = null)
    val viewModel: ChannelListViewModel = viewModel(factory = factory)

    Scaffold(
        topBar = { TopAppBar(title = { Text("My channels") }) },
    ) { padding ->
        ChannelList(
            modifier = Modifier.padding(padding),
            viewModel = viewModel,
            onChannelClick = { onChannelClick(it.cid) },
        )
    }
}
```

---

## Custom Channel List Header Blueprint

Use the SDK's `ChannelListHeader` Composable when you want a channel-list shell with the SDK's connection/avatar/title behavior but your own surrounding layout. It exposes `currentUser`, `connectionState`, `title`, plus optional `leadingContent` and `trailingContent` slots.

```kotlin
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material3.Icon
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import io.getstream.chat.android.client.ChatClient
import io.getstream.chat.android.compose.ui.channels.header.ChannelListHeader
import io.getstream.chat.android.compose.ui.theme.ChatTheme

@Composable
fun CustomChannelListHeader(onAddChannel: () -> Unit) {
    val user by ChatClient.instance().clientState.user.collectAsState()
    val connectionState by ChatClient.instance().clientState.connectionState.collectAsState()

    ChannelListHeader(
        modifier = Modifier.fillMaxWidth(),
        currentUser = user,
        title = "My Chat App",
        connectionState = connectionState,
        onAvatarClick = { _ -> /* open profile */ },
        trailingContent = {
            Icon(
                imageVector = Icons.Default.Add,
                contentDescription = "New channel",
                tint = ChatTheme.colors.textPrimary,
                modifier = Modifier.clickable { onAddChannel() },
            )
        },
    )
}
```

**Wiring:**
- `ChatClient.instance().clientState.user` and `.connectionState` are `StateFlow`s the SDK keeps in sync with the live socket - collect them with `collectAsState()` (or `collectAsStateWithLifecycle()`) instead of caching the values.
- `ChannelListHeader` is also what `ChannelsScreen` renders by default - reach for this Composable when you've dropped to a custom shell with `ChannelList` and need the same header behavior.
- For a fully custom title/back-button bar, replace `ChannelListHeader` with your own `Row` / `TopAppBar` and ignore this Composable entirely.

---
---

## Reference Modules (Load Only What You Need)

| Module | Covers | Size |
|---|---|---:|
| [`CHAT-COMPOSE-blueprints-channel-message-list-blueprint.md`](CHAT-COMPOSE-blueprints-channel-message-list-blueprint.md) | Channel (Message List) Blueprint; Custom ChatTheme Blueprint; Custom Channel Item Blueprint | 17.1 KB |
