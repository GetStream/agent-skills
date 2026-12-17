# Stream Chat Design Matching - React Native & Expo

Read [`methodology.md`](methodology.md) first, and verify exact theme keys and component props in `getstream docs chat-sdk/react-native/v<major>`.

## Mechanism Map (React Native)

1. **Theming (`OverlayProvider` `value={{ style: theme }}`):**
   - Pass a `DeepPartial<Theme>` object to `<OverlayProvider value={{ style: theme }}>` (covering `colors`, `channelPreview`, `messageSimple`, `messageInput`, `inlineDateSeparator`, `reply`, `reactionList` - confirm exact keys in `$d/guides/theming/`).
2. **Structure (Component Slot Props):**
   - **Channel list rows:** `<ChannelList Preview={CustomPreview} PreviewAvatar={...} PreviewStatus={...} />` (differentiate public `#`, private lock, and DM avatars).
   - **Channel header:** Render your screen's navigation header directly above `<Channel>` with exact title/subtitle/trailing action icons.
   - **Message rows:** Override narrow slots on `<Channel>` (`MessageSimple`, `MessageContent`, `MessageHeader`, `MessageFooter`, `ReactionList`, `Card`) using `useMessageContext()` so long-press actions, threads, replies, and attachments continue working.
   - **Composer:** Override `<MessageInput Input={...} SendButton={...} AttachButton={...} />` (or `AdditionalTextInputProps`) for multi-row vs pill composer layouts.
3. **Verification:** Test on iOS Simulator / Android Emulator (read `stream` -> `simulator-verification.md`) with realistic channels, reactions, threads, and attachments.
