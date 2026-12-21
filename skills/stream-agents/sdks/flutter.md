# Stream Flutter - Stream Agents Runbook

Build Flutter AI assistants, copilots, generative UI, and voice agents on **Stream Agents** (`stream_agents_ui`, `stream_agents_voice`) - never `stream_chat_flutter_ai`'s conversation view, the legacy `stream_agents` package, or a custom `/chat` proxy.

**Docs lead:** Read the Flutter hub page first, write the code from it, then verify what it does not show in ONE search (other pages by `--section`: `ui.md`, `state.md`, `auth.md`):

```bash
cat "$(getstream docs agents/flutter flutter.md)"   # install, first agent, rendering, voice
getstream docs search agents/flutter "<A> <B> <C>" --limit 6
```

## Setup & Packages

- Credentials: `getstream init --guest`, `getstream env --target flutter`, `getstream token <user_id> --ttl 2h`. Never embed `STREAM_API_SECRET` or model keys.
- Check Dart/Flutter floors and package versions in `flutter.md --section "Install the Flutter AI SDK"`.
- Core + UI: `flutter pub add stream_agents_ui` (re-exports core and brings `stream_chat` - do not add them separately).
- Voice: `flutter pub add stream_agents_voice` (brings `stream_video_flutter` - mind its iOS/Android floors and mic/camera permissions).
- Call `StreamAgentsFlutter.ensureInitialized()` once at startup (`main()`), as the install section shows.

## Non-Negotiable Flutter Pitfalls

1. **Flutter naming:** Session state is `AgentSessionController` and resuming is `attach(...)` (differs from other SDKs). Copy exact names from `flutter.md`, never from another platform's guide.
2. **One `StreamAgents` client per app**, initialized at launch: call `setUser` with an async token closure and `clearUser()` on sign-out. Reuse existing Chat/Video clients before opening a session (`auth.md`, `sessions.md`).
3. **Controller ownership:** Create `AgentSessionController` once in `State.initState()` (never inside `build()`) and `dispose()` it in `State.dispose()`. Pass `closeOnDispose: false` for resumable chats (`state-integration.md`).
4. **Theming existing apps:** New apps can build their `ThemeData` from the SDK theme; existing apps should add SDK themes as `ThemeExtension`s (or wrap agent screens in a local `Theme`) so the host palette is not overwritten (`theming-and-customization.md`).
5. **Customization order:** `AITheme` -> `AgentSessionView` slot builders -> `MessageList` + `MessageComposer` -> `AgentSessionBuilder` (`theming-and-customization.md`, `ui.md`).
6. **Conversation list:** Use the SDK's conversation list controller over `agent.sessions.query` and call `refresh()`. Start new chats lazily (`lazy: true`), and keep a stable widget `Key` so receiving the session ID does not rebuild the controller mid-turn (`state-integration.md`, `state.md`).
7. **Voice:** Push `VoiceView` on `controller.voice` (`VoiceController`) from the voice button. Hang up with `leave()` - calling `end()` terminates the whole chat session (`flutter.md --section "Add voice"`, `voice-ui.md`). Never show a composer during a call.
8. **Device tools, OAuth & Generative UI:** Pass `tools` in session options for both new and attached controllers. Wire connector OAuth with `flutter_web_auth_2`, `preferEphemeral: true`, and a reverse-domain return URL (`connectors/user-connection.md`). For Generative UI only, add `stream_chat_flutter_ai` + its A2UI/OpenUI package, import with a prefix, and keep `AIUIHost` alongside the controller (`generative-ui.md`).
9. **Other traps:** Keep `stream_chat_flutter` and `stream_agents_ui` imports in separate files (or `hide` colliding names). Pass `initialData` to any `StreamBuilder` reading a live value stream (`voice-sessions.md`). Local server is `localhost` on iOS Simulator and `10.0.2.2` on Android Emulator.
