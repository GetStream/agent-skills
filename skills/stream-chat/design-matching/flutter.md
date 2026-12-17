# Stream Chat Design Matching - Flutter (Dart)

Read [`methodology.md`](methodology.md) first, and verify exact `StreamChatThemeData` and builder signatures in `getstream docs chat-sdk/flutter`.

## Mechanism Map (Flutter)

1. **Theming (`StreamChatTheme` / `StreamTheme` / `StreamColorScheme`):**
   - Wrap with `StreamChatTheme(data: StreamChatThemeData(...))` covering `colorTheme`, `textTheme`, `channelPreviewTheme`, `ownMessageTheme`, `otherMessageTheme`, and `messageInputTheme`. Remember `stream_chat_flutter` re-exports `stream_core_flutter` (`StreamTheme`, `StreamColorScheme`, `StreamComponentBuilders`).
2. **Structure (Widget Builders & Slots):**
   - **Channel list rows:** Pass `itemBuilder` to `StreamChannelListView` (differentiate public `#`, private lock, and DM avatars; preserve unread indicator and last-message preview).
   - **Channel header:** Override `StreamChannelHeader` (`leading`, `title`, `subtitle`, `actions`) to replace the default trailing avatar with design action buttons.
   - **Message rows:** Pass `messageBuilder` to `StreamMessageListView` (wrap/configure `StreamMessageWidget` or override specific sub-builders like `textBuilder`, `bottomRowBuilder`, `userAvatarBuilder`) to switch between bubble and flat workplace rows without losing reactions, threads, or attachments.
   - **Composer:** Configure `StreamMessageInput` (`actions`, `actionsLocation`, `sendButtonBuilder`, `attachmentButtonBuilder`, `inputDecoration`) or build a multi-row workplace wrapper around `StreamMessageInputController`.
3. **When to use Custom UI (`stream_chat_flutter_core`):**
   - For livestream/overlay chat where prebuilt messaging widgets fight the layout, use `stream_chat_flutter_core` builders (`StreamChannelListCore`, `StreamMessageListCore`) directly on the low-level client.
