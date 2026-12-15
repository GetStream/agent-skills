# Stream Flutter - Stream Agents Runbook

Use this for any Flutter AI assistant, support bot, copilot, RAG chat, generative UI, or voice agent. Build on **Stream Agents** (`stream_agents_ui`, `stream_agents_voice`) - never `stream_chat_flutter_ai`'s `AIConversationView`, the legacy `stream_agents` package, or a custom `/chat` proxy.

**Docs are the source of truth.** Shared rules, topic map, and CLI commands live in `stream-agents` skill (`SKILL.md`). Fetch the Flutter-only docs via CLI:

```bash
d=$(getstream docs agents/flutter)
```

Start with `$d/flutter.md` and `$d/INDEX.md`, then read only the page you need (`$d/quickstart.md`, `$d/ui.md`, `$d/state.md`, `$d/auth.md`). You can skip unrelated Chat/Video/Feeds sections of `SKILL.md`.

## 1. Agent & Credentials

1. Set up credentials if missing (`getstream init --guest` + `getstream env --target flutter`; see `stream-agents` skill). Never embed `STREAM_API_SECRET` or model keys in the Flutter app.
2. Create/sync the agent: `getstream agents init <name> --template text` (or `voice`), replace template files, then `getstream agents sync <name>` and `getstream agents test <name>`. List existing agents with `getstream agents api ListAgentConfigs`.

## 2. Packages & Startup (Read `$d/flutter.md`)

- Floor: **Dart 3.12+ and Flutter 3.44+**.
- Core + UI: `flutter pub add stream_agents_ui` (`^0.9.0`; re-exports `stream_agents_core`, brings `stream_chat >= 10.4.0`). Do not add `stream_agents_core` or `stream_chat` directly.
- Voice calls: `flutter pub add stream_agents_voice` (`^0.9.0`; brings `stream_video_flutter` - apply `RULES.md` Video build blockers: iOS 15.0+, `minSdk`, mic permissions).
- Call `StreamAgentsFlutter.ensureInitialized()` once at startup so lifecycle/network listeners attach properly.
- Add iOS `Info.plist` / Android manifest permissions for any image picker, dictation, mic, or device tool you wire.

## 3. Flutter-Specific Rules & Pitfalls

1. **Flutter type names:** `AgentSessionScreen` -> `AgentSessionView`, `AgentSessionState` -> `AgentSessionController`, `VoiceScreen` -> `VoiceView`, `VoiceState` -> `VoiceController`, `sessions.resume(id)` -> `AgentSessionController(sessionId:)` or `agents.sessions.attach(id)`.
2. **One `StreamAgents` per app**, initialized at launch (`setUser` with an async token closure, `clearUser()` on sign-out). Hand over existing clients via `agents.useChat(client)` / `agents.useVideo(video)` before opening a session.
3. **Controller ownership:** Create `AgentSessionController` once in `State` (e.g. `late final`, never in `build`) and call `dispose()` in `State.dispose`. Pass `closeOnDispose: false` for resumable conversations.
4. **Theming without clobbering existing apps:** New apps can use `AITheme.light().toThemeData()`, but existing apps should add `AITheme` / `VoiceTheme` into `ThemeData.extensions` (or wrap only agent screens in `Theme`) so `toThemeData()` does not overwrite the app's color scheme.
5. **Customization order:** `AITheme` / `VoiceTheme` -> `AgentSessionView` slot builders (`topBarBuilder`, `emptyBuilder`, `messageComposerBuilder`, `assistantMessageBuilder`) -> `MessageList` + `MessageComposer` -> `AgentSessionBuilder`.
6. **Conversation list:** Use `AIConversationListController(sessions: agents.agent(name).sessions)` and call `reload()`. For new chats pass `lazy: true` + `onSessionStarted`, and key the screen so receiving the new id does not rebuild the controller mid-turn.
7. **Voice:** Push `VoiceView(voice: _session.voice, autoStart: true, ...)` from `onVoicePressed` and hang up with `voice.leave()` (`voice.end()` terminates the whole chat session). For standalone voice, use `VoiceController.standalone(...)` and call `end()` + `dispose()`. Never show a composer during a call.
8. **Device tools & sign-ins:** Pass `SessionOptions(tools:)` on both new and `sessionId`-resumed controllers. For connector OAuth, wire `onSignIn` (`flutter_web_auth_2` with `preferEphemeral: true`) + reverse-domain `returnUrl`.
9. **Generative UI exception:** `stream_agents_ui` exposes `uiBuilder` only, so add `stream_chat_flutter_ai` + `_a2ui` / `_openui` (`^0.3.0`) *only* when Generative UI is requested. Import `stream_chat_flutter_ai` with a prefix (`as genui_ai`) to avoid symbol clashes, keep `AIUIHost` alongside the controller, and pass `onError`.
10. **Other gotchas:** Keep `stream_chat_flutter` and `stream_agents_ui` in separate files (or `hide` colliding names). Pass `initialData: liveValue.value` to `StreamBuilder` over `LiveValue`. For local token servers: iOS simulator uses `localhost`, Android emulator uses `10.0.2.2` (with debug cleartext allowed).
11. **Migrating off legacy `stream_agents` / `stream_chat_flutter_ai`:** Swap to `stream_agents_ui` (`^0.9.0`), replace `AIConversationView` with `AgentSessionController` + `AgentSessionView`, and drop old packages (keeping gen-UI packages only if needed).
12. **Source fallback:** Inspect the pub-cache `stream_agents_{core,ui,voice}` source and `flutter_assistant` example if a Dart section is missing from docs.

## 4. Verify Before Stopping

- `pubspec.lock` has `stream_agents_ui` `>= 0.9.0` (and `stream_agents_voice` if voice), `stream_chat >= 10.4.0`, no legacy `stream_agents`, `flutter analyze` is clean, and no secrets exist in the app.
- Streaming replies, Stop, offline banner, approvals/device tools, voice toggle (if requested), and Generative UI (if requested) work on simulator/device.
- `getstream agents simulate <name>` passes and the channel check in `stream-agents` skill matches the screen.
