# Stream Android - Stream Agents Runbook

Build Android AI assistants, copilots, generative UI, and voice agents on **Stream Agents** (`io.getstream:stream-agents-android-ui`, `-voice`, `-a2ui`, `-openui`) - never `stream-chat-android-ai-*`, `ai_indicator.*`, or a custom `/chat` proxy.

**Docs lead:** Fetch Kotlin docs via CLI (`$d/kotlin.md`, `$d/INDEX.md`, `$d/ui.md`, `$d/state.md`, `$d/auth.md`):

```bash
d=$(getstream docs agents/kotlin)
getstream docs search agents/kotlin "<symbol>" --limit 6
```

## Setup & Artifacts

- Credentials: `getstream init --guest`, `getstream env --target android`, `getstream token <user_id> --ttl 2h`. Never embed `STREAM_API_SECRET` or model keys in the app.
- Use `maven("https://stream-io-repo.com")` (never Maven Central). Pin all Agents artifacts to one shared version (`0.9.2+`): `stream-agents-android-ui` (required), `-voice`, `-a2ui`/`-openui`.
- Floor: `compileSdk 35`, `minSdk 24`, Kotlin 2.2+, Compose + `material3`. If the app uses `stream-video-android-core`, align Video to `>= 1.34.0`.
- Manifest: `INTERNET`, `RECORD_AUDIO` (or `MessageComposer(enableVoiceDictation = false)`), `CAMERA` (for video calls), and `android:name` for your `Application` class.

## Non-Negotiable Android Pitfalls

1. **One `StreamAgents` per app** in `Application.onCreate` with `context = applicationContext` (missing `context` breaks resumed sessions). Call `setUser` at sign-in/cold start (`User.name` is non-null `String`, default `""`, never pass `String?`) and `clearUser()` on sign-out. Hand over existing Video via `agents.use(StreamVideo.instance())`; alias colliding Chat names (`User`, `TokenProvider`, `MessageList`, `MessageComposer`).
2. **State lifecycle & insets:** Use `rememberAgentSessionState { ... }` or `AgentSessionState.create(scope = viewModelScope)` in a `ViewModel` (required for `AIUIHost`). Pass `closeOnDispose = false` for resumable chats, `contentWindowInsets` inside an existing `Scaffold`, and `ComposeView` in XML apps.
3. **Customization order:** `StreamAITheme` + `stream_ai_*` strings -> `AgentSessionComponentFactory` slots -> `MessageList` + `MessageComposer` -> custom UI on `AgentSessionState`.
4. **Conversation list:** Query `agents.sessions.query`/`search` (filter non-null `conversationId`) and pass `key = sessionId ?: "new-session"`. Delete unused new sessions in `ViewModel.onCleared()` when `!state.hasMessages`.
5. **Voice:** Pass the same `key` to `rememberVoiceState(session = state.session)` and switch between `AgentSessionScreen` and `VoiceScreen(state = voiceState, autoStart = true)`. Never show a composer during a call.
6. **Device tools, OAuth & GenUI:** Pass `tools` on both `create` and `resume` using `Application` context (never `Activity`). Implement connector `signIn` via `AuthTabIntent` / Custom Tab + `<queries>` for `CustomTabsService`. Keep `AIUIHost` in the `ViewModel` and guard streaming JSON args.
7. **Local dev & migration:** Emulator uses `10.0.2.2`, device uses LAN IP (`ACCESS_LOCAL_NETWORK` on SDK 37+, debug cleartext for `http`). Migrating off `stream-chat-android-ai-*`: swap `AIConversation` -> `AgentSessionState` + `AgentSessionScreen` and remove all `stream-chat-android-ai-*` artifacts.
