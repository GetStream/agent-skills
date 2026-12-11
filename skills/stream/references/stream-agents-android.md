# Stream Agents - Android (Kotlin / Compose) Quick Reference

Jetpack Compose chat, real-time voice, device tools, and A2UI/OpenUI generative UI using `io.getstream:stream-agents-android-*`.

## Install & Setup

Requires **Stream's Maven repo** (not Maven Central), `minSdk = 24`, `compileSdk` 35+, Kotlin 2.2+, and Compose (`buildFeatures { compose = true }`). Pin all Agents artifacts to the same `0.9.x` version.

```kotlin
// settings.gradle.kts
dependencyResolutionManagement {
    repositories { google(); mavenCentral(); maven("https://stream-io-repo.com") { content { includeGroup("io.getstream") } } }
}
// app/build.gradle.kts
dependencies {
    val v = "0.9.2"
    implementation("io.getstream:stream-agents-android-ui:$v")     // brings -core
    implementation("io.getstream:stream-agents-android-voice:$v")  // real-time voice
    implementation("io.getstream:stream-agents-android-a2ui:$v")   // A2UI 1.0
    implementation("io.getstream:stream-agents-android-openui:$v") // OpenUI 1.0
}
```

- **Manifest:** `INTERNET`, `RECORD_AUDIO` (dictation and voice), `CAMERA` (video calls), `android:name=".AgentsApp"`, and `android:windowSoftInputMode="adjustResize"` on your Activity.
- **Theme:** `StreamAITheme(colorScheme = StreamAIThemeDefaults.lightColorScheme().copy(...), shapes = ...)`; override copy via `stream_ai_*` string resources.

## Client Init & Auth

One singleton in `Application.onCreate` with `applicationContext`. Re-register signed-in users on process restart. Never ship `STREAM_API_SECRET`.

```kotlin
import android.app.Application
import io.getstream.agents.android.core.StreamAgents
import io.getstream.agents.android.core.User

class AgentsApp : Application() {
    lateinit var agents: StreamAgents; private set
    override fun onCreate() {
        super.onCreate()
        agents = StreamAgents(apiKey = BuildConfig.STREAM_API_KEY, context = applicationContext)
        // Re-call setUser(...) here if a user is still signed in after process death.
    }
    fun signIn(id: String, name: String) { agents.setUser(User(id = id, name = name)) { yourBackend.fetchAgentToken() } }
    // Optional: import io.getstream.agents.android.voice.use; agents.use(StreamVideo.instance())
    fun signOut() { agents.clearUser() } // Disconnects SDK clients & detaches live sessions.
}
```

## Drop-In Chat UI

`rememberAgentSessionState` lives in a `ViewModelStoreOwner` (survives rotation, closes on pop). For custom logic or `AIUIHost`, own `AgentSessionState.create(scope = viewModelScope)` in a `ViewModel`.

```kotlin
@Composable
fun ConversationScreen(agents: StreamAgents, sessionId: String?) {
    StreamAITheme {
        val state = rememberAgentSessionState(key = sessionId ?: "new-session", closeOnDispose = false) {
            if (sessionId != null) agents.sessions.resume(id = sessionId)
            else agents.agent("my-agent").sessions.create(SessionOptions(returnUrl = "com.example.assistant:/connected"))
        }
        AgentSessionScreen(state = state) // Inside a Scaffold, pass contentWindowInsets
    }
}
```

Android has no deferred open (`startsImmediately = false`): delete unused new sessions via `agents.sessions.delete(id)` when `!state.hasMessages.value`.

## Custom UI & State Layer

Collect `StateFlow`s with `collectAsStateWithLifecycle()` (`messages`, `status`, `connection`, `isOffline`, `activeToolCalls`, `session`).

