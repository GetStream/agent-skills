# Migrating Sendbird -> Stream Chat (React Native / Expo)

Read [`js-mapping.md`](js-mapping.md) first (and [`data-migration.md`](data-migration.md) if migrating live Sendbird data). Verify every Stream symbol in `getstream docs chat-sdk/react-native/v<major>`.

## Migration Steps (React Native / Expo)

1. **Swap dependencies:** Remove `@sendbird/chat`, `@sendbird/uikit-react-native`, and Sendbird native services. Install `stream-chat-expo` (Expo) or `stream-chat-react-native` (bare RN) plus matching `stream-chat` and required native peer deps (`react-native-gesture-handler`, `react-native-reanimated`, `react-native-svg`).
2. **Replace provider root:** Replace `<SendbirdUIKitContainer>` with `<GestureHandlerRootView>` -> `<OverlayProvider>` -> `<Chat client={client}>` using a single client connected once at app root.
3. **Map screens & navigation:**
   - `GroupChannelListFragment` -> `<ChannelList filters sort onSelect={(channel) => navigate('Channel', { channel })} />`
   - `GroupChannelFragment` -> `<Channel channel={channel}><MessageList /><MessageInput /></Channel>`
   - `GroupChannelThreadFragment` -> `<Channel channel={channel} thread={thread} threadList><Thread /></Channel>`
4. **Offline cache, push & custom types:**
   - Configure offline support with `resetDB` on user switch/logout (see [`../../sdks/react-native.md`](../../sdks/react-native.md)).
   - Replace Sendbird push registration (`registerAPNSPushTokenForCurrentUser` / `registerFCMPushTokenForCurrentUser`) with `client.createDevice({ id: token, push_provider: 'apn' | 'firebase', push_provider_name })` on v10 (or `client.addDevice(...)` on v9 and earlier).
   - Replace `message.customType` / `data` with Stream custom fields or custom `attachments` + narrow slot overrides.
5. **Verify:** Confirm zero `@sendbird/*` imports remain and verify on simulator/emulator (read `stream` -> `simulator-verification.md`).
