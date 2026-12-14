# CHAT-COMPOSE-blueprints - Channel (Message List) Blueprint

Part of [`CHAT-COMPOSE-blueprints.md`](CHAT-COMPOSE-blueprints.md).

## Channel (Message List) Blueprint

### Drop-in `ChannelScreen`

```kotlin
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import io.getstream.chat.android.compose.ui.messages.ChannelScreen
import io.getstream.chat.android.compose.ui.theme.ChatTheme
import io.getstream.chat.android.compose.viewmodel.messages.ChannelViewModelFactory
import io.getstream.chat.android.compose.viewmodel.messages.MessageListOptions

class ChannelActivity : ComponentActivity() {

    private val channelId: String
        get() = intent.getStringExtra(KEY_CHANNEL_ID) ?: "messaging:general"

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            ChatTheme {
                ChannelScreen(
                    viewModelFactory = ChannelViewModelFactory(
                        context = this,
                        channelId = channelId,
                        messageListOptions = MessageListOptions(
                            messageLimit = 30,
                            enforceUniqueReactions = true,
                        ),
                    ),
                    onBackPressed = { finish() },
                    onHeaderTitleClick = { /* show channel info */ },
                )
            }
        }
    }

    companion object {
        private const val KEY_CHANNEL_ID = "channelId"
        fun createIntent(context: Context, cid: String) =
            Intent(context, ChannelActivity::class.java).putExtra(KEY_CHANNEL_ID, cid)
    }
}
```

### Overriding the ViewModels (custom screen layout)

```kotlin
import androidx.activity.viewModels
import io.getstream.chat.android.compose.viewmodel.messages.AttachmentsPickerViewModel
import io.getstream.chat.android.compose.viewmodel.messages.ChannelViewModelFactory
import io.getstream.chat.android.compose.viewmodel.messages.MessageComposerViewModel
import io.getstream.chat.android.compose.viewmodel.messages.MessageListViewModel

class CustomChannelActivity : ComponentActivity() {

    private val factory by lazy {
        ChannelViewModelFactory(context = this, channelId = "messaging:general")
    }

    private val listViewModel: MessageListViewModel by viewModels { factory }
    private val composerViewModel: MessageComposerViewModel by viewModels { factory }
    private val attachmentsPickerViewModel: AttachmentsPickerViewModel by viewModels { factory }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            ChatTheme {
                Column(Modifier.fillMaxSize()) {
                    MessageList(
                        modifier = Modifier.weight(1f),
                        viewModel = listViewModel,
                    )
                    MessageComposer(viewModel = composerViewModel)
                }
            }
        }
    }
}
```

**Wiring:**
- `ChannelViewModelFactory` resolves all three ViewModels (`MessageListViewModel`, `MessageComposerViewModel`, `AttachmentsPickerViewModel`) from a single factory instance.
- `MessageListOptions` controls page size, reaction uniqueness, system-message visibility, thread direction.
- `MessageComposer(viewModel = ...)` already calls `composerViewModel.sendMessage(...)` from its default send handler. Only pass `onSendMessage = { ... }` when you need to inject extra behavior (analytics, validation, intercepting drafts) - reproducing the default call buys nothing.
- `ChannelScreen` already wires the composer + attachments picker + message list together - drop down to bound components only if you need a non-standard layout.

---

## Custom ChatTheme Blueprint

Build appearance once and apply at every Stream screen root. Match light/dark with `isSystemInDarkTheme()`.

```kotlin
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import io.getstream.chat.android.compose.ui.theme.ChatTheme
import io.getstream.chat.android.compose.ui.theme.StreamDesign

@Composable
fun BrandChatTheme(content: @Composable () -> Unit) {
    val baseColors = if (isSystemInDarkTheme()) {
        StreamDesign.Colors.defaultDark()
    } else {
        StreamDesign.Colors.default()
    }

    val branded = baseColors.copy(
        accentPrimary = Color(0xFF7C3AED),
    )

    ChatTheme(
        colors = branded,
        typography = StreamDesign.Typography.default(),
        content = content,
    )
}
```

**Wiring:**
- `StreamDesign.Colors.default()` / `.defaultDark()` return a `data class` - use `.copy(...)` to override only the tokens you want. Common overrides: `accentPrimary`, `textPrimary`, `backgroundCoreApp`, `borderCoreDefault`. Re-brand the entire UI in one shot via `StreamDesign.Colors.default(brand = StreamDesign.ColorScale.from(brandColor = ...))` instead of overriding individual tokens.
- Pass the same `BrandChatTheme` at every Activity that hosts Stream content; nesting `ChatTheme` inside another `ChatTheme` is supported but redundant.

---

## Custom Channel Item Blueprint

`ChannelList` does **not** take an `itemContent` lambda. Override the channel row via `ChatComponentFactory.ChannelListItemContent(...)` and pass your factory to `ChatTheme(componentFactory = ...)`.

