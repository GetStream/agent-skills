# Migrating Sendbird -> Stream Chat (Android / Kotlin)

Read [`data-migration.md`](data-migration.md) if migrating live Sendbird data. Take every Stream name from the `chat-sdk/android` docs, several symbols per search.

## Migration Steps (Android)

1. **Swap dependencies:** Remove the Sendbird chat and UIKit artifacts from Gradle. Add the Stream Maven repository and `io.getstream:stream-chat-android-compose` (Compose) or `io.getstream:stream-chat-android-ui-components` (XML/Views), keeping the app's existing UI framework (`basics/installation.md`).
2. **Replace init and auth:** Replace the Sendbird init and connect calls with one chat client built in the application class, connected through a token provider, never a development token (`compose/overview.md`; XML: `ui/overview.md`).
3. **Map UI and models:**
   - Channel list fragment or activity -> the channels screen (Compose, `compose/channel-components/channels-screen.md`) or the channel list view (XML, `ui/channel-components/channel-list.md`).
   - Channel fragment or activity -> the channel screen (Compose v7+, `compose/message-components/channel-screen.md`) or the message list and composer views (XML, `ui/message-components/message-list.md`, `ui/message-components/message-composer.md`).
   - Group channel -> a channel whose cid is `messaging:<id>`; base message -> a message. The custom type and data string become extra data or a custom attachment (`compose/general-customization/attachment-factory.md`, `ui/guides/adding-custom-attachments.md`).
   - Sendbird themes and adapters -> theme colors and typography plus component factory slots; see [`../../design-matching/android.md`](../../design-matching/android.md).
   - Push token registration -> the Stream Firebase push device generator set on the client builder (`guides/push-notifications/push-providers/firebase.md`).
4. **Verify:** Remove all Sendbird imports and Gradle coordinates, make sure view models come from a factory or dependency injection (never remembered state), and verify channel list, messages, reactions, threads, and push.
