# Migrating Sendbird -> Stream Chat (React Web)

Read [`js-mapping.md`](js-mapping.md) first (and [`data-migration.md`](data-migration.md) if migrating live Sendbird data). Take every Stream name from the `chat-sdk/react/v<major>` docs, several symbols per search.

## Migration Steps (React Web)

1. **Swap dependencies:** Remove `@sendbird/chat`, `@sendbird/uikit-react`, and the Sendbird CSS imports. Install `stream-chat-react` (latest or the pinned major) and its matching `stream-chat` peer. Import the pinned major's CSS (`getting-started/installation.md`).
2. **Replace provider and auth:** Replace the Sendbird provider with the Stream client hook and chat provider at the app root (`getting-started/quick-start.md`); never disconnect when a child unmounts.
3. **Map UIKit screens:**
   - Channel list -> the Stream channel list, filtered to `messaging` channels the user is a member of and sorted by last message (`ui/components/channel-list-ui.md`).
   - Channel -> the Stream channel with its header, message list, composer and thread (`ui/components/channel-ui.md`). In v15+ the composer replaced the deprecated message input: take the exact imports from the quick start.
   - Unread counts -> the total on the connected user and the count on each channel, kept current by events (`state/channels-and-threads/read-state-and-unread-counts.md`).
4. **Port custom message types, reactions and capabilities:**
   - Replace renderers that parse the Sendbird data string with a custom attachment or a message override that keeps the message context (`ui-cookbooks/message-list/custom-message.md`).
   - Preserve reactions, threads, typing indicators, and read receipts; gate actions on the channel's own capabilities.
5. **Verify:** Confirm zero `@sendbird/*` references remain across `package.json` and `src/`, TypeScript compiles cleanly, and every migrated feature (channel list, custom messages, unread badges, reactions, threads) works end to end.