```kotlin
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyItemScope
import androidx.compose.material3.Badge
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import io.getstream.chat.android.client.extensions.currentUserUnreadCount
import io.getstream.chat.android.compose.state.channels.list.ItemState
import io.getstream.chat.android.compose.ui.theme.ChatComponentFactory
import io.getstream.chat.android.compose.ui.theme.ChannelListItemContentParams
import io.getstream.chat.android.compose.ui.theme.ChatTheme

class BrandComponentFactory : ChatComponentFactory {

    @Composable
    override fun LazyItemScope.ChannelListItemContent(params: ChannelListItemContentParams) {
        val channel = params.channelItem.channel
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .clickable { params.onChannelClick(channel) }
                .padding(horizontal = 16.dp, vertical = 12.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Column(Modifier.weight(1f)) {
                Text(
                    text = channel.name.ifBlank { channel.cid },
                    style = MaterialTheme.typography.titleMedium,
                )
                channel.messages.lastOrNull()?.let { last ->
                    Text(
                        text = last.text,
                        style = MaterialTheme.typography.bodySmall,
                        maxLines = 1,
                    )
                }
            }
            val unread = channel.currentUserUnreadCount()
            if (unread > 0) {
                Badge { Text(unread.toString()) }
            }
        }
    }
}

@Composable
fun BrandedChannelsHost(onChannelClick: (Channel) -> Unit) {
    ChatTheme(componentFactory = BrandComponentFactory()) {
        ChannelsScreen(onChannelClick = onChannelClick)
    }
}
```

**Wiring:**
- `ChannelListItemContentParams` exposes `channelItem: ItemState.ChannelItemState` (with `channel`, `isMuted`, `typingUsers`, `draftMessage`, `isSelected`), plus `currentUser`, `onChannelClick`, `onChannelLongClick`. For unread count, use the extension `channel.currentUserUnreadCount()` from `io.getstream.chat.android.client.extensions`.
- To override only a sub-piece of the row (avatar, name, trailing timestamp/unread), prefer `ChannelItemLeadingContent` / `ChannelItemCenterContent` / `ChannelItemTrailingContent` instead of replacing the whole row - they preserve the SDK swipe-action wrapper.
- Composables overridden on `ChatComponentFactory` need their original receiver (`LazyItemScope`, `RowScope`, etc.) - copy the receiver from the interface declaration, otherwise the override won't compile.

---

## Custom Channel Header Blueprint

Two paths:

- **Factory override** - override `ChatComponentFactory.ChannelHeader(...)` (or one of its sub-slots) and pass your factory to `ChatTheme(componentFactory = ...)`. Every `ChannelScreen` call *inside that `ChatTheme` subtree* picks it up.
- **`topBarContent` lambda** - pass your own `topBarContent: @Composable (BackAction) -> Unit` to `ChannelScreen(...)`. Bypasses the factory entirely for that call site, even when the enclosing `ChatTheme` has a custom factory.

```kotlin
import androidx.compose.foundation.layout.RowScope
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Call
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.runtime.Composable
import io.getstream.chat.android.compose.ui.theme.ChannelHeaderTrailingContentParams
import io.getstream.chat.android.compose.ui.theme.ChatComponentFactory
import io.getstream.chat.android.compose.ui.theme.ChatTheme

class BrandComponentFactory(
    private val onCall: () -> Unit,
) : ChatComponentFactory {

    @Composable
    override fun RowScope.ChannelHeaderTrailingContent(params: ChannelHeaderTrailingContentParams) {
        IconButton(onClick = onCall) {
            Icon(Icons.Default.Call, contentDescription = "Call")
        }
    }
}

@Composable
fun BrandedChannelHost(
    factory: ChannelViewModelFactory,
    onBack: () -> Unit,
    onCall: () -> Unit,
) {
    ChatTheme(componentFactory = BrandComponentFactory(onCall = onCall)) {
        ChannelScreen(viewModelFactory = factory, onBackPressed = onBack)
    }
}
```

**Wiring:**
- The factory has three sub-slots - `ChannelHeaderLeadingContent` (back button), `ChannelHeaderCenterContent` (title + typing/connection state), `ChannelHeaderTrailingContent` (avatar). Override only the one you need; the others keep their SDK defaults.
- To replace the *whole* bar (back + title + trailing as one Composable) override `ChatComponentFactory.ChannelHeader(params: ChannelHeaderParams)` instead - you lose the row scaffold but gain full layout control. Or, for a one-off swap at a single call site, pass `topBarContent` directly to `ChannelScreen(...)` without touching the factory.
- Composables overridden on `ChatComponentFactory` need their original receiver (`RowScope` for these three slots) - copy the receiver from the interface declaration, otherwise the override won't compile.

---

## Channel Tap Handling / Deep-link Blueprint

`ChannelsScreen` does not navigate on its own. Provide `onChannelClick` (and `onSearchMessageItemClick` when search is enabled) to route into your own destination. Deep-linking from a push notification means launching the channel destination directly with the `cid` you received.

### Route a tap into your channel destination

