# Migrating Sendbird -> Stream Chat (Swift / iOS)

Read [`data-migration.md`](data-migration.md) if migrating live Sendbird data, and verify every Stream symbol in `getstream docs chat-sdk/ios`.

## Migration Steps (Swift / iOS)

1. **Swap packages:** Remove `SendbirdChatSDK` / `SendbirdUIKit` from SPM or CocoaPods. Add `StreamChat` + `StreamChatSwiftUI` (SwiftUI) or `StreamChatUI` (UIKit).
2. **Replace init & auth:** Replace `SendbirdUI.initialize(applicationId:)` + `SendbirdChat.connect(userId:authToken:)` with a single `ChatClient(config:)` + `StreamChat(chatClient:)` initialized at app root (`AppDelegate` / `UIApplicationDelegateAdaptor`), connecting with a backend JWT via `TokenProvider` (never `devToken()`). Wait for `logout` completion on account switch.
3. **Map UI & models:**
   - `SBUGroupChannelListViewController` -> `ChatChannelListView` (SwiftUI) or `ChatChannelListVC` (UIKit)
   - `SBUGroupChannelViewController` -> `ChatChannelView` (SwiftUI) or `ChatChannelVC` (UIKit)
   - `GroupChannel` -> `ChatChannel` (`ChannelId(type: .messaging, id: ...)`); `BaseMessage` -> `ChatMessage`; `customType`/`data` -> `extraData: [String: RawJSON]` or custom `AttachmentPayload`
   - `SBUTheme` / `SBUModuleSet` -> `Appearance` + `ViewFactory` (SwiftUI) or `Components.default` (UIKit) (see [`../../design-matching/swift.md`](../../design-matching/swift.md))
   - Push (`SendbirdChat.registerDevicePushToken`) -> `chatClient.currentUserController().addDevice(.apn(token: ..., providerName: ...))`
4. **Verify:** Remove all `import Sendbird*` statements, confirm Swift 6 `@MainActor` / `Sendable` cleanliness, and test channel list -> message screen -> reactions/threads/attachments.
