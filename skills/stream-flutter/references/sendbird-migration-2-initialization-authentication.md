# sendbird-migration - 2. Initialization & authentication

Part of [`sendbird-migration.md`](../sendbird-migration.md).

## 2. Initialization & authentication

The biggest conceptual shift: **App ID + optional session token -> API key + always a per-user JWT.**

| Sendbird | Stream |
|---|---|
| `SendbirdChat.init(appId: 'APP_ID')` / `SendbirdUIKit.init(appId:)` | `StreamChatClient('api-key')` |
| `SendbirdChat.connect(userId, accessToken: token)` (token optional in test mode) | `client.connectUser(User(id: userId), token)` - **token always required** (`connectUserWithProvider` for prod refresh) |
| `SendbirdUIKit.provider(...)` wraps the tree | `MaterialApp(builder: (context, child) => StreamChat(client: client, child: child))` - mounted under `MaterialApp` via `builder:`, so every route is covered (or `StreamChatCore` for headless) |
| App ID is the only credential | API **key** (client-safe) + per-user **token**; the **secret** stays server-side |

Init the client **once before `runApp`** and mount `StreamChat(client:, child:)` so the provider
**wraps the tree from the first frame**. `connectUser` is a separate step that can come later (e.g. on a
login screen) - create the client and mount the provider unconditionally rather than gating either on
being connected. Stream's pre-built widgets read the client from context via `StreamChat.of(context)`,
which **throws** when no `StreamChat` ancestor is mounted, so a channel-list or chat screen shown before
the provider is in the tree red-screens. `disconnectUser()` before switching users (cross-ref
[`RULES.md`](../RULES.md) -> "Client lifetime"). No wrapper layer (-> "No wrapper or bridge abstractions").
Use a CLI-minted token via `getstream token <id>` for local (see [`setup.md`](../setup.md) section 2)
- it's a real secret-signed JWT, not a dev token.

> **Heads-up:** client-side **dev tokens** (`client.devToken(userId)`) work only when dev tokens are
> **enabled on the app in the dashboard** (Auth settings) - otherwise `connectUser` returns a 401.
> The CLI-minted token above needs no dashboard toggle.

---

## 3. UI components

| Sendbird (`sendbird_uikit`) | Stream (`stream_chat_flutter`) |
|---|---|
| `SBUGroupChannelListScreen` | `StreamChannelListView(controller:, onChannelTap:)` |
| `SBUGroupChannelScreen` | compose it yourself: `StreamChannel` -> `Scaffold(appBar: StreamChannelHeader(), body: Column([StreamMessageListView(), StreamMessageComposer()]))` |
| `SBUGroupChannelCreateScreen` / `...SettingsScreen` / `...MembersScreen` | build with Stream controllers + widgets as needed |
| composer - the input region inside `SBUGroupChannelScreen` (an internal component, not a public widget, so nothing to swap 1:1) | `StreamMessageComposer` - that the Sendbird composer is not a public component is **no waiver**: replicate its original **appearance and functionality** anyway. Do it with the Stream pieces first - `StreamMessageComposer` + its props / theme / sub-slot overrides ([`design-matching.md`](../design-matching.md) -> Composer) - and hand-build a composer on `StreamMessageComposerController` **only as a fallback** when those can't reach the original. Matched to the baseline via section 0.5's composer row set, never shipped at the Stream default. |

**Match the channel-list row, not just the list.** The default channel-list row differs from
Sendbird's group-channel row in ways that read as "unmigrated": it **drops the member-count** the
source shows next to a group name, and its subtitle **prefixes the sender** ("Alex: ...") where Sendbird
shows the bare last message. Match both via `StreamChannelListView(itemBuilder:)` -> construct a
`StreamChannelListTile`, supplying **every part**: `avatar:` (required - `StreamChannelAvatar(channel: channel)`),
`title:` (append `channel.memberCount`), `subtitle:` (bare last-message text), **plus `timestamp:` and
`unreadCount:`**, plus `onTap: () => onChannelTap(channel)` / `onLongPress:` (the tile is inert without them) - the tile renders those two right-aligned at the row edge, exactly Sendbird's trailing
cluster (timestamp + delivery check on your own last message); omit them and the trailing silently
disappears. (The `defaultWidget` handed to `itemBuilder` is a `StreamChannelListItem`; its `copyWith`
covers only `channel`/`onTap`/`onLongPress`/`selected`, so it can't reach title/subtitle. A fully
hand-rolled row needs a `Spacer()` to push the trailing cluster to the edge.) Also crop the **unread
badge**: Stream tints it `colorScheme.accentPrimary` (via
`StreamTheme.badgeNotificationTheme`) - set the source's accent on `StreamTheme.colorScheme` so the
badge follows ([`design-matching.md`](../design-matching.md) -> Channel list). These are the rare fidelity gaps that DO surface on the
list - the habit-0 note that "gaps live inside the chat" is the common case, not a guarantee, so
still crop the list row.

