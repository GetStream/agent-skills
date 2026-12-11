# Stream Chat - Android Quick Reference

Jetpack Compose (`stream-chat-android-compose`) and XML (`stream-chat-android-ui-components`) UI SDKs on `stream-chat-android-client` v7 Latest.

## Install & Setup

Requirements: `minSdk` 21+, `compileSdk` 35+, Kotlin 2.2+, AGP 8.10.1+, JVM 11. Stream Android v7+ artifacts are published to Stream's Maven repository (`https://stream-io-repo.com`, not Maven Central):

```kotlin
// settings.gradle.kts
dependencyResolutionManagement {
    repositories {
        google(); mavenCentral()
        maven { url = uri("https://stream-io-repo.com"); content { includeGroup("io.getstream") } }
    }
}
// app/build.gradle.kts (Compose pulls stream-chat-android-client transitively, incl. offline + state)
dependencies {
    implementation("io.getstream:stream-chat-android-compose:7.x.y")
    // XML Views: io.getstream:stream-chat-android-ui-components:7.x.y | Headless: stream-chat-android-client:7.x.y
}
```

## Client Init & Connect User

Build `ChatClient` **once** in `Application.onCreate()` (register `android:name=".App"` in `AndroidManifest.xml`). The Builder registers the singleton retrieved via `ChatClient.instance()`:

```kotlin
import android.app.Application
import io.getstream.chat.android.client.ChatClient
import io.getstream.chat.android.client.logger.ChatLogLevel

class App : Application() {
    override fun onCreate() {
        super.onCreate()
        ChatClient.Builder(BuildConfig.STREAM_API_KEY, applicationContext)
            .logLevel(if (BuildConfig.DEBUG) ChatLogLevel.ALL else ChatLogLevel.NOTHING)
            .build()
    }
}
```

Connect using a synchronous `TokenProvider` (invoked off the main thread; never throw -- return `""` on error) or a server-minted JWT:

```kotlin
import io.getstream.chat.android.client.ChatClient
import io.getstream.chat.android.client.token.TokenProvider
import io.getstream.chat.android.models.User
import io.getstream.result.Result

val user = User(id = "bender", name = "Bender", image = "https://example.com/bender.png")
val tokenProvider = object : TokenProvider {
    override fun loadToken(): String = authRepo.fetchStreamTokenOrEmpty(user.id)
}

ChatClient.instance().connectUser(user, tokenProvider).enqueue { result ->
    if (result is Result.Success) { /* connected */ }
}

// Switch accounts atomically:
// ChatClient.instance().switchUser(nextUser, nextTokenProvider).enqueue { ... }
// Full logout (clears offline Room cache; wait for completion before any new connectUser):
// ChatClient.instance().disconnect(flushPersistence = true).enqueue { ... }
```

## Drop-In UI

Wrap screens in `ChatTheme { ... }`. Use `ChannelsScreen` for the channel list and `ChannelScreen` (v7 name; was `MessagesScreen` in v6) with `ChannelViewModelFactory` for messages:

```kotlin
// Channel list screen
setContent {
    ChatTheme { ChannelsScreen(onChannelClick = { ch -> openChannel(ch.cid) }, onBackPressed = { finish() }) }
}

// Channel screen (pass channel.cid, e.g. "messaging:general")
val factory by lazy {
    ChannelViewModelFactory(context = this, channelId = cid, messageListOptions = MessageListOptions(messageLimit = 30))
}
setContent {
    ChatTheme { ChannelScreen(viewModelFactory = factory, onBackPressed = { finish() }) }
}
```

Customize sub-pieces via `ChatComponentFactory` passed to `ChatTheme(componentFactory = ...)`, and colors/typography via `StreamDesign.Colors` / `StreamDesign.Typography`. For bound components (`ChannelList`, `MessageList`, `MessageComposer`), create ViewModels with `by viewModels { factory }`, never inside `@Composable`.

## Channels, Messages & Events

```kotlin
import io.getstream.chat.android.client.api.state.watchChannelAsState
import io.getstream.chat.android.models.*
import io.getstream.chat.android.models.querysort.QuerySortByField

val client = ChatClient.instance()

// Create channel (channelId = "" creates a distinct channel derived from memberIds)
client.createChannel("messaging", "general", listOf("bender", "fry"), mapOf("name" to "General")).enqueue {}

// Query channels
val req = QueryChannelsRequest(
    filter = Filters.and(Filters.eq("type", "messaging"), Filters.`in`("members", listOf("bender"))),
    querySort = QuerySortByField.descByName("last_message_at"), limit = 20,
)
client.queryChannels(req).enqueue { /* Result<List<Channel>> */ }

// Send message with attachment and extraData
val msg = Message(
    text = "Here is your ticket",
    attachments = mutableListOf(Attachment(type = "image", imageUrl = "https://example.com/a.png")),
    extraData = mutableMapOf("ticketId" to "abc-123"),
)
client.channel("messaging", "general").sendMessage(msg).enqueue { /* Result<Message> */ }

// StateFlow (collect with collectAsStateWithLifecycle) & typed events (pass LifecycleOwner or dispose)
val channelState = client.watchChannelAsState("messaging:general", messageLimit = 30, coroutineScope = scope)
val sub = client.channel("messaging", "general").subscribeFor<NewMessageEvent> { e -> val m = e.message }
sub.dispose()
```

## Common Pitfalls

- **Missing Stream Maven repo**: v7+ artifacts are on `https://stream-io-repo.com`, not Maven Central (`search.maven.org` is stale).
- **Client or ViewModel in `@Composable`**: never call `ChatClient.Builder(...).build()` or instantiate ViewModels inside Compose or `remember { ... }`; build `ChatClient` once in `Application.onCreate()` and scope ViewModels with `viewModels { factory }`.
- **Process death**: `ChatClient` does not survive process death; persist the logged-in user and re-call `connectUser` on cold start.
- **Disconnect race**: wait for `disconnect(flushPersistence = true)` before connecting another user, or prefer `switchUser(...)`.
- **`TokenProvider.loadToken()` throwing**: it runs synchronously off the main thread and must never throw (return `""` on failure).
- **AI assistants / bots**: do not use `stream-chat-android-ai-compose` or `stream-chat-android-ai-assistant`; use Stream Agents (`io.getstream:stream-agents-android-ui`, `-voice`).

## Deeper Docs

```bash
d=$(getstream docs chat-sdk/android)    # Latest Android UI SDK (v7); or chat-sdk/android/v6
c=$(getstream docs chat/android)        # Low-level Chat API concepts, filters, permissions
```