```kotlin
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController

@Composable
fun ChatNavGraph() {
    val nav = rememberNavController()
    NavHost(navController = nav, startDestination = "channels") {
        composable("channels") {
            ChatTheme {
                ChannelsScreen(
                    title = "Messages",
                    onChannelClick = { channel ->
                        nav.navigate("channel/${channel.cid}")
                    },
                    onBackPressed = { /* finish or pop */ },
                )
            }
        }
        composable("channel/{cid}") { backStack ->
            val cid = backStack.arguments?.getString("cid") ?: return@composable
            ChatTheme {
                ChannelScreen(
                    viewModelFactory = ChannelViewModelFactory(
                        context = LocalContext.current,
                        channelId = cid,
                    ),
                    onBackPressed = { nav.popBackStack() },
                )
            }
        }
    }
}
```

### Intercept a tap without navigating

When you only want analytics, an action sheet, or a custom side-effect on tap, do the work inside `onChannelClick` and skip the `nav.navigate(...)` call:

```kotlin
ChannelsScreen(
    onChannelClick = { channel ->
        analytics.track("channel_tapped", mapOf("cid" to channel.cid))
        // no navigation
    },
)
```

### Deep-link from a push notification

Push payloads include the `cid` (`"<type>:<id>"`) and an optional `messageId`. Launch the channel destination directly from the notification intent - skip the channel list:

```kotlin
class StartupActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val cid = intent.getStringExtra(EXTRA_CID)

        setContent {
            ChatTheme {
                if (cid != null) {
                    ChannelScreen(
                        viewModelFactory = ChannelViewModelFactory(
                            context = this,
                            channelId = cid,
                            messageId = intent.getStringExtra(EXTRA_MESSAGE_ID),
                        ),
                        onBackPressed = { finish() },
                    )
                } else {
                    ChannelsScreenHost(
                        onChannelClick = { /* navigate to channel/<cid> */ },
                        onLogout = { /* ... */ },
                    )
                }
            }
        }
    }

    companion object {
        const val EXTRA_CID = "cid"
        const val EXTRA_MESSAGE_ID = "messageId"

        fun createIntent(context: Context, cid: String, messageId: String? = null) =
            Intent(context, StartupActivity::class.java)
                .putExtra(EXTRA_CID, cid)
                .putExtra(EXTRA_MESSAGE_ID, messageId)
    }
}
```

**Wiring:**
- `Channel.cid` is the canonical `"<type>:<id>"` string - pass it as a single route argument instead of two separate fields.
- `ChannelViewModelFactory` accepts an optional `messageId` argument for jumping to a specific message inside the channel (used by push deep-links).
- `ChannelsScreen` does not expose a `selectedChannelId` parameter - if you want a master-detail layout that highlights the current channel, drop down to bound `ChannelList` + your own selection state.

---

## State Layer Compose Blueprint

Use the state layer when you want `StateFlow` reads + `suspend` mutations instead of bound ViewModels.

```kotlin
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import io.getstream.chat.android.client.ChatClient
import io.getstream.chat.android.client.api.state.watchChannelAsState
import io.getstream.chat.android.models.Message
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.filterNotNull
import kotlinx.coroutines.flow.flatMapLatest
import kotlinx.coroutines.flow.stateIn

class StateChannelViewModel(private val cid: String) : ViewModel() {

    private val client = ChatClient.instance()
    private val channelClient = client.channel(cid.substringBefore(":"), cid.substringAfter(":"))

    @OptIn(ExperimentalCoroutinesApi::class)
    val messages: StateFlow<List<Message>> =
        client.watchChannelAsState(cid = cid, messageLimit = 30, coroutineScope = viewModelScope)
            .filterNotNull()
            .flatMapLatest { it.messages }
            .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    fun send(text: String) {
        channelClient.sendMessage(Message(text = text)).enqueue()
    }
}
```

```kotlin
@Composable
fun StateChannelScreen(cid: String) {
    val viewModel: StateChannelViewModel = viewModel(factory = viewModelFactory {
        initializer { StateChannelViewModel(cid) }
    })
    val messages by viewModel.messages.collectAsStateWithLifecycle()

    Column(Modifier.fillMaxSize()) {
        LazyColumn(Modifier.weight(1f)) {
            items(messages, key = { it.id }) { message ->
                Text(
                    text = message.text,
                    modifier = Modifier.fillMaxWidth().padding(8.dp),
                )
            }
        }
        var draft by remember { mutableStateOf("") }
        Row(Modifier.padding(8.dp)) {
            OutlinedTextField(
                value = draft,
                onValueChange = { draft = it },
                modifier = Modifier.weight(1f),
            )
            Button(onClick = {
                viewModel.send(draft)
                draft = ""
            }) { Text("Send") }
        }
    }
}
```

**Wiring:**
- `watchChannelAsState(cid, messageLimit, scope)` returns `StateFlow<ChannelState?>`; `ChannelState.messages` is itself a `StateFlow<List<Message>>` you can collect inside Compose.
- Mutations (`sendMessage`, `sendReaction`, `markRead`) still go through the regular `ChannelClient` `Call` API.
- For a list of channels, swap to `client.queryChannelsAsState(request, scope)`.
