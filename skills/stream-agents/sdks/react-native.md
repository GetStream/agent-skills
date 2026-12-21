# Stream React Native - Stream Agents Runbook

Build React Native / Expo AI assistants, copilots, generative UI, and voice agents on **Stream Agents** (`@stream-io/stream-agents`, `@stream-io/stream-agents-react-native`) - never the Chat SDK's AI components (`stream-chat-react-native/ai-components`, `stream-chat-expo/ai-components`, `@stream-io/chat-react-native-ai`) or a custom `/chat` proxy.

**Docs lead:** Read the React Native hub page first, write the code from it, then verify what it does not show in ONE search (other pages by section: `ui.md`, `state.md`, `auth.md`):

```bash
cat "$(getstream docs agents/react-native react-native.md)"   # install, session, chat screen, voice, device tools (23 KB)
getstream docs search agents/react-native "<A> <B> <C>" --limit 6
```

## Setup & Native Requirements

- Credentials: `getstream init --guest`, `getstream env --target expo` (move `.env` next to `package.json`), `getstream token <user_id> --ttl 2h`. Never embed `STREAM_API_SECRET` in the app bundle or `app.json`.
- Install `@stream-io/stream-agents` and `@stream-io/stream-agents-react-native` (React 19, RN 0.80+). In a hand-written `package.json` set both to the latest tag: never run `npm view`. **Do not install `stream-chat`** unless separately using Stream Chat.
- **Expo:** Use `npx expo install` and a **development build** (never Expo Go); add the SDK's config plugin to `app.json` (`react-native.md --section "Install the React Native AI Agent SDK"`).
- **RN CLI:** Keep the worklets Babel plugin last in `babel.config.js`, add the iOS microphone, speech and camera usage strings to `Info.plist` and the Android record-audio and camera permissions, and run `pod install` (`react-native.md --section "React Native CLI (without Expo)"`).
- **Voice calls:** Install the WebRTC peers that `react-native.md` lists for the SDK's voice entry point.

## Non-Negotiable React Native Pitfalls

1. **One client per app:** Create it once, set the user before rendering conversations and clear it on sign-out. Hand existing Chat or Video clients to it (`react-native.md --section "Connect a user session"`).
2. **Root providers and safe area:** Wrap the root in the gesture handler root view, the safe area provider and the keyboard provider, in that order. Wrap screens in a safe area view (bottom edge only under a header) and pass the keyboard offset when a tab bar is shown (`ui.md`).
3. **State lifecycle:** Create session state with the SDK's hook, never during render or in a memo. Keep the session open on dispose for a resumable chat, do not start a new chat until its first message, and pass the device time zone (`react-native.md --section "Render an AI chat screen"`). A selector that reads the state store lives at module scope and returns an object or an array, never a bare value (`state.md`).
4. **Real-time voice:** Use the voice view from the SDK's voice entry point, with voice state made from the same session. Switch between the session view and the voice view - never render a composer during a call (`react-native.md --section "Switch between chat and voice mode"`).
5. **Customization order:** Theme and translation providers -> component factory slots, declared outside render -> the message list and composer on their own -> custom UI on the session state (`theming-and-customization.md`).
6. **Device tools, OAuth and A2UI:** Pass tools to the session hook for new and for resumed sessions. Connector sign-in uses the auth-session sign-in with a reverse-domain return URL, and Expo Router's native-intent file must ignore that URL (`connectors/user-connection.md`). React Native supports A2UI, which needs an extra package and a Babel plugin; key the generative UI host per conversation (`generative-ui.md`).
7. **Reconnects and local dev:** Do not add your own reconnect loop on app state changes. A local backend is `localhost` on the iOS simulator and `10.0.2.2` on the Android emulator. For simulator traps, read `stream` -> `simulator-verification.md`.
