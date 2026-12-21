# Stream Chat Design Matching - Flutter (Dart)

Read [`methodology.md`](methodology.md) first. Take every theme property, widget and builder signature from the `chat-sdk/flutter` docs, by section or by search - never from memory: v10 renamed many widgets and theme fields.

## Mechanism Map (Flutter)

1. **Theming:** Wrap the app in the SDK's theme, with theme data for colors, text, channel previews, messages and the composer (`stream-chat-flutter/stream-chat-and-theming.md`). `stream_chat_flutter` re-exports the core Flutter package, which holds the shared theme, color scheme and component builders.
2. **Structure (props, component factory, builders):** `stream-chat-flutter/customizing-widgets.md` gives the three levels (`--section "StreamComponentFactory"`, `--section "Per-widget builder callbacks"`). Use the narrowest one that reaches the region.
   - **Channel list rows:** Build the row yourself (`stream-chat-flutter/channel-list/stream-channel-list-view.md`); differentiate public `#`, private lock, and DM avatars, and keep the unread indicator and last-message preview.
   - **Channel header:** Replace the default trailing avatar with the design's action buttons (`stream-chat-flutter/stream-channel-header.md`).
   - **Message rows:** Switch between bubble and flat workplace rows through the message item's builders, without losing reactions, threads, or attachments (`stream-chat-flutter/message-list/stream-message-item.md`).
   - **Composer:** Configure the composer's actions and buttons, or build a multi-row workplace layout around its controller (`stream-chat-flutter/message-composer/stream-message-composer.md`).
3. **When to use custom UI (`stream_chat_flutter_core`):** For livestream/overlay chat where the prebuilt messaging widgets fight the layout, use the core package's builders directly on the low-level client (`stream-chat-flutter-core/introduction.md`).
