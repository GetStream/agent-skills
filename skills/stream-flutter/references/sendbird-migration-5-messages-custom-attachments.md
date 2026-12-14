# sendbird-migration - 5. Messages & custom attachments

Part of [`sendbird-migration.md`](../sendbird-migration.md).

## 5. Messages & custom attachments

| Sendbird | Stream |
|---|---|
| `channel.sendUserMessage(UserMessageCreateParams(message: 'text'))` | `channel.sendMessage(Message(text: 'text'))` |
| `channel.sendFileMessage(FileMessageCreateParams(...))` | `channel.sendMessage(Message(attachments: [Attachment(type: ..., file: AttachmentFile(...))]))` - auto-uploads. Pick `type` by mime (`image`/`video`/`audio`/`file`) from `AttachmentFile.mediaType` so each renders with its proper UI. Low-level `client.sendImage/sendFile(...)` exist for an explicit upload step. |
| `params.customType` (String) + `params.data` (**JSON string**) | `Message(extraData: {...})` (structured `Map`) **or** a typed custom `Attachment` |
| read `message.customType` / `message.data` | read `message.extraData[...]` / `message.attachments` |
| `channel.addReaction(message, key)` / `channel.deleteReaction(message, key)` | `channel.sendReaction(message, Reaction(type: key))` / `channel.deleteReaction(message, Reaction(type: key))` |
| read `message.reactions` (each `Reaction` carries `.userIds`) | counts per type: `message.reactionGroups` (`Map<String, ReactionGroup>`); the current user's own: `message.ownReactions`; the most recent reactors (with `user`): `message.latestReactions`. There is no full per-type `userIds` list on the message - a "who reacted" sheet pages it via `client.queryReactions(message.id, filter: ...)` / `StreamReactionListController`. |
| `AdminMessage` (announcements / system notices) | detect via `message.type == MessageType.system`; render via `StreamMessageListView`'s `builders.systemMessage`. Like Sendbird admin messages, these originate server-side - seed them via the CLI (section 7), not the client. |

**Custom cards / structured payloads** - one canonical path: define a custom `Attachment(type:
'my_type', extraData: {...})`, send it in `Message.attachments`, and render it by subclassing
`StreamAttachmentWidgetBuilder` (override `canHandle` + `build`). Pass just `[yours]` (the SDK prepends custom
builders to its defaults) - globally via `StreamChat(configData: StreamChatConfigurationData(attachmentBuilders:
[yours]))`, or per message through `StreamMessageListView.messageBuilder` ->
`StreamMessageItem.fromProps(props: defaultProps.copyWith(attachmentBuilders: [yours]))` - copy the
builder's `defaultProps` so the row keeps its default rendering. `fromProps` is safe here - `messageBuilder` is a per-widget param, not the `messageItem` slot; the recursion rule ([`RULES.md`](../RULES.md)) applies only to slot overrides. (Unknown attachment root keys are promoted into
`extraData`; read them back as `attachment.extraData['key']`.)

### The message-list source (per-channel messages)

Sendbird's **`MessageCollection`** (channel-scoped, event-driven: `initialize()` +
`onMessagesAdded/Updated/Deleted`) has **no symmetric Stream controller** - unlike channels and users,
messages have **no `PagedValue` list controller**. Map it to a **watched `Channel`'s state streams**
(drive the existing widget) or wrap the list in `MessageListCore`:

| Sendbird `MessageCollection` | Stream (on a watched `Channel`) |
|---|---|
| `messageList` + `onMessagesAdded/Updated/Deleted` | subscribe to `channel.state.messagesStream` - or `MessageListCore(messageListBuilder:)` |
| receipt/unread updates | `channel.state.readStream` |
| "am I at the newest?" | `channel.state.isUpToDateStream` / `isUpToDate` |
| `markAsRead()` | `channel.markRead()` |

Stream subscriptions **must be cancelled in `dispose`** (Sendbird's collection handler didn't require it).

### Threads (parent message + replies)

