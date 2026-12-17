# Stream Chat Design Matching - Android (Jetpack Compose)

Read [`methodology.md`](methodology.md) first, and verify exact `StreamDesign` and `ChatComponentFactory` symbols in `getstream docs chat-sdk/android`.

## Mechanism Map (Android v7+ Compose)

1. **Two Axes Only (Theming vs Structure):**
   - **Theming (`StreamDesign.Colors` / `Typography`):** Colors and fonts only. There is **no `Styles` axis** and no public shapes/dimens tokens - padding, corner radius, bubble shape, and composer layout are **Structure** (slot overrides).
   - **Derived bubble colors trap:** `chatBgOutgoing`, `chatTextOutgoing`, and `chatBorder*` are computed internally from `brand` / `accentPrimary` / `chrome` - not direct constructor params. Recolor bubbles by providing the full `brand` `ColorScale` or overriding `MessageBubble` + `MessageContent`.
2. **Structure (`ChatComponentFactory` slots):**
   - Prefer the **narrowest slot**. Overriding composite slots (`MessageContainer`, `ChannelHeader`, `MessageComposer`) drops their sub-features unless you re-render them (inspect the default `@Composable` in `$d` or SDK source first).
   - **Channel list rows:** Match type-dependent leading icons (public `#`, private lock, DM member avatar), unread weight, and badges.
   - **Channel header:** Default trailing slot renders a channel avatar/facepile - override it when the design shows action icons.
   - **Composer:** Default row is bottom-aligned with a bordered pill inside `MessageInput`; override the composer slot for multi-row workplace layouts.
3. **XML / Views apps:** Customize via XML theme attributes and custom ViewHolder factories (`MessageListView` / `ChannelListView`) per `$d` without converting the app to Compose.
