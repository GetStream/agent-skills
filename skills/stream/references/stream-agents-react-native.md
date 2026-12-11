# Stream Agents - React Native Quick Reference

Expo and React Native CLI chat, real-time voice, device tools, and A2UI generative UI using `@stream-io/stream-agents` and `@stream-io/stream-agents-react-native`.

## Install & Setup

Requires React 19+, React Native 0.80+, and both Agents packages `>=0.9.0` on the same minor. Expo requires a **development build** (`npx expo run:ios` / `run:android`), never Expo Go.

```bash
npx expo install @stream-io/stream-agents @stream-io/stream-agents-react-native \
  react-native-reanimated react-native-worklets react-native-gesture-handler \
  react-native-keyboard-controller react-native-safe-area-context react-native-svg \
  expo-image-picker expo-clipboard @react-native-community/netinfo
npx expo install @stream-io/video-react-native-sdk @stream-io/video-client \
  @stream-io/react-native-webrtc @config-plugins/react-native-webrtc @shopify/react-native-skia # voice
npx expo install @a2ui/web_core && npm install -D @babel/plugin-transform-export-namespace-from  # GenUI (A2UI only)
```

- **Expo `app.json`:** list `@stream-io/stream-agents-react-native` in `plugins` (dictation + iOS keys); add `@stream-io/video-react-native-sdk` and `@config-plugins/react-native-webrtc` for voice.
- **RN CLI:** use `react-native-image-picker` + `@react-native-clipboard/clipboard`, `react-native-worklets/plugin` last in `babel.config.js` (A2UI plugin before it), `$StreamAgentsEnableDictation = true` in `ios/Podfile`, iOS `Info.plist` mic/speech/camera keys, Android `RECORD_AUDIO` + `CAMERA`. Keep existing `stream-chat` 9/10 untouched.

## Client Init & Auth

One singleton per app; fetch tokens from your backend's full URL (`localhost` iOS sim, `10.0.2.2` Android emulator, LAN IP on device). Never embed `STREAM_API_SECRET`.

```ts
import { StreamAgents } from "@stream-io/stream-agents";
export const agents = new StreamAgents({ apiKey: "your_api_key" });

export async function signIn(user: { id: string; name?: string }) {
  await agents.setUser(user, async () => {
    const res = await fetch("https://your-app.example.com/api/agent-token");
    if (!res.ok) throw new Error(`token: ${res.status}`);
    return res.text();
  });
}
// Optional before first session: agents.use({ chat: existingChat, video: existingVideo });
export const signOut = () => agents.clearUser();
```

## Drop-In Chat UI

Wrap the app root once in `GestureHandlerRootView` > `SafeAreaProvider` > `KeyboardProvider`. Views pad no safe area; wrap screens in `SafeAreaView` (pass `keyboardOffset` via module-scope `componentFactory` above tab bars).

```tsx
import { SafeAreaView } from "react-native-safe-area-context";
import { AgentSessionView, AgentThemeProvider, authSessionSignIn, useAgentSessionState } from "@stream-io/stream-agents-react-native";
import { agents } from "./session";

export function ChatScreen({ sessionId }: { sessionId?: string }) {
  const state = useAgentSessionState(agents.agent("my-agent"), {
    sessionId, closeOnDispose: false, startsImmediately: Boolean(sessionId),
    session: { timezone: Intl.DateTimeFormat().resolvedOptions().timeZone, returnUrl: "com.example.assistant:/connected" },
    signIn: authSessionSignIn({ callbackScheme: "com.example.assistant" }), // Expo Router: return null in +native-intent.tsx
  });
  return state ? (
    <AgentThemeProvider style={{ colors: { accent_blue: "#005fff" } }}>
      <SafeAreaView style={{ flex: 1 }}><AgentSessionView state={state} suggestions={["Help me"]} /></SafeAreaView>
    </AgentThemeProvider>
  ) : null;
}
```

## Custom UI & State Layer

Read `state.state` via `useStateStore` with a module-scope selector.

