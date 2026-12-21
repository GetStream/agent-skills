# Stream Flutter - Stream Agents Runbook

Build Flutter AI assistants, copilots, generative UI, and voice agents on **Stream Agents** (`stream_agents_ui`, `stream_agents_voice`) - never the conversation view of `stream_chat_flutter_ai`, the legacy `stream_agents` package, or a custom `/chat` proxy.

**Docs lead:** Read the Flutter hub page first, write the code from it, then verify what it does not show in ONE search (other pages by section: `ui.md`, `state.md`, `auth.md`):

```bash
cat "$(getstream docs agents/flutter flutter.md)"   # install, first agent, rendering, voice (19 KB)
getstream docs search agents/flutter "<A> <B> <C>" --limit 6
```

## Setup & Packages

- Credentials: `getstream init --guest`, `getstream env --target flutter`, `getstream token <user_id> --ttl 2h`. Never embed `STREAM_API_SECRET` or model keys.
- The Dart and Flutter floors and the package versions are in `flutter.md --section "Install the Flutter AI SDK"`.
- Core + UI: `flutter pub add stream_agents_ui` (it re-exports the core package and brings `stream_chat`: do not add them directly).
- Voice: `flutter pub add stream_agents_voice` (it brings `stream_video_flutter`: mind its iOS and Android floors and the microphone and camera permissions).
- Initialize the SDK's Flutter binding once at startup, as the install section shows.

## Non-Negotiable Flutter Pitfalls

1. **Flutter naming:** Flutter names differ from the other SDKs: session state is a controller, and resuming a session is attaching to it. Take each name from `flutter.md`, never from another platform's guide.
2. **One client per app**, initialized at launch: set the user with an async token closure and clear it on sign-out. Hand existing Chat or Video clients to it before opening a session (`auth.md`, `sessions.md`).
3. **Controller ownership:** Create the session controller once in a widget's state (never in a build method) and dispose it with the state. Keep it open on dispose for resumable chats (`state-integration.md`).
4. **Theming existing apps:** A new app can build its theme from the SDK's theme. An existing app adds the SDK's themes as theme extensions, or wraps agent screens in a theme, so the app palette is not overwritten (`theming-and-customization.md`).
5. **Customization order:** Themes -> the session view's slot builders -> the message list and composer on their own -> the session builder (`theming-and-customization.md`, `ui.md`).
6. **Conversation list:** Use the SDK's conversation list controller over the agent's sessions and reload it. Start a new chat lazily, and keep a stable screen key so that receiving the session id does not rebuild the controller mid-turn (`state-integration.md`, `state.md`).
7. **Voice:** Push the voice view on the session's own voice state from the voice button. Hang up by leaving the call: ending it terminates the whole chat session (`flutter.md --section "Add voice"`, `voice-ui.md`). Never show a composer during a call.
8. **Device tools, OAuth and Generative UI:** Pass tools in the session options of new and of resumed controllers. Wire connector sign-in with `flutter_web_auth_2`, an ephemeral browser session and a reverse-domain return URL (`connectors/user-connection.md`). For Generative UI only, add `stream_chat_flutter_ai` and its A2UI or OpenUI package, import it under a prefix, and keep the host next to the controller (`generative-ui.md`).
9. **Other traps:** Keep `stream_chat_flutter` and `stream_agents_ui` imports in separate files, or hide the names that collide. A stream builder over one of the SDK's live values needs the current value as its initial data (`voice-sessions.md`). A local server is `localhost` on the iOS simulator and `10.0.2.2` on the Android emulator.