**Biggest structural difference: Stream Flutter has no built-in navigation.** Sendbird UIKit pushes
its own screens; Stream widgets don't. Add a routing layer wired to the app's existing router
(Navigator / GoRouter / auto_route) - e.g. `onChannelTap` pushes a route that wraps the chat screen
in `StreamChannel(channel: channel, child: ...)`. The `StreamChat` -> `StreamChannel` ->
`StreamMessageListView` provider nesting is mandatory here (a hard runtime constraint - section 8).

**Composing the chat screen means you own its action wiring - the defaults do NOT auto-wire.** A bare
`StreamMessageListView` + `StreamMessageComposer` in the same `Column` are **not connected**: Reply /
Edit / quote / thread silently do nothing until you share one `StreamMessageComposerController`
(passed as `messageComposerController:`) and wire the list view's `onReplyTap:`
(-> `controller.quotedMessage = message`), `onEditMessageTap:` (-> `controller.editMessage(message)`),
and `threadBuilder:` - the canonical recipe is the "Message list" and "Inline replies" rows in
[`docs-map.md`](../docs-map.md); follow them, don't re-derive it. Assuming a Stream widget "just handles it" is the #1 silent
behavioral drop in a composed screen - these are exactly the interactions section 0.5 habit 3 drives on the
device: if you didn't drive it, it doesn't work. UIKit also shipped channel-row actions inside its
screens - wire `onChannelLongPress` for a channel action sheet where the source had one. Keep the
default row/tile and override only what differs so each keeps its built-in behavior.

**Stream ships composable widgets, not assembled screens.** Several Sendbird UIKit screens have **no
pre-built Stream equivalent** - create-channel, settings, channel-info, and invite are rebuilt from Stream
controllers + widgets (`StreamChannelListController` / `StreamUserListController` / `StreamMemberListView`),
and **moderation** (operators / muted / banned) has no Stream UI at all - and the client-side API covers
only part of it, so build or scope out the screen per this capability inventory (verified against v10 - confirm against
the pinned source), not by assuming a call exists:
- **Ban / unban / shadow-ban HAVE client-side calls:** `channel.banMember(userId, opts)` /
  `channel.unbanMember(userId)` / `channel.shadowBan(userId, opts)`; list via
  `channel.queryBannedUsers()` -> `.bans` (a `List<BannedUser>`).
- **Profile / channel image upload HAS a client-side call:** `client.uploadImage(AttachmentFile(...))` ->
  `.file` (`String?`), then `channel.updateImage(url)` / `client.partialUpdateUser(client.state.currentUser!.id,
  set: {'image': url})`.
- **Operator promotion has NO client-side call** - nothing maps to Sendbird's `addOperators`;
  `Member.channelRole` / `Member.isModerator` are read-only, server-assigned. Surface it as a gap
  (server-side role assignment), don't fake it with another call.
- **Channel-scoped member mute (Sendbird's operator mute - the member is silenced for everyone) has NO
  Stream equivalent.** Don't substitute the near-matches: `client.muteUser(id)` mutes that user *for the
  current viewer only*, and `channel.mute()` mutes the *channel's notifications for the current user* -
  both are viewer-side preferences, not moderation. A ban is the nearest enforcement primitive but is a
  heavier action (removes access); where the source's mute semantics don't line up 1:1, **state the
  difference explicitly** rather than silently substituting a near-match. **Rebuilding a screen does not license dropping
its contents:** inventory every control and interaction the source screen has and reproduce each,
matching the reference's look as well as its controls - each part of section 0.5's verification pass - a
rebuild silently loses whatever you don't re-add (e.g. a settings toggle, a multi-select member picker, a
channel-row long-press action sheet - illustrative, not a closed list). Anything you genuinely cannot
reproduce must be **surfaced explicitly**, never silently omitted (section 0.5).

---

## 4. Channels