```tsx
import { useState } from "react";
import { Button, Text, TextInput, View } from "react-native";
import type { AgentSessionStateValue } from "@stream-io/stream-agents/chat";
import { useStateStore } from "@stream-io/stream-agents/react";
import { isAnswering, useAgentSessionState } from "@stream-io/stream-agents-react-native";
import { agents } from "./session";

const selectChat = ({ messages, status }: AgentSessionStateValue) => ({ messages, status });

export function CustomChat() {
  const state = useAgentSessionState(agents.agent("my-agent"));
  const view = useStateStore(state?.state, selectChat);
  const [text, setText] = useState("");
  if (!state || !view) return null;
  const answering = isAnswering(view.status);
  return (
    <View style={{ flex: 1 }}>
      {view.messages.map((m) => <Text key={m.id}>{m.text}</Text>)}
      <TextInput value={text} onChangeText={setText} />
      <Button title={answering ? "Stop" : "Send"} onPress={() => (answering ? state.interrupt() : (state.createResponse(text), setText("")))} />
    </View>
  );
}
// Session list (skip incognito rows without conversation_id; also .search(), .pin(), .unpin()):
// const page = await agents.agent("my-agent").sessions.query({ filter: { project_id: "support" }, sort: [{ field: "pinned" }, { field: "last_message_at" }], limit: 50 });
// const rows = page.items.filter((s) => s.conversation_id);
```

## Client Tools, Voice & Generative UI

List every device tool under `tools:` in `agent.yaml`. Executor rule: with `approval` -> omit `executor`; without `approval` -> `executor: "client"` + `displayTitle`. Use `useTool(session, tool)` for live screen state.

```tsx
import "@stream-io/video-react-native-sdk"; // Must run before voice call code.
import { useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import * as Location from "expo-location";
import { Tools } from "@stream-io/stream-agents";
import { VoiceState } from "@stream-io/stream-agents/video";
import { AgentSessionView, AIUIHost, aiUIActionJSON, useAgentSessionState } from "@stream-io/stream-agents-react-native";
import { createA2UIRenderer } from "@stream-io/stream-agents-react-native/a2ui";
import { VoiceView } from "@stream-io/stream-agents-react-native/voice";
import { z } from "zod";
import { agents } from "./session";

const tools = new Tools().register({
  name: "get_location", description: "Read device coordinates.", parameters: z.object({ reason: z.string() }),
  displayTitle: "Checking where you are", approval: { title: "Share your location?", reasonArgument: "reason" },
  run: async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== "granted") throw new Error("Location permission denied.");
    const { coords } = await Location.getCurrentPositionAsync({});
    return `${coords.latitude}, ${coords.longitude}`;
  },
});

export function VoiceAndGenUIScreen() {
  const state = useAgentSessionState(agents.agent("my-agent"), { tools });
  const [talking, setTalking] = useState(false);
  const ui = useMemo(() => state && new AIUIHost({
    components: [], renderers: [createA2UIRenderer()], // A2UI only on React Native
    send: (a) => state.createResponse(a.label, { uiAction: aiUIActionJSON(a) }),
  }), [state]);
  if (!state) return null;
  if (talking) return <VoiceView autoStart voice={VoiceState.forSession(state)} onHangUp={() => setTalking(false)} />;
  return <View style={{ flex: 1 }}><Pressable onPress={() => setTalking(true)}><Text>Talk</Text></Pressable><AgentSessionView state={state} ui={ui} /></View>;
}
```

## Common Pitfalls

- **Import `"@stream-io/video-react-native-sdk"` first** before voice code; rebuild native dev client after adding voice/Skia.
- **A2UI only on React Native:** no OpenUI renderer exists; memoize `AIUIHost` per `state` so `send` is never stale.
- **No custom `AppState` reconnect logic:** the SDK redials dropped sockets for 5 min automatically; install `@react-native-community/netinfo` for offline state.
- **Pass `timezone` explicitly** in `session` options (JS auto-detection runs in browsers only), and do not feed a new `session.id` back into `sessionId`.
- **Ask via `state.createResponse`, never `channel.sendMessage`:** avoid `stream-chat-react-native/ai-components` and `@stream-io/chat-react-native-ai`.

## Deeper Docs

- Local docs: `d=$(getstream docs agents)` (`$d/quickstart.md`, `$d/state.md`, `$d/ui.md`, `$d/sessions.md`, `$d/tool-calling-and-dispatch.md`)
- Platform runbook: `skills/stream-react-native/stream-agents.md`
