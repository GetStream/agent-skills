# Stream Android - Stream Agents Runbook

Use this for any Android AI assistant, support bot, copilot, RAG chat, generative UI, or voice agent. Build on **Stream Agents** (`io.getstream:stream-agents-android-ui`, `-voice`, `-a2ui`, `-openui`) - never `stream-chat-android-ai-compose`, `stream-chat-android-ai-*`, `ai_indicator.*` wiring, or a custom `/chat` proxy.

**Docs are the source of truth.** Shared rules, topic map, and CLI commands live in `stream-agents` skill (`SKILL.md`). Fetch the Kotlin-only docs via CLI:

```bash
d=$(getstream docs agents/kotlin)
```

Start with `$d/kotlin.md` and `$d/INDEX.md`, then read only the page you need (`$d/quickstart.md`, `$d/ui.md`, `$d/state.md`, `$d/auth.md`). You can skip unrelated Chat/Video/Feeds sections of `SKILL.md`.

## 1. Agent & Credentials

1. Run credentials setup (`getstream init --guest` + `getstream env --target android` writes `STREAM_API_KEY` to `local.properties`; `getstream token <user_id> --ttl 2h` for local dev). Never embed `STREAM_API_SECRET` or model keys in the app module.
2. Create/sync the agent: `getstream agents init <name> --template text` (or `voice`), replace template files, then `getstream agents sync <name>` and `getstream agents test <name>`. List existing agents with `getstream agents api ListAgentConfigs`.

## 2. Artifacts & Gradle Setup (Read `$d/kotlin.md`)

- Use Stream's Maven repository (`references/MAVEN-REPOSITORY.md`), never Maven Central. Pin all Agents artifacts to one shared version entry (0.9.2+):
  - `stream-agents-android-ui` (required; brings `-core`, `AgentSessionState`, `AgentSessionScreen`, `StreamAITheme`)
  - `stream-agents-android-voice` (voice calls: `rememberVoiceState`, `VoiceScreen`)
  - `stream-agents-android-a2ui` / `stream-agents-android-openui` (Generative UI)
- Module floor: `compileSdk 35`, `minSdk 24`, Kotlin 2.2+, Compose enabled, `material3`, `activity-compose`, `lifecycle-runtime-compose`. If an app pins an older `stream-video-android-core`, align its Video artifacts to `>= 1.34.0` and report the bump.
- Manifest: declare `INTERNET`, `RECORD_AUDIO` (for composer dictation or disable dictation via `MessageComposer(enableVoiceDictation = false)`), `CAMERA` for video calls, and your `Application` class in `android:name`.

## 3. Android-Specific Rules & Pitfalls

1. **One `StreamAgents` per app**, initialized in `Application.onCreate` with `context = applicationContext` (missing `context` breaks resumed sessions). Call `setUser` at sign-in and on cold start for signed-in users; `clearUser()` on sign-out. Hand over an existing `StreamVideo` via `agents.use(StreamVideo.instance())`. Alias colliding names (`User`, `TokenProvider`, `MessageList`, `MessageComposer`) if also importing Chat.
2. **State lifecycle & insets:** Use `rememberAgentSessionState { ... }` (ViewModel-backed) or `AgentSessionState.create(scope = viewModelScope)` in a `ViewModel` for screens with custom logic or `AIUIHost`. Pass `closeOnDispose = false` for resumable chats. Inside an existing `Scaffold`, pass `contentWindowInsets` so insets are not doubled. Host in XML apps via `ComposeView`.
3. **Customization order:** `StreamAITheme` + `stream_ai_*` strings -> `AgentSessionComponentFactory` slots -> `MessageList` + `MessageComposer` -> custom Compose UI on `AgentSessionState`.
4. **Conversation list:** Query `agents.sessions.query` / `search` (filter for non-null `conversationId`) and pass `key = sessionId ?: "new-session"`. Android has no deferred open: delete unused new sessions in `ViewModel.onCleared()` when `!state.hasMessages`.
5. **Voice:** Pass the same per-conversation `key` to `rememberVoiceState(session = state.session)` and switch between `AgentSessionScreen` and `VoiceScreen(state = voiceState, autoStart = true)`. Customize with `VoiceComponentFactory`. Never render a composer during a call. For camera calls, build on `VoiceSession` (`join(camera = true)`).
6. **Device tools, sign-ins, and Generative UI:** Pass `tools` on both `sessions.create` and `sessions.resume`, using `Application` context (never an `Activity`) and requesting permissions from an Activity beforehand. Android has no built-in OAuth helper - implement `signIn` via `AuthTabIntent` / Custom Tab + `<queries>` for `CustomTabsService` (see `stream-agents-android` Juno sample `SignIn.kt`). Keep `AIUIHost` in the `ViewModel` (survives rotation) and guard streaming JSON args.
7. **Local dev backend:** Emulator uses `10.0.2.2`, physical device uses LAN IP (SDK 37+ requires `ACCESS_LOCAL_NETWORK`; plain `http` requires debug cleartext config).
8. **Migrating off `stream-chat-android-ai-*`:** Replace `AIConversation` / `AIConversationState` with `AgentSessionState` + `AgentSessionScreen`, remove all `stream-chat-android-ai-*` artifacts, and re-theme with `StreamAITheme`.
9. **Source fallback:** Inspect `GetStream/stream-agents-android` (`stream-agents-android-default-sample` and Juno `stream-agents-android-sample`) if a Kotlin detail is missing from docs.

## 4. Verify Before Stopping

- Gradle resolves one aligned version per Stream SDK, zero `stream-chat-android-ai-*` artifacts remain, project builds, and no secrets exist in the app module.
- Streaming replies, Stop, rotation persistence, approvals/device tools, voice toggle (if requested), and Generative UI (if requested) work on emulator/device.
- `getstream agents simulate <name>` passes and the channel check in `stream-agents` skill matches the screen.
