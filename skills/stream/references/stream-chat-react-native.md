# Stream Chat - React Native Quick Reference

Prebuilt React Native and Expo UI components (`stream-chat-react-native` / `stream-chat-expo` v10 Latest) on `stream-chat` v10.

## Install & Setup

Requires React Native >= 0.79 (New Architecture), Expo SDK >= 53 (development build, never Expo Go), Node >= 22.18, and `stream-chat` >= 10.0.0. Install one lane wrapper only -- never both:

```bash
# React Native CLI
yarn add stream-chat-react-native stream-chat @react-native-community/netinfo \
  react-native-gesture-handler react-native-reanimated react-native-worklets \
  react-native-teleport react-native-svg react-native-safe-area-context
npx pod-install

# Expo (development build via expo-dev-client)
npx expo install stream-chat-expo stream-chat @react-native-community/netinfo \
  expo-image-manipulator react-native-gesture-handler react-native-reanimated \
  react-native-worklets react-native-svg react-native-teleport react-native-safe-area-context
```

Setup checklist:
- On RN CLI, put `"react-native-worklets/plugin"` last in `babel.config.js` (Expo SDK 54+ `babel-preset-expo` adds it automatically).
- With Reanimated 4, add `"reanimated": { "staticFeatureFlags": { "FORCE_REACT_RENDER_FOR_SETTLED_ANIMATIONS": false } }` to `package.json` and rebuild native.
- Optional native modules: `@op-engineering/op-sqlite` (offline), `@shopify/flash-list` (`MessageFlashList`), `expo-audio` / `react-native-nitro-sound` (voice), `expo-image-picker` / `react-native-image-picker` (camera/photos).

## Client Init & Connect User

Mount `useCreateChatClient` once at the app root above the navigator. Nest `SafeAreaProvider` > `GestureHandlerRootView` > `OverlayProvider` > `Chat` > Navigator:

```tsx
import { useCallback } from "react";
import { Text } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Chat, OverlayProvider, useCreateChatClient } from "stream-chat-react-native"; // or "stream-chat-expo"

export default function App({ userId }: { userId: string }) {
  const tokenProvider = useCallback(async () => (await (await fetch("https://api.example.com/stream-token")).json()).token as string, []);
  const client = useCreateChatClient({
    apiKey: process.env.EXPO_PUBLIC_STREAM_API_KEY!,
    tokenOrProvider: tokenProvider,
    userData: { id: userId, name: "Jane Doe" },
    options: { messageComposer: { drafts: { enabled: true } } },
  });
  return (
    <SafeAreaProvider><GestureHandlerRootView style={{ flex: 1 }}>
      {client ? <OverlayProvider><Chat client={client}>{/* Navigator */}</Chat></OverlayProvider> : <Text>Connecting...</Text>}
    </GestureHandlerRootView></SafeAreaProvider>
  );
}
```

For offline support (`enableOfflineSupport` on `<Chat>`), do not block render on `useCreateChatClient` (`null` until connected): use `StreamChat.getInstance(apiKey)`, call `connectUser` without awaiting before rendering `<Chat>`, and call `client.offlineDb?.resetDB()` before `disconnectUser()` on logout.

## Drop-In UI

Pass only string IDs (`cid`, `threadId`) in navigation params. Register a `ChannelPaginator` on `client.channelManager` and render `<ChannelList>`, `<Channel>`, and `<Thread>` on separate screens:

```tsx
import { useEffect, useMemo } from "react";
import { ChannelPaginator, type ChannelFilters, type SortParamRequest } from "stream-chat";
import { Channel, ChannelList, MessageComposer, MessageList, Thread, useChatContext } from "stream-chat-react-native";

export function ChannelListScreen({ navigation, userId }: any) {
  const { client } = useChatContext();
  const paginator = useMemo(() => new ChannelPaginator({
    client, id: "my-channels",
    filters: { type: "messaging", members: { $in: [userId] } } as ChannelFilters,
    sort: [{ field: "last_message_at", direction: -1 }] as SortParamRequest[],
  }), [client, userId]);

  useEffect(() => {
    client.channelManager.insertPaginator({ paginator });
    return () => { client.channelManager.removePaginator(paginator); paginator.dispose(); };
  }, [client, paginator]);

  return <ChannelList paginator={paginator} onSelect={(ch) => navigation.navigate("Channel", { cid: ch.cid })} />;
}

export function ChannelScreen({ navigation, route, headerHeight }: any) {
  const { client } = useChatContext();
  const channel = client.channelManager.get(route.params.cid);
  if (!channel) return null;
  return (
    <Channel channel={channel} keyboardVerticalOffset={headerHeight} topInset={headerHeight}>
      <MessageList onThreadSelect={(t) => navigation.navigate("Thread", { threadId: t.id })} />
      <MessageComposer />
    </Channel>
  );
}
```

On the thread screen, look up `const thread = client.threads.get(route.params.threadId)` and render `<Thread thread={thread} keyboardVerticalOffset={headerHeight} topInset={headerHeight}><MessageList /><MessageComposer /></Thread>`. Customize UI slots via `<WithComponents overrides={overrides}>` placed above the navigator.

## Channels, Messages & Events

```ts
// Create/watch & query (Channel watches on mount unless initializeOnMount={false})
const channel = client.channel("messaging", "general", { members: [{ user_id: userId }], custom: { name: "General" } });
await channel.watch();
const channels = await client.queryChannelsAndHydrate({
  filter_conditions: { type: "messaging", members: { $in: [userId] } },
  sort: [{ field: "last_message_at", direction: -1 }], limit: 20,
});

// Send message with attachment and custom fields (v10 wraps in { message }) + events
await channel.sendMessage({
  message: {
    text: "Hello from mobile",
    attachments: [{ type: "image", asset_url: "https://example.com/a.png", custom: {} }],
    custom: { source: "mobile" },
  },
});
const sub = client.on("channel.deleted", (e) => { if (e.cid === channel.cid) leave(); });
sub.unsubscribe();
```

## Common Pitfalls

- **Expo Go does not work**: `react-native-teleport`, `@op-engineering/op-sqlite`, and media pickers are native modules; always use a development build (`npx expo prebuild`).
- **Missing `keyboardVerticalOffset` / `topInset`**: omitting `keyboardVerticalOffset` does not default to `0` (falls back to 86.5 iOS / -300 Android). Pass `0` if no header sits above `<Channel>`, or pass the exact header height to both props.
- **`OverlayProvider` placed too low**: place it once above your navigator (and add a dedicated one inside native modals on iOS) or long-press menus and the image gallery render behind screens.
- **Unregistered `ChannelPaginator` or `stopWatching()` on screen leave**: always call `client.channelManager.insertPaginator({ paginator })`, and never call `channel.stopWatching()` when leaving a channel screen (breaks live updates in the list).
- **Duplicate `stream-chat` copies**: ensure `npm ls stream-chat` / `yarn why stream-chat` resolves one single v10 copy, and convert nanosecond timestamps with `nsToDate()`.
- **AI assistants / bots**: do not use `stream-chat-react-native/ai-components` or `stream-chat-expo/ai-components`; build AI features on Stream Agents (`@stream-io/stream-agents-react-native`).

## Deeper Docs

```bash
d=$(getstream docs chat-sdk/react-native)   # Latest RN UI SDK (v10); or chat-sdk/react-native/v9
c=$(getstream docs chat/react-native)       # Low-level Chat API concepts, filters, permissions
```
