# Migrating Sendbird -> Stream Chat (Flutter)

Read [`data-migration.md`](data-migration.md) if migrating live Sendbird data. Take every Stream name from the `chat-sdk/flutter` docs, several symbols per search.

## Migration Steps (Flutter)

1. **Swap dependencies:** Remove the Sendbird packages from `pubspec.yaml`. Add `stream_chat_flutter` (v10+).
2. **Replace init and auth:** Replace the Sendbird init and connect calls with one chat client created before the app runs, connected with a token provider (never dev tokens), and the SDK's root widget set through the app builder (`stream-chat-flutter/introduction.md`, `guides/initialize-stream-chat-widget-tree.md`).
3. **Map models, events and UI:**
   - Group channel list query -> a channel list controller, kept on the widget's state and disposed with it, plus the channel list view (`stream-chat-flutter/channel-list/stream-channel-list-view.md`).
   - Group channel -> a channel of type `messaging`; base message -> a message. The custom type and data string become extra data or a custom attachment (`stream-chat-flutter/message-composer/attachments.md`).
   - Channel handler -> channel event listeners, or the reactive message list and composer inside the channel widget (`stream-chat-flutter/message-list/stream-message-list-view.md`).
   - Push token registration -> adding a device on the client, with the push provider and its name (`guides/push-notifications/adding-push-notifications.md`).
   - Theming and custom rows -> theme data plus message builders; see [`../../design-matching/flutter.md`](../../design-matching/flutter.md).
4. **Verify:** Confirm zero Sendbird imports remain in `pubspec.yaml` or `lib/`, make sure the disconnect is awaited on account switch, and test channels, messages, reactions, threads, and attachments.
