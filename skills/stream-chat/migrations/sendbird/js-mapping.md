# Sendbird -> Stream Chat JS/TS Concept & API Map

Shared mapping for **React** and **React Native** migrations. Confirm every Stream symbol against the pinned major's CLI docs (`getstream docs chat-sdk/react/v<major>` or `chat-sdk/react-native/v<major>`).

## 1. Core Concept Mapping

| Sendbird (`@sendbird/chat`, `@sendbird/uikit-*`) | Stream Chat (`stream-chat`, `stream-chat-react` / `-react-native` / `-expo`) | Key Behavioral Difference |
|---|---|---|
| `SendbirdChat.init({ appId, modules: [new GroupChannelModule()] })` | `useCreateChatClient({ apiKey, tokenOrProvider, userData })` | Stream creates & connects once at app root; no separate module list |
| `sb.connect(userId, accessToken)` / `sb.disconnect()` | `client.connectUser(user, tokenOrProvider)` / `client.disconnectUser()` | Never call `disconnectUser()` on child screen unmount |
| `GroupChannel` / `OpenChannel` | `channel = client.channel('messaging', id)` / `client.channel('livestream', id)` | Distinct 1:1 channels omit `id` and pass `{ members: [a, b] }` |
| `channel.url` (`channel_url`) | `channel.id` + `channel.cid` (`type:id`) | Stream `id` max is 64 chars (`[a-zA-Z0-9_-]`); hash/map long Sendbird URLs |
| `createMyGroupChannelListQuery()` | `client.queryChannels(filter, sort, options)` or `<ChannelList filters sort />` | Stream watches matching channels automatically via WebSocket |
| `channel.sendUserMessage({ message, customType, data })` | `channel.sendMessage({ text, ...customFields })` | Stream supports structured custom fields directly (no JSON stringifying into `data`) |
| `channel.sendFileMessage({ file })` | `channel.sendImage(file)` / `channel.sendFile(file)` + `attachments: [...]` | Upload returns CDN URL passed in `attachments` |
| `message.customType` + `message.data` | Custom top-level fields or custom `attachments: [{ type: '...' }]` | Prefer custom attachment `type` + custom UI renderer |
| `channel.addReaction(msg, key)` / `deleteReaction` | `channel.sendReaction(msg.id, { type: key })` / `deleteReaction(msg.id, key)` | Stream reaction types are slug strings; per-user rows (not aggregated) |
| `channel.markAsRead()` / `channel.unreadMessageCount` | `channel.markRead()` / `channel.countUnread()` / `client.user.total_unread_count` | Auto-updated via `notification.mark_read` / `message.new` events |
| `parentMessageId` (thread reply) | `channel.sendMessage({ text, parent_id })` + `channel.getReplies(parentId)` | Shipped `<Thread />` component handles thread UI out of the box |
| `GroupChannelHandler` (`onMessageReceived`, `onTypingStatusUpdated`, etc.) | `client.on('message.new', ...)` / `channel.on('typing.start', ...)` | Always unsubscribe via returned `{ unsubscribe }` handle |
| `channel.banUser` / `muteUser` / `freeze` | `channel.banUser` / `channel.muteUser` / `channel.updatePartial({ set: { frozen: true } })` | Gate UI via `own_capabilities` (not hardcoded operator checks) |

## 2. Common Migration Traps

- **Remove ALL `@sendbird/*` packages and imports** (`@sendbird/chat`, `@sendbird/uikit-react`, `@sendbird/uikit-react-native`) from `package.json` and every source file.
- **No Sendbird App ID / Access Token fallback:** Mint Stream user JWTs on the server (`STREAM_API_SECRET` never in clients).
- **Custom message data:** Replace `JSON.parse(message.data)` + `message.customType` switches with typed Stream custom properties or custom `attachments`.
- **Feature gaps:** Document any Sendbird-specific feature with no 1:1 client equivalent (e.g., scheduled messages on older tiers, supergroup operator-only nuances) and check `$d` for Stream's equivalent API.
- **Data migration:** For exporting Sendbird users/channels/messages and importing via `getstream import chat`, read [`data-migration.md`](data-migration.md).
