# Stream Chat Design Matching - React (Web)

Read [`methodology.md`](methodology.md) first. Take every CSS variable, override key and prop from the `chat-sdk/react/v<major>` docs (v15 paths below), by section or by search - never from memory.

## Mechanism Map (React)

1. **Theming (CSS variables and theme class):**
   - Import the pinned major's CSS entry point (`getting-started/installation.md`), then override the SDK's CSS custom properties for colors, spacing and borders. Read `features/app-experience/theming.md --section "Design tokens"`, then find each variable with one search; never read the 32-46 KB `reference/theming-variables/` pages whole.
   - Never fight SDK styles with brittle important-flag hacks across internal class names when a CSS variable or a component override exists.
2. **Structure (component overrides):** `ui/components/overriding-components.md --section "Override keys by area"` lists the override for every region.
   - **Channel list rows:** Override the row preview (`ui/components/channel-list-ui.md`); handle public `#`, private lock, DM avatar and unread badge cleanly. In v15 a channel's name is under its custom data.
   - **Channel header:** Override the header and replace the default avatar/facepile trailing area with the design's action buttons (`ui/components/channel-ui.md`).
   - **Message rows:** Override the message, or a narrower part of it, and keep the message context that drives reactions, threads, replies and edit/delete actions (`ui/components/message-ui.md`).
   - **Composer:** In v15+, customize the composer's slots for a multi-row workplace box or a single-row pill (`component-reference/message-composer/messagecomposer.md --section "UI customization"`).
   - **Keep all shipped features intact:** Threads, reactions, attachments, typing indicators, and capability guards.
