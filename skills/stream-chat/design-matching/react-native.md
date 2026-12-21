# Stream Chat Design Matching - React Native & Expo

Read [`methodology.md`](methodology.md) first. Take every theme key, override key and prop from the `chat-sdk/react-native/v<major>` docs (v10 paths below), by section or by search - never from memory.

## Mechanism Map (React Native)

1. **Theming (a partial theme object):** Pass a partial theme through the SDK's overlay provider. Read `features/app-experience/theming.md --section "Setting the theme"`, then find each theme key with one search; never read the 116 KB `reference/theme/theme-object.md` whole.
2. **Structure (component overrides):** `ui/components/overriding-components.md --section "Override keys by area"` lists the override for every region.
   - **Channel list rows:** Override the row preview or one of its parts (`ui/components/channel-list-ui.md`); differentiate public `#`, private lock, and DM avatars.
   - **Channel header:** Render your screen's navigation header directly above the channel, with the design's exact title, subtitle and trailing action icons.
   - **Message rows:** Override the narrowest message part and keep the message context, so long-press actions, threads, replies, and attachments continue working (`ui/components/message-ui.md`).
   - **Composer:** Override the composer's input and buttons for a multi-row or a pill layout (`ui/components/message-composer-ui.md`).
3. **Verification:** Test on iOS Simulator / Android Emulator (read `stream` -> `simulator-verification.md`) with realistic channels, reactions, threads, and attachments.
