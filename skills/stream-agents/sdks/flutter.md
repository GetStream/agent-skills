# Stream Flutter - Stream Agents Runbook

Build Flutter AI assistants, copilots, generative UI, and voice agents on **Stream Agents** (`stream_agents_ui`, `stream_agents_voice`) - never `stream_chat_flutter_ai`'s `AIConversationView`, legacy `stream_agents`, or a custom `/chat` proxy.

**Docs lead:** Fetch Flutter docs via CLI (`$d/flutter.md`, `$d/INDEX.md`, `$d/ui.md`, `$d/state.md`, `$d/auth.md`):

```bash
d=$(getstream docs agents/flutter)
getstream docs search agents/flutter "<symbol>" --limit 6
```

## Setup & Packages

- Credentials: `getstream init --guest`, `getstream env --target flutter`, `getstream token <user_id> --ttl 2h`. Never embed `STREAM_API_SECRET` or model keys.
- Floor: **Dart 3.12+ and Flutter 3.44+**.
- Core + UI: `flutter pub add stream_agents_ui` (`^0.9.0`; re-exports `stream_agents_core` and brings `stream_chat >= 10.4.0` - do not add them directly).
- Voice: `flutter pub add stream_agents_voice` (`^0.9.0`; brings `stream_video_flutter` - iOS 15.0+, Android `minSdk`, mic/camera permissions).
- Call `StreamAgentsFlutter.ensureInitialized()` once at startup.

## Non-Negotiable Flutter Pitfalls

1. **Flutter naming:** `AgentSessionView`, `AgentSessionController`, `VoiceView`, `VoiceController`, `AgentSessionController(sessionId:)` / `agents.sessions.attach(id)`.
2. **One `StreamAgents` per app** initialized at launch (`setUser` with async token closure, `clearUser()` on sign-out). Hand over existing clients via `agents.useChat(client)` / `agents.useVideo(video)` before opening a session.
3. **Controller ownership:** Create `AgentSessionController` once in `State` (`late final`, never in `build`) and `dispose()` in `State.dispose()`. Pass `closeOnDispose: false` for resumable chats.
4. **Theming existing apps:** New apps can use `AITheme.light().toThemeData()`; existing apps should add `AITheme`/`VoiceTheme` to `ThemeData.extensions` (or wrap agent screens in `Theme`) so it does not overwrite the app palette.
5. **Customization order:** `AITheme`/`VoiceTheme` -> `AgentSessionView` slot builders (`topBarBuilder`, `emptyBuilder`, `messageComposerBuilder`, `assistantMessageBuilder`) -> `MessageList` + `MessageComposer` -> `AgentSessionBuilder`.
6. **Conversation list:** Use `AIConversationListController(sessions: agents.agent(name).sessions)` + `reload()`; pass `lazy: true` + `onSessionStarted` for new chats and keep a stable screen key so receiving the ID does not rebuild the controller mid-turn.
7. **Voice:** Push `VoiceView(voice: _session.voice, autoStart: true, ...)` from `onVoicePressed` and hang up with `voice.leave()` (`voice.end()` terminates the entire chat session). Never show a composer during a call.
8. **Device tools, OAuth & GenUI:** Pass `SessionOptions(tools:)` on both new and resumed controllers; wire `onSignIn` with `flutter_web_auth_2` (`preferEphemeral: true`) + reverse-domain `returnUrl`. For Generative UI only, add `stream_chat_flutter_ai` (imported `as genui_ai`) + `_a2ui`/`_openui` (`^0.3.0`) and keep `AIUIHost` alongside the controller.
9. **Other traps:** Keep `stream_chat_flutter` and `stream_agents_ui` in separate files (or `hide` colliding names); pass `initialData: liveValue.value` to `StreamBuilder` over `LiveValue`; local server is `localhost` (iOS sim) and `10.0.2.2` (Android emulator).