```kotlin
@Composable
fun CustomChat(state: AgentSessionState) {
    val messages by state.messages.collectAsStateWithLifecycle()
    val status by state.status.collectAsStateWithLifecycle()
    var text by remember { mutableStateOf("") }
    Column {
        messages.forEach { msg -> Text(msg.text) }
        Row {
            TextField(value = text, onValueChange = { text = it })
            Button(onClick = { if (status.isBusy) state.interrupt() else { state.createResponse(text); text = "" } }) {
                Text(if (status.isBusy) "Stop" else "Send")
            }
        }
    }
}
// Session list (skip incognito rows with empty conversationId):
// val page = agents.sessions.query(filter = SessionFilter.ProjectId("support"),
//     sort = listOf(SessionSort(SessionSortField.Pinned), SessionSort(SessionSortField.LastMessageAt)), limit = 50)
// val visible = page.items.filter { it.conversationId.isNotEmpty() } // also .search(), .pin(), .unpin()
```

## Client Tools, Voice & Generative UI

Declare every device tool under `tools:` in `agent.yaml`. Build with `Application` context (never an Activity), pass to both `sessions.create(SessionOptions(tools = ...))` and `sessions.resume(id, tools = ...)`, and let `CancellationException` propagate. Executor rule: with `approval` -> default executor; without `approval` -> `executor = AgentTool.Executor.Client` + `displayTitle`.

```kotlin
import io.getstream.agents.android.a2ui.generativeui.A2UIRenderer
import io.getstream.agents.android.core.AgentTool
import io.getstream.agents.android.openui.generativeui.OpenUIRenderer
import io.getstream.agents.android.ui.*
import io.getstream.agents.android.voice.*

val deviceTool = AgentTool(
    name = "get_location", description = "Read coarse location.",
    parameters = AgentTool.strings(mapOf("reason" to "why needed"), required = listOf("reason")),
    displayTitle = "Checking where you are",
    approval = AgentTool.Approval(title = "Share your location?", reasonArgument = "reason"),
) { "37.7749, -122.4194" } // Request ACCESS_COARSE_LOCATION first; read FusedLocation here.

@Composable
fun ChatAndVoiceHost(state: AgentSessionState, conversationKey: String) {
    val voiceState = rememberVoiceState(key = conversationKey, session = state.session)
    var inVoice by rememberSaveable { mutableStateOf(false) }
    // Prefer holding AIUIHost in a ViewModel to keep form input across rotation (main-thread confined).
    val ui = remember(state) {
        AIUIHost(renderers = listOf(OpenUIRenderer(), A2UIRenderer()), components = emptyList(),
            send = { a -> state.createResponse(a.label, uiAction = a.json) })
    }
    if (inVoice) {
        val voiceFactory = remember(voiceState) {
            object : VoiceComponentFactory {
                @Composable override fun Controls(params: VoiceControlsParams) =
                    VoiceControls(params.state, onStart = params.onStart, onHangUp = { voiceState.hangUp(); inVoice = false })
            }
        }
        VoiceScreen(state = voiceState, autoStart = true, componentFactory = voiceFactory)
    } else AgentSessionScreen(state = state, ui = ui)
}
```

For per-user OAuth connectors, pass `signIn: suspend (String) -> Boolean` (Auth Tab / Custom Tab checking `status == "connected"`) to `rememberAgentSessionState`.

## Common Pitfalls

- **Always pass `applicationContext` to `StreamAgents(...)` and tools:** omitting it breaks kept sessions; holding an Activity leaks it.
- **Key `rememberVoiceState` per conversation:** otherwise switching chats keeps voice attached to the first session.
- **No `stream-chat-android-ai-*` artifacts:** ask via `state.createResponse` (never `ChatClient`), and add no manual reconnect logic.
- **Double insets in `Scaffold`:** `AgentSessionScreen` pads `WindowInsets.safeDrawing`; pass `contentWindowInsets` for unpadded edges only.
- **Local token server:** emulator reaches host at `10.0.2.2` (allow cleartext in debug manifest; SDK 37+ requires `ACCESS_LOCAL_NETWORK`).

## Deeper Docs

- Local docs: `d=$(getstream docs agents)` (`$d/quickstart.md`, `$d/state.md`, `$d/ui.md`, `$d/sessions.md`, `$d/tool-calling-and-dispatch.md`)
- Platform runbook: `skills/stream-android/stream-agents.md`
