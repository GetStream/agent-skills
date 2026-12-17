# Stream React Native - Stream Agents Runbook

Build React Native / Expo AI assistants, copilots, generative UI, and voice agents on **Stream Agents** (`@stream-io/stream-agents`, `@stream-io/stream-agents-react-native`) - never `stream-chat-react-native/ai-components`, `stream-chat-expo/ai-components`, `@stream-io/chat-react-native-ai`, or a custom `/chat` proxy.

**Docs lead:** Fetch React Native docs via CLI (`$d/react-native.md`, `$d/INDEX.md`, `$d/ui.md`, `$d/state.md`, `$d/auth.md`):

```bash
d=$(getstream docs agents/react-native)
getstream docs search agents/react-native "<symbol>" --limit 6
```

## Setup & Native Requirements

- Credentials: `getstream init --guest`, `getstream env --target expo` (move `.env` next to `package.json`), `getstream token <user_id> --ttl 2h`. Never embed `STREAM_API_SECRET` in the app bundle or `app.json`.
- Install `@stream-io/stream-agents` and `@stream-io/stream-agents-react-native` (same minor, `0.9.0+`, React 19, RN 0.80+). **Do not install `stream-chat`** unless separately using Stream Chat.
- **Expo:** Use `npx expo install` and a **development build** (never Expo Go); add `@stream-io/stream-agents-react-native` to `app.json` `plugins`.
- **RN CLI:** Keep `react-native-worklets/plugin` last in `babel.config.js`, add iOS mic/speech/camera `Info.plist` strings and Android `RECORD_AUDIO`/`CAMERA` permissions, and run `pod install`.
- **Voice calls:** Install `@stream-io/stream-agents-react-native/voice` WebRTC peers listed in `$d/react-native.md`.

## Non-Negotiable React Native Pitfalls

1. **One `StreamAgents` client per app:** Create once with `new StreamAgents({ apiKey })`, call `setUser(id, tokenProvider)` before rendering conversations, and `clearUser()` on sign-out. Hand over existing clients via `api.use({ chat, video })`.
2. **Root providers & safe area:** Wrap root in `GestureHandlerRootView` > `SafeAreaProvider` > `KeyboardProvider`; wrap screens in `SafeAreaView` (`edges={["bottom"]}` under a header) and pass `keyboardOffset` for tab bars.
3. **State lifecycle:** Use `useAgentSessionState(api.agent(name), options)` (never `AgentSessionState.create` in render or `useMemo`). Pass `closeOnDispose: false` for resumable chats, `startsImmediately: false` for new chats, and `timezone: Intl.DateTimeFormat().resolvedOptions().timeZone`.
4. **Real-time Voice:** Use `VoiceView` (`@stream-io/stream-agents-react-native/voice`) and `VoiceState.forSession(state)`. Switch between `<AgentSessionView>` and `<VoiceView>` - never render a composer during a call.
5. **Customization order:** `AgentThemeProvider` + `AgentStringsProvider` -> `componentFactory` slots (declared outside render) -> `MessageList` + `MessageComposer` -> custom UI on `AgentSessionState`.
6. **Device tools, OAuth & A2UI:** Pass `tools` to `useAgentSessionState` for both new and resumed sessions; use `authSessionSignIn({ callbackScheme })` with reverse-domain `returnUrl` (return `null` in Expo Router `app/+native-intent.tsx`). RN supports **A2UI** (`@a2ui/web_core` + `@babel/plugin-transform-export-namespace-from`); key `AIUIHost` per conversation.
7. **Reconnects & local dev:** Do not add custom `AppState` reconnect loops. Local backend is `localhost` (iOS sim) and `10.0.2.2` (Android emulator). For simulator traps, read `stream` -> `simulator-verification.md`.
