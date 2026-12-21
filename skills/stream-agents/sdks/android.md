# Stream Android - Stream Agents Runbook

Build Android AI assistants, copilots, generative UI, and voice agents on **Stream Agents** (`io.getstream:stream-agents-android-ui`, plus `-voice`, `-a2ui`, `-openui`) - never Chat SDK AI artifacts (`stream-chat-android-ai-*`) or a custom `/chat` proxy.

**Docs lead:** Read the Kotlin hub page first, write the code from it, then verify what it does not show in ONE search (other pages by `--section`: `ui.md`, `state.md`, `auth.md`):

```bash
cat "$(getstream docs agents/kotlin kotlin.md)"   # install, sign in, session, Compose screen, device tools, voice
getstream docs search agents/kotlin "<A> <B> <C>" --limit 6
```

## Setup & Artifacts

- Credentials: `getstream init --guest`, `getstream env --target android`, `getstream token <user_id> --ttl 2h`. Never embed `STREAM_API_SECRET` or model keys in the app.
- Use the Stream Maven repository (`https://stream-io-repo.com`), never Maven Central. Pin every Agents artifact to one shared version from `kotlin.md --section "Install the Kotlin AI Agent SDK"`. `stream-agents-android-ui` is required; `-voice`, `-a2ui`, and `-openui` are optional.
- Check minSdk, Kotlin, and Compose floors in the same section. If the app also uses Stream Video and Gradle reports a version conflict, raise the app's Video version and report the change.
- `AndroidManifest.xml`: `INTERNET`, `RECORD_AUDIO` (or disable voice dictation on the composer, `ui.md`), `CAMERA` for video calls, and `android:name` pointing to your `Application` class.

## Non-Negotiable Android Pitfalls

1. **One `StreamAgents` client per app**, created in `Application.onCreate()` with `applicationContext` (without it, resumed sessions break; `kotlin.md --section "Sign in and open a session"`). Call `setUser` at sign-in and cold start, `clearUser()` on sign-out, and pass `""` (never `null`) for non-null `User.name`. Reuse an existing `StreamVideo` client when present. Alias colliding Chat/Agents imports (`User`, `TokenProvider`, `MessageList`, `MessageComposer`).
2. **State lifecycle & insets:** Create `AgentSessionState` with `rememberAgentSessionState` or in a `ViewModel` on `viewModelScope` (required for `AIUIHost`). Pass `closeOnDispose = false` for resumable chats, pass `contentWindowInsets` inside an existing `Scaffold`, and host via `ComposeView` in XML apps (`state-integration.md`, `ui.md`).
3. **Customization order:** `StreamAITheme` + string resources -> `AgentSessionComponentFactory` slots -> `MessageList` + `MessageComposer` -> custom Compose UI on `AgentSessionState` (`theming-and-customization.md`).
4. **Conversation list:** Query/search sessions and filter for rows with a conversation ID. Key the screen by `sessionId` (with a fixed key for a new chat), and delete an unused new session when its `ViewModel.onCleared()` runs (`session-history-and-forking.md`, `state.md`).
5. **Voice:** Pass `state.session` to `rememberVoiceState(session = state.session)` (same key) and switch between `AgentSessionScreen` and `VoiceScreen` (`kotlin.md --section "Voice calls on Android"`, `voice-ui.md`). Never show a composer during a call.
6. **Device tools, OAuth & Generative UI:** Pass `tools` on both create and resume using `applicationContext`, never an `Activity` (`kotlin.md --section "Add on-device client tools"`). Connector sign-in runs in Auth Tab / Custom Tabs (requires `<queries>` in `AndroidManifest.xml`; `connectors/user-connection.md`). Hold `AIUIHost` in the `ViewModel` and guard against partial JSON arguments while a tool call streams (`generative-ui.md`).
7. **Local dev & migration:** Android Emulator reaches localhost at `10.0.2.2`; physical devices use LAN IP (needs local network permission on SDK 37+ and debug cleartext for plain HTTP). Migrating off Chat AI: swap the old conversation type for `AgentSessionState` + `AgentSessionScreen` and remove all `stream-chat-android-ai-*` artifacts.
