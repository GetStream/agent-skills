# Stream Chat Design Matching - Swift / iOS

Read [`methodology.md`](methodology.md) first, and verify exact `ViewFactory`, `Appearance`, and State Layer symbols in `getstream docs chat-sdk/ios`.

## Mechanism Map (SwiftUI & UIKit)

1. **Three Axes on iOS (`Appearance` + `ViewFactory` + `Styles`):**
   - **Theming:** Customize `Appearance(colors: ..., fonts: ..., images: ...)` passed into `StreamChat(chatClient:appearance:)` (confirm exact `ColorPalette` / `Fonts` properties in `$d` - never guess token names).
   - **Structure (SwiftUI `ViewFactory`):** Implement a custom `ViewFactory` and override ONLY the narrowest factory methods you need:
     - Channel list row: `makeChannelListItem(...)` / `makeChannelListHeaderViewModifier(...)`
     - Message header: `makeChannelHeaderViewModifier(...)` (replaces default trailing channel avatar with action icons)
     - Message row: `makeMessageContainerView(...)`, `makeMessageTextView(...)`, `makeMessageReactionsView(...)`
     - Composer: `makeMessageComposerView(...)` / `makeLeadingComposerView(...)` / `makeTrailingComposerView(...)`
   - **UIKit:** Subclass `Components.default` and register custom cells/views (`channelListCell`, `messageContentView`, `composerVC`).
2. **When to use Custom UI (State Layer):**
   - For livestream/overlay chat (Twitch/YouTube/live-shopping), link `StreamChat` WITHOUT `StreamChatSwiftUI` and build views directly on `LivestreamChat` / `ChatChannelController` + `@MainActor` state (verify exact State Layer docs in `$d`).
3. **Navigation rule:** Keep default `ChatChannelListView` -> push `ChatChannelView` navigation; delete any temporary single-channel screenshot scaffold before delivery.