Sendbird threads (a reply carries `parentMessageId`; the parent's `threadInfo` holds the count) map onto
Stream's `parentId` model:

| Sendbird | Stream |
|---|---|
| `params.parentMessageId = id` on the reply | `channel.sendMessage(Message(text: ..., parentId: parentId))` - add `showInChannel: true` to also post it to the main channel |
| `parent.getThreadedMessagesByTimestamp(...)` -> `ThreadedMessages.threadMessages` | `channel.getReplies(parentId)` -> `QueryRepliesResponse.messages` (paginate with `PaginationParams`); replies also stream into `channel.state.threads[parentId]` |
| `MessageListParams..replyType = ReplyType.none` (hide replies from the main list) | Stream already keeps thread replies out of the main list - only `showInChannel: true` replies appear there. Filter `m.parentId == null` only if the source also hid those. |
| `parent.threadInfo.replyCount` | `message.replyCount` (on the parent) |
| `parent.threadInfo.lastRepliedAt` | **no field on the parent** - read the last reply's `createdAt` from `channel.state.threads[parentId]`, populated once that thread has been fetched (`getReplies`) |

The reply count sits on the parent, but the **last-reply time does not** - a "N replies | last reply <time>"
affordance renders the count immediately and fills in the time once `channel.state.threads[parentId]` is populated.

### Mentions

Sendbird's `params.mentionedUserIds` + `message.mentionedUsers` map to Stream's `User`-typed mentions:

| Sendbird | Stream |
|---|---|
| `params.mentionType = MentionType.users` + `params.mentionedUserIds = [...]` | `channel.sendMessage(Message(text: ..., mentionedUsers: [User(id: ...), ...]))` - pass resolved `User`s, not bare ids |
| `message.mentionedUsers` (render / detect) | `message.mentionedUsers` (`List<User>`) - highlight the `@name` tokens; a mention of the current user can tint the row |
| autocomplete source | `channel.state.members` (each `Member.user`) - filter by name for the `@` picker |

The pre-built `StreamMessageComposer` handles mention autocomplete + highlighting on its own; a hand-built
composer reads `channel.state.members` and sets `Message.mentionedUsers` itself.

### Message pagination & jump-to-message

Page a watched channel in either direction, and gate whatever triggers the load - a scroll-to-edge
callback, a manual control, whatever the source used - on whether that end still has messages:

| Sendbird | Stream |
|---|---|
| `loadPrevious()` / `loadNext()`, `MessageListParams(previous/nextResultSize)` | `StreamChannel.of(context).queryMessages(direction: QueryDirection.top)` (older) / `QueryDirection.bottom` (newer). Default page 30; `MessageListCore` paginates at 20. |
| reverse + `startingPoint` (open mid-history) | `StreamChannel.of(context).loadChannelAtMessage(id)` - jump to a message (search result / push deep-link) |
| `hasNext` (newer exist) | **`hasNewer = !channel.state.isUpToDate`.** After `watch()` you're at the tail (`isUpToDate == true`); it flips false only after a jump into the past (`loadChannelAtMessage`), and back to true once you page forward to the tail. |
| `hasPrevious` (older exist) | **`hasOlder`: no public flag - derive it from the page size.** Call `StreamChannel.of(context).queryBeforeMessage(oldestId, limit: n)` (returns `ChannelState`); `hasOlder = (res.messages?.length ?? 0) == n`. |

Derive both from the page size / `isUpToDate` - not from "are there any messages" - so a load-older /
load-newer affordance turns off once that end is exhausted instead of triggering forever.

### Read receipts / unread counts - the model is inverted

Sendbird gives per-message `channel.getUnreadMembers(message)`. Stream exposes **channel-level read
cursors**: `channel.state.read` -> `List<Read>` of `{user, lastRead}`. You don't have to hand-roll the
per-message math: the `readsOf(message:)` extension on the read list returns who has read a given
message (reads whose `lastRead >= message.createdAt`, sender excluded) - "unread by member" is the
remaining members.

The **app-total badge** (Sendbird's `SendbirdChat.getTotalUnreadMessageCount()`) is
`client.state.totalUnreadCount` (live: `client.state.totalUnreadCountStream`) - it lives on
`ClientState`, not on the client itself.

### Timestamps are UTC

Server-synced Stream `DateTime`s (`message.createdAt`, `channel.createdAt`) are **UTC** -
`.toString()` renders `...ffffffZ`. (A just-sent message carries a local timestamp until the server
echo replaces it.) If a preserved widget stringifies a timestamp (Sendbird's were epoch-ms ->
local), call `.toLocal()` so the rendered text matches the source.

---
