# Stream Chat Design Matching - React (Web)

Read [`methodology.md`](methodology.md) first, and verify exact CSS variables and component prop names in `getstream docs chat-sdk/react/v<major>`.

## Mechanism Map (React)

1. **Theming (CSS variables & theme class):**
   - Import the pinned major's CSS entry point (`$d/reference/entry-points-and-css-files.md`), then override Stream CSS custom properties (`--str-chat__primary-color`, `--str-chat__background-color`, `--str-chat__message-bubble-color`, spacing/border tokens - confirm exact variable names in `$d/theming/`).
   - Never fight SDK styles with brittle `!important` hacks across internal class names when CSS variables or a component override exist.
2. **Structure (Component Slot Overrides):**
   - **Channel list rows:** Pass custom `Preview` prop to `<ChannelList Preview={CustomChannelPreview} />` (handle public `#`, private lock, DM avatar, unread badge cleanly).
   - **Channel header:** Pass custom `ChannelHeader` inside `<Window>` (replace default avatar/facepile trailing area with design action buttons).
   - **Message rows:** Pass `Message={CustomMessage}` (or narrower sub-slots like `MessageSimple` / `Attachment` / `ReactionSelector`) to `<Channel>` while preserving `useMessageContext()` (reactions, threads, replies, edit/delete actions).
   - **Composer:** In v15+, customize `MessageComposer` / `MessageInput` slots (multi-row workplace box vs single-row pill) via `<Channel Input={...} />` or `MessageComposer` primitives from `$d/component-reference/message-composer/messagecomposer.md`.
   - **Keep all shipped features intact:** Threads (`<Thread />`), reactions, attachments, typing indicators (`<TypingIndicator />`), and capability guards (`own_capabilities`).
