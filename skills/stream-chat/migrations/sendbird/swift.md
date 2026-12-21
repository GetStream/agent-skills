# Migrating Sendbird -> Stream Chat (Swift / iOS)

Read [`data-migration.md`](data-migration.md) if migrating live Sendbird data. Take every Stream name from the `chat-sdk/ios` docs, several symbols per search.

## Migration Steps (Swift / iOS)

1. **Swap packages:** Remove the Sendbird chat and UIKit packages from SPM or CocoaPods. Add `GetStream/stream-chat-swiftui` (SwiftUI) or `GetStream/stream-chat-swift` (UIKit) (`basics/installation.md`).
2. **Replace init and auth:** Replace the Sendbird initialize and connect calls with one chat client and UI context created at the app root, connected with a backend JWT through a token provider, never a development token (`swiftui/getting-started.md`, `uikit/getting-started.md`). Wait for logout to complete on account switch.
3. **Map UI and models:**
   - Group channel list screen -> the Stream channel list view (SwiftUI) or view controller (UIKit).
   - Group channel screen -> the Stream channel view or view controller.
   - Group channel -> a channel with a `messaging` channel id; base message -> a chat message. The custom type and data string become extra data or a custom attachment payload (`client/extra-data.md`, `uikit/guides/custom-attachments.md`).
   - Sendbird themes and module sets -> appearance plus a view factory (SwiftUI) or custom components (UIKit); see [`../../design-matching/swift.md`](../../design-matching/swift.md).
   - Push token registration -> adding a device for the current user, with the push provider's name (`guides/push-notifications.md`).
4. **Verify:** Remove all Sendbird imports, confirm the code is clean under Swift 6 concurrency checking, and test channel list -> message screen -> reactions/threads/attachments.
