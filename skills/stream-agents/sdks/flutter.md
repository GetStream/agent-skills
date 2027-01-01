# Stream Flutter - Stream Agents Runbook

Build Flutter AI assistants, copilots, generative UI, and voice agents on **Stream Agents** (`stream_agents_ui`, `stream_agents_voice`) - never `stream_chat_flutter_ai`, the legacy `stream_agents` package, or a custom `/chat` proxy.

**Docs lead:** Read the Flutter hub page first, write the code from it, then verify what it does not show in ONE search (other pages by `--section`: `ui.md`, `state.md`, `auth.md`):

```bash
cat "$(getstream docs agents/flutter flutter.md)"   # install, first agent, rendering, voice
getstream docs search agents/flutter "<A> <B> <C>" --limit 6
```

## Setup & Packages

- Credentials: `getstream init --guest`, `getstream env --target flutter`, `getstream token <user_id> --ttl 2h`. Never embed `STREAM_API_SECRET` or model keys.
- Check Dart/Flutter floors and package versions in `flutter.md --section "Install the Flutter AI SDK"`.
- Core + UI: `flutter pub add stream_agents_ui` (re-exports `stream_agents_core`). **Do not add `stream_chat`** unless the app separately uses Stream Chat.
- Voice: `flutter pub add stream_agents_voice` (brings `stream_video_flutter` - mind its iOS/Android floors and mic/camera permissions).
- Generative UI: `stream_agents_a2ui` and/or `stream_agents_openui`.
- Call `StreamAgentsFlutter.ensureInitialized()` once at startup (`main()`), as the install section shows.

## Non-Negotiable Flutter Pitfalls

1. **Flutter naming:** Session state is an `AgentSessionController`, made with `.create(createSession: ...)`; that callback creates the session or resumes one with `sessions.attach(id, start: false)` (differs from other SDKs). Copy exact names from `flutter.md`, never from another platform's guide.
2. **One `StreamAgents` client per app**, initialized at launch: call `setUser` with an async token closure and `clearUser()` on sign-out. Reuse an existing `StreamVideo` client when present (`auth.md`, `voice-sessions.md`).
3. **Controller ownership:** Create the controller once in `State.initState()` (never inside `build()`) and `dispose()` it in `State.dispose()`. Pass `closeOnDispose: false` for resumable chats (`state-integration.md`).
4. **Theming:** The SDK themes are `ThemeExtension`s in `ThemeData.extensions`, on `theme` and `darkTheme`: `StreamTheme` (colors, brand), `AITheme` (one chat component), `VoiceTheme` (the call). `StreamTheme` is the one `stream_chat_flutter` reads, so in an app with Chat one instance styles both; wrap agent screens in a local `Theme` to differ (`theming-and-customization.md`).
5. **Customization order:** `StreamTheme` + `AITheme` -> `AgentSessionView` slot builders -> `MessageList` + `MessageComposer` -> `AgentSessionBuilder` (`theming-and-customization.md`, `ui.md`).
6. **Conversation list:** Use `AIConversationListController` over `agent.sessions.query` and call `reload()`. Give a new chat `startsImmediately: false`, so the session opens with the first question and an unused visit leaves none. Keep a stable widget `Key` so receiving the session ID does not rebuild the controller mid-turn (`state-integration.md`, `state.md`).
7. **Voice:** Add the voice button with `composerTrailingBuilder` and push `VoiceView` on `controller.voice` (`VoiceController`). Hang up with `hangUp()` - `end()` terminates the whole chat session. Give the pushed route its own way back (an `AppBar`): the view has no close button when a call fails to start (`flutter.md --section "Add voice"`, `voice-ui.md`). Never show a composer during a call.
8. **Device tools & OAuth:** Pass `tools` on both paths of `createSession`: in `SessionOptions` for `sessions.create`, as `tools:` for `sessions.attach`. Wire connector OAuth through `onSignIn` with `flutter_web_auth_2`, `preferEphemeral: true`, and a reverse-domain return URL (`connectors/user-connection.md`).
9. **Generative UI:** Keep one `AIUIHost` alongside the controller and pass it as `ui:` to `AgentSessionView` (or `VoiceView`). Its `send` calls `controller.createResponse(action.label, uiAction: action.json)`. No `stream_chat_flutter_ai` bridge, prefixed import, or `uiBuilder` (`generative-ui.md`).
10. **Composer permissions:** Photos and dictation are on by default, and iOS closes an app that lacks their `Info.plist` usage strings. Add the keys from `quickstart.md --section "Agent Chat UI"` (Android's too), or pass `enableAttachments: false` / `enableVoiceDictation: false`.
11. **Other traps:** Keep `stream_chat_flutter` and `stream_agents_ui` imports in separate files (or `hide` colliding names). Session and voice state is a `StateEmitter`: give a `StreamBuilder` the emitter as `stream` and its `value` as `initialData` (`voice-sessions.md`). Local server is `localhost` on iOS Simulator and `10.0.2.2` on Android Emulator.
12. **Upgrading from 0.9.0:** Later releases break it (controller constructor, themes, voice button, generative UI, `LiveValue`). Apply each package's `CHANGELOG.md` "Breaking" list, and drop `stream_chat_flutter_ai*` if only generative UI used it.
