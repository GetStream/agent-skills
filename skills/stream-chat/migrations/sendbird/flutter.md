# Migrating Sendbird -> Stream Chat (Flutter)

Read [`data-migration.md`](data-migration.md) if migrating live Sendbird data, and verify every Stream symbol in `getstream docs chat-sdk/flutter`.

## Migration Steps (Flutter)

1. **Swap dependencies:** Remove `sendbird_chat_sdk` / `sendbird_sdk` from `pubspec.yaml`. Add `stream_chat_flutter` (v10+).
2. **Replace init & auth:** Replace `SendbirdChat.init(appId:)` + `SendbirdChat.connect(userId, accessToken:)` with a single `StreamChatClient(apiKey)` created once before `runApp`, `await client.connectUserWithProvider(...)` (never dev tokens), and `MaterialApp(builder: (_, child) => StreamChat(client: client, child: child!))`.
3. **Map models, events & UI:**
   - `GroupChannelListQuery` -> `StreamChannelListController` (stored as `late final` on `State`, disposed in `dispose()`) + `StreamChannelListView`
   - `GroupChannel` -> `Channel` (`client.channel('messaging', id: ...)`); `BaseMessage` -> `Message` (`extraData` or custom `Attachment`)
   - `GroupChannelHandler` -> `channel.on('message.new', ...)` or reactive `StreamMessageListView` + `StreamMessageInput` inside `<StreamChannel>`
   - Push (`SendbirdChat.registerPushToken`) -> `client.addDevice(token, PushProvider.firebase | PushProvider.apn, pushProviderName: ...)`
   - Theming & custom rows -> `StreamChatThemeData` + `StreamMessageWidget` / `itemBuilder` (see [`../../design-matching/flutter.md`](../../design-matching/flutter.md))
4. **Verify:** Confirm zero `sendbird` imports remain in `pubspec.yaml` or `lib/`, ensure `disconnectUser()` is awaited on account switch, and test channels, messages, reactions, threads, and attachments.
