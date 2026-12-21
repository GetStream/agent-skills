# Stream Chat Design Matching - Swift / iOS

Read [`methodology.md`](methodology.md) first. Take every appearance property, factory method and state layer type from the `chat-sdk/ios` docs, by section or by search - never from memory.

## Mechanism Map (SwiftUI & UIKit)

1. **Three axes on iOS (appearance, view factory, styles):**
   - **Theming:** Colors, fonts and images are set on the SDK's appearance object, passed in when the UI context is created (`swiftui/theming.md --section "Colors and Fonts"`, or `uikit/theming.md`) - never guess token names.
   - **Structure (SwiftUI view factory):** Implement a view factory and override ONLY the narrowest factory methods you need. `swiftui/view-customizations.md --section "Complete ViewFactory reference"` lists them by region: channel list row and header, channel header (replace the default trailing channel avatar with action icons), message row parts, and the composer with its leading and trailing views.
   - **UIKit:** Subclass the default components and register your custom cells and views (`uikit/custom-components.md`).
2. **When to use custom UI (state layer):** For livestream/overlay chat (Twitch/YouTube/live-shopping), link the low-level client package WITHOUT the SwiftUI package and build views directly on the livestream chat or the channel controller, with main-actor state (`client/livestream-chat.md --section "Usage"`, `client/state-layer-overview.md`).
3. **Navigation rule:** Keep the default channel list -> pushed channel view navigation; delete any temporary single-channel screenshot scaffold before delivery.
