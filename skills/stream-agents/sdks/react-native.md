# Stream React Native - Stream Agents Runbook

Build React Native / Expo AI assistants, copilots, generative UI, and voice agents on **Stream Agents** (`@stream-io/stream-agents`, `@stream-io/stream-agents-react-native`) - never Chat SDK AI components (`stream-chat-react-native/ai-components`, `stream-chat-expo/ai-components`, `@stream-io/chat-react-native-ai`) or a custom `/chat` proxy.

**Docs lead:** Read the React Native hub page first, write the code from it, then verify what it does not show in ONE search (other pages by `--section`: `ui.md`, `state.md`, `auth.md`):

```bash
cat "$(getstream docs agents/react-native react-native.md)"   # install, session, chat screen, voice, device tools
getstream docs search agents/react-native "<A> <B> <C>" --limit 6
```

## Setup & Native Requirements

- Credentials: `getstream init --guest`, `getstream env --target expo` (move `.env` next to `package.json`), `getstream token <user_id> --ttl 2h`. Never embed `STREAM_API_SECRET` in the app bundle or `app.json`.
- Install `@stream-io/stream-agents` and `@stream-io/stream-agents-react-native` (React 19, RN 0.80+). **Do not install `stream-chat`** unless separately using Stream Chat.
- **Expo:** Use `npx expo install` and a **development build** (never Expo Go); add the `@stream-io/stream-agents-react-native` config plugin to `app.json` (`react-native.md --section "Install the React Native AI Agent SDK"`).
- **RN CLI:** Keep `react-native-worklets/plugin` last in `babel.config.js`, add iOS `NSMicrophoneUsageDescription` / `NSSpeechRecognitionUsageDescription` / `NSCameraUsageDescription` to `Info.plist` and Android `RECORD_AUDIO` / `CAMERA` permissions, and run `pod install` (`react-native.md --section "React Native CLI (without Expo)"`).
- **Voice calls:** Install the WebRTC peers listed in `react-native.md` for `@stream-io/stream-agents-react-native/voice`.

## Non-Negotiable React Native Pitfalls

1. **One `StreamAgents` client per app:** Create it once, call `setUser` before rendering conversations, and `clearUser()` on sign-out. Reuse existing Chat/Video clients via `chatClient` / `videoClient` (`react-native.md --section "Connect a user session"`).
2. **Root providers & safe area:** Wrap the root in `GestureHandlerRootView` -> `SafeAreaProvider` -> `KeyboardProvider` (in that order). Wrap screens in `SafeAreaView` (`edges={['bottom']}` under a header) and pass `keyboardVerticalOffset` when a tab bar is visible (`ui.md`).
3. **State lifecycle:** Use `useAgentSessionState` (never `new AgentSessionState` in render or `useMemo`). Pass `closeOnDispose: false` for resumable chats, `lazy: true` for new chats, and the device `timezone` (`react-native.md --section "Render an AI chat screen"`). A `useStateStore` selector lives at module scope and returns an object or array, never a bare primitive/session (`state.md`).
4. **Real-time voice:** Use `VoiceView` from `@stream-io/stream-agents-react-native/voice` with `VoiceState.forSession(state)` from `@stream-io/stream-agents/voice`. Switch between `AgentSessionView` and `VoiceView` - never render a composer during a call (`react-native.md --section "Switch between chat and voice mode"`).
5. **Customization order:** Theme + `AgentTranslationProvider` -> `AgentSessionComponentFactory` slots declared outside render -> `MessageList` + `MessageComposer` -> custom UI on `AgentSessionState` (`theming-and-customization.md`).
6. **Device tools, OAuth & A2UI:** Pass `tools` to `useAgentSessionState` for both new and resumed sessions. Connector OAuth uses auth-session sign-in with a reverse-domain return URL, and Expo Router's `+native-intent.tsx` must ignore that URL (`connectors/user-connection.md`). React Native supports A2UI (needs extra package + Babel plugin); key `AIUIHost` per conversation (`generative-ui.md`).
7. **Reconnects & local dev:** Do not add a manual reconnect loop on `AppState` changes. Local backend is `localhost` on iOS Simulator and `10.0.2.2` on Android Emulator. For simulator traps, read `stream` -> `simulator-verification.md`.
