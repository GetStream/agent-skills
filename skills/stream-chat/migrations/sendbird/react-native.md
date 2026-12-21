# Migrating Sendbird -> Stream Chat (React Native / Expo)

Read [`js-mapping.md`](js-mapping.md) first (and [`data-migration.md`](data-migration.md) if migrating live Sendbird data). Take every Stream name from the `chat-sdk/react-native/v<major>` docs, several symbols per search.

## Migration Steps (React Native / Expo)

1. **Swap dependencies:** Remove `@sendbird/chat`, `@sendbird/uikit-react-native`, and the Sendbird native services. Install `stream-chat-expo` (Expo) or `stream-chat-react-native` (bare RN) plus the matching `stream-chat` and the native peer dependencies `getting-started/installation.md` lists.
2. **Replace provider root:** Replace the Sendbird UIKit container with the gesture handler root view, the overlay provider and the chat provider, in that order, around a single client connected once at the app root (`getting-started/quick-start.md`).
3. **Map screens and navigation:** The channel list fragment becomes the Stream channel list, which navigates to your channel screen on select; the channel fragment becomes a channel with its message list and composer; the thread fragment becomes the same channel given a thread, with the thread component inside (`getting-started/quick-start.md` shows all three).
4. **Offline cache, push and custom types:**
   - Configure offline support and reset the local database on user switch or logout (see [`../../sdks/react-native.md`](../../sdks/react-native.md)).
   - Replace Sendbird push token registration with Stream device registration; the call differs between v9 and v10 (`features/app-experience/push-notifications.md`).
   - Replace the custom type and data string with Stream custom fields or custom attachments, rendered through the narrowest override (`features/rich-content/attachments-and-uploads.md`).
5. **Verify:** Confirm zero `@sendbird/*` imports remain and verify on simulator/emulator (read `stream` -> `simulator-verification.md`).
