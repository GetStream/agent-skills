# Stream React Native - Stream Agents Runbook

Use this for any React Native / Expo AI assistant, support bot, copilot, generative UI, or voice agent. Build on **Stream Agents** (`@stream-io/stream-agents`, `@stream-io/stream-agents-react-native`) - never `stream-chat-react-native/ai-components`, `stream-chat-expo/ai-components`, `@stream-io/chat-react-native-ai`, or a custom `/chat` proxy.

**Docs are the source of truth.** Shared rules, topic map, and CLI commands live in `stream-agents` skill (`SKILL.md`). Fetch the React Native docs via CLI:

```bash
d=$(getstream docs agents/react-native)
```

Start with `$d/react-native.md` and `$d/INDEX.md`, then read only the page you need (`$d/quickstart.md`, `$d/ui.md`, `$d/state.md`, `$d/auth.md`). You can skip unrelated Chat/Video/Feeds sections of `SKILL.md`.

## 1. Agent & Credentials

1. Set up credentials if missing (`getstream init --guest` + `getstream env --target expo`; move `.env` next to `package.json` if scaffolded in a subfolder). Never embed `STREAM_API_SECRET` in the app bundle or `app.json`.
2. Create or list the agent: `getstream agents init <name> --template text` (or `voice`), replace template files, then `getstream agents sync <name>` and `getstream agents test <name>`.

## 2. Packages & Native Setup (Read `$d/react-native.md`)

- Core + RN views: `@stream-io/stream-agents` and `@stream-io/stream-agents-react-native` (same minor, 0.9.0+, React 19, RN 0.80+). **Do not install `stream-chat`** unless the app separately uses Stream Chat.
- **Expo:** Use `npx expo install` and a **development build** (never Expo Go). Add `@stream-io/stream-agents-react-native` to `app.json` `plugins` for dictation/permissions.
- **RN CLI:** Keep `react-native-worklets/plugin` last in `babel.config.js`, set iOS usage strings in `Info.plist` (`NSMicrophoneUsageDescription`, `NSSpeechRecognitionUsageDescription`, `NSCameraUsageDescription`) and Android permissions (`RECORD_AUDIO`, `CAMERA`), then run `pod install`.
- **Voice calls:** Install `@stream-io/stream-agents-react-native/voice` peers (`@stream-io/video-react-native-sdk` / WebRTC peers listed in `$d/react-native.md` and `$d/quickstart.md`).

## 3. React Native-Specific Rules & Pitfalls

1. **One `StreamAgents` client per app.** Create once with `new StreamAgents({ apiKey })`, call `setUser(id, tokenProvider)` before rendering conversations, and `clearUser()` on sign-out. Hand over an existing `StreamChat` or `StreamVideoClient` with `api.use({ chat, video })`.
2. **Root providers & safe area:** Wrap the app root in `GestureHandlerRootView` > `SafeAreaProvider` > `KeyboardProvider`. Views do not add safe-area padding - wrap screens in `SafeAreaView` (`edges={["bottom"]}` under a header) and pass tab bar height via `keyboardOffset` when needed.
3. **State lifecycle:** Use `useAgentSessionState(api.agent(name), options)` (never `AgentSessionState.create` in render or `useMemo`). Pass `closeOnDispose: false` for resumable conversations, `startsImmediately: false` for "new chat", and `timezone: Intl.DateTimeFormat().resolvedOptions().timeZone` in `session`.
4. **Real-time Voice:** Use real-time WebRTC voice via `VoiceView` (`@stream-io/stream-agents-react-native/voice`) and `VoiceState.forSession(state)` (see `$d/react-native.md` and `$d/quickstart.md`). Switch between `<AgentSessionView>` and `<VoiceView>` - never keep a composer active during a call.
5. **Customization order:** `AgentThemeProvider` + `AgentStringsProvider` -> `componentFactory` slots (declared outside render) -> `MessageList` + `MessageComposer` -> custom UI on `AgentSessionState`.
6. **Device tools & sign-ins:** Pass `tools` to `useAgentSessionState` (for both new and resumed sessions) and `useTool(session, tool)` for live screen state. For connector OAuth sign-ins, use `signIn: authSessionSignIn({ callbackScheme })` with reverse-domain `returnUrl`; in Expo Router return `null` from `redirectSystemPath` in `app/+native-intent.tsx` for the callback path.
7. **Generative UI:** React Native supports **A2UI** (`@a2ui/web_core` + `@babel/plugin-transform-export-namespace-from` in `babel.config.js`). Key `AIUIHost` per conversation.
8. **Reconnects & local dev backend:** The JS SDK handles socket reconnects automatically - do not add custom `AppState` reconnect loops. For local token servers: iOS simulator uses `localhost`, Android emulator uses `10.0.2.2`, physical devices use LAN IP.
9. **Migrating off Chat AI components:** Replace `stream-chat-react-native/ai-components` / `stream-chat-expo/ai-components` / `@stream-io/chat-react-native-ai` with `useAgentSessionState` + `AgentSessionView`, remove old imports, and rebuild native.

## 4. Verify Before Stopping

- `package.json` has `@stream-io/stream-agents` and `@stream-io/stream-agents-react-native` (same minor, 0.9.0+), no legacy `ai-components` imports, and no secrets in bundle or `app.json`.
- Streaming replies, Stop, tool calls/approvals, real-time `VoiceView` (if requested), and A2UI (if requested) work on simulator/device.
- `getstream agents simulate <name>` and `tsc --noEmit` pass; inspect channel with the CLI check in `stream-agents` skill.