| Sendbird | Stream |
|---|---|
| **GroupChannel** (members) | `messaging` channel type |
| **OpenChannel** (public) | `livestream` channel type |
| `channelUrl` (opaque string) | `type + id` -> `client.channel('messaging', id: '...')` then `.watch()` |
| `GroupChannel.createChannel(GroupChannelCreateParams(userIds:, name:, isDistinct: true, ...))` | `client.channel('messaging', extraData: {'members': [...], 'name': ...})` (no id = distinct by members) then `.watch()` |
| `GroupChannelCreateParams(..., isDistinct: false)` (Sendbird's default) | `client.channel('messaging', id: <new uuid>, extraData: {'members': [...], 'name': ...})` then `.watch()` |
| `GroupChannelListQuery` | `StreamChannelListController(client:, filter:, channelStateSort: [SortOption.desc('last_message_at')])` with `Filter` (`Filter.in_('members', [userId])`, `Filter.equal('type', 'messaging')`). Sort goes in `channelStateSort:` (a `List<SortOption<ChannelState>>`); build entries with `SortOption.desc('field')` / `SortOption.asc('field')`. |

Trap: a `Channel` from `client.channel(...)` is uninitialized until `.watch()` is awaited.

**Detecting a 1:1 DM.** Stream ships predicates on `Channel`: `isOneToOne` (`isDistinct && memberCount == 2`),
`isDistinct` (id starts with `!members` - Stream's auto-generated distinct-channel id), and `isGroup`. Prefer
`channel.isOneToOne` for DMs created the Stream-native way (no explicit id -> distinct). **Migration gotcha:**
if you preserved the Sendbird `channelUrl` as an explicit channel `id`, the channel is **not** distinct, so
`isOneToOne`/`isDistinct` return `false` - fall back to `(channel.memberCount ?? 0) <= 2` (`memberCount`
is `int?`, so the bare comparison doesn't compile). (Don't key off an empty
`name`; Stream DM channels usually have one.)

**Detecting a DM is only half of it - render it like one.** Stream's channel **avatar**
(`StreamChannelAvatar`, used by the default `StreamChannelListTile` avatar and the chat header's trailing)
builds a **member cluster** from `channel.state.members`, so a migrated 1:1 - 2 members, explicit id,
not distinct - draws a **two-avatar cluster (including the current user)** where the source showed the
single other person. For `memberCount <= 2`, override the avatar to the **other member's** single one:
`StreamUserAvatar(user: m.user!)` for the `channel.state!.members` entry whose `user?.id != currentUser.id`
- pass it as `StreamChannelListView(itemBuilder:)` -> `StreamChannelListTile(avatar:)` and as
`StreamChannelHeader(trailing:)`. Do the same for the DM **title** (the other member's name, not the channel name, which
is usually blank for a DM).

**Open channels -> `livestream`.** Sendbird's Flutter UIKit is group-channel-only, so this applies when
the source used the core SDK's `OpenChannel` directly - the UI is the developer's own, so it's a
preserve-path swap (`livestream` is a plain channel type, no dedicated class):
- **List** via `Filter.equal('type', 'livestream')` - public, so query **without** a `members` filter
  (a membership-scoped query returns nothing for a channel the user hasn't joined).
- **Enter / leave** -> `channel.watch()` to start receiving, `channel.stopWatching()` on leave; watching
  *is* the participation (there's no separate join step).
- **Participant count** -> `channel.state.watcherCount` (nullable `int?`; live via `channel.state.watcherCountStream`).

**Sendbird Notifications / `FeedChannel`** (`getAppInfo()?.notificationInfo`) is a separate product
concept; the nearest Stream options are its separate Feeds product or a custom channel type. Surface
it and stub it with a note so the gap is visible.

### Membership & member selection (create / invite / member screens)

Channel-membership ops, plus the user query that a hand-built member picker needs (a pre-built picker
wouldn't surface this - a custom create/invite screen does):

| Sendbird | Stream |
|---|---|
| add / remove members | `channel.addMembers([...])` / `channel.removeMembers([...])` |
| update channel name / data | `channel.updateName(...)` / `channel.updatePartial(set: {...})` |
| `ApplicationUserListQuery` (`.next()` / `hasNext`) - populating a member picker | `client.queryUsers(filter:, sort:, pagination: PaginationParams(offset:, limit:))` - or `StreamUserListController` (below) |
| exclude members / search | `Filter.notIn('id', [...])`; `Filter.autoComplete('name', text)` - search on `name`, the field Stream autocompletes |

Prefer the **paged controllers** for list UIs - the same `PagedValue` pattern as the channel list:
`StreamChannelListController` (channels) and `StreamUserListController` (users) both follow it with
`doInitialLoad()` / `loadMore(nextPageKey)`; `nextPageKey` lives on the **success value** - guard on
`controller.value.isSuccess` first, then read `asSuccess.nextPageKey` (or the `hasNextPage` getter),
non-null / true => more pages. (`asSuccess` **throws** off a non-success value rather than returning
null - so `asSuccess?.` is both an unnecessary null-aware and unsafe; check `isSuccess` instead.) For a
manual "load more" button, show it when more pages remain. **Gotcha - the two controllers differ on runtime filter changes.** `StreamUserListController` exposes
`filter` / `sort` **setters** (assign, then call `doInitialLoad()`). `StreamChannelListController.filter`
is **final** (no setter) - to change a channel-list filter at runtime, construct a **new** controller;
`refresh()` only reloads with the filter it already has.

---
