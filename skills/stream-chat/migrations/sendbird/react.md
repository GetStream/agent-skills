# Migrating Sendbird -> Stream Chat (React Web)

Read [`js-mapping.md`](js-mapping.md) first (and [`data-migration.md`](data-migration.md) if migrating live Sendbird data). Verify every Stream symbol in `getstream docs chat-sdk/react/v<major>`.

## Migration Steps (React Web)

1. **Swap dependencies:** Remove `@sendbird/chat`, `@sendbird/uikit-react`, and Sendbird CSS imports. Install `stream-chat-react` (latest or pinned major) and its matching `stream-chat` peer. Import the pinned major's CSS (`$d/reference/entry-points-and-css-files.md`).
2. **Replace provider & auth:** Replace `<SendbirdProvider appId userId accessToken>` with `useCreateChatClient({ apiKey, tokenOrProvider, userData })` + `<Chat client={client}>` at app root (never `disconnectUser()` on child unmount).
3. **Map UIKit screens:**
   - `<ChannelList />` -> Stream `<ChannelList filters={{ type: 'messaging', members: { $in: [userId] } }} sort={{ last_message_at: -1 }} />`
   - `<Channel />` -> Stream `<Channel><Window><ChannelHeader /><MessageList /><MessageComposer /></Window><Thread /></Channel>` (in v15+, use `MessageComposer` rather than deprecated `MessageInput`; confirm exact v15 imports in `$d/getting-started/quick-start.md`).
   - Unread counts -> `client.user.total_unread_count` and `channel.countUnread()` (updated via `notification.message_new` / `notification.mark_read`).
4. **Port custom message types, reactions & capabilities:**
   - Replace `message.customType` / `JSON.parse(message.data)` renderers with custom Stream `Attachment` or `Message` slot overrides using `useMessageContext()`.
   - Preserve reactions (`sendReaction` / `deleteReaction`), threads (`<Thread />`), typing indicators, and read receipts; gate actions via `own_capabilities`.
5. **Verify:** Confirm zero `@sendbird/*` references remain across `package.json` and `src/`, TypeScript compiles cleanly, and every migrated feature (channel list, custom messages, unread badges, reactions, threads) works end to end.
