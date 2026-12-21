# Stream Chat Design Matching - Android (Jetpack Compose)

Read [`methodology.md`](methodology.md) first. Take every theme property and component factory slot from the `chat-sdk/android` docs, by section or by search - never from memory.

## Mechanism Map (Android v7+ Compose)

1. **Two axes only (theming vs structure):**
   - **Theming:** Colors and typography only (`compose/general-customization/chat-theme.md --section "Customization"`). There is **no styles axis** and no public shape or dimension tokens - padding, corner radius, bubble shape, and composer layout are **Structure** (slot overrides).
   - **Derived bubble colors trap:** The outgoing bubble's background, text and border colors are computed inside the SDK from the brand, accent and chrome colors; they are not constructor parameters. Recolor bubbles by providing the full brand color scale, or by overriding the bubble and content slots.
2. **Structure (component factory slots):**
   - Prefer the **narrowest slot**. Overriding a composite slot (the message container, the channel header, the composer) drops its sub-features unless you re-render them: read `compose/general-customization/component-factory.md --section "Customization options"` or the default composable in the SDK source first.
   - **Channel list rows:** Match type-dependent leading icons (public `#`, private lock, DM member avatar), unread weight, and badges.
   - **Channel header:** The default trailing slot renders a channel avatar/facepile - override it when the design shows action icons.
   - **Composer:** The default row is bottom-aligned with a bordered pill around the input; override the composer slot for multi-row workplace layouts.
3. **XML / Views apps:** Customize via XML theme attributes and custom view holder factories per `ui/general-customization/theming.md`, without converting the app to Compose.
