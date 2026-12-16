# Stream Flutter - building a CUSTOM chat UI on `stream_chat_flutter_core` (livestream / bespoke surfaces)

Some chat UIs are **not** a messenger. Livestream chat (Twitch / YouTube / Kalshi), live-shopping ticker chat, an overlay on a video, a betting feed, a high-volume "drop" room - these look nothing like channel-list + bubbles + composer, and the pre-built `stream_chat_flutter` widgets fight you the whole way. For these you **drop the pre-built widgets and build your own Flutter widgets on the low-level `StreamChatClient` + the headless `stream_chat_flutter_core` controllers**.

This page is the procedure for that path - the mirror image of [`design-matching.md`](design-matching.md) (which is for *customizing the pre-built components*). Run it only when the decision in Step 0 lands on "custom". It targets `stream_chat_flutter` / `stream_chat_flutter_core` **v10**; confirm every symbol against the live core docs ([`docs-map.md`](docs-map.md) "Chat") and the project's pinned version (see "Grounding" at the end).

---

## Step 0: Decide components vs. custom - and LEAN HARD toward components

> The components-vs-custom decision is made in [`SKILL.md`](SKILL.md) Step 0 ("Chat only: pick the UI strategy first") - that is the canonical rubric, and you do **not** need to open this file to make it. This section recaps and expands it for when the decision has already landed on custom (or you arrived here directly).

This decision is the whole ballgame. Get it wrong toward custom and you throw away avatars, grouping, reactions, threads, attachments, typing, read state, slow-mode, the composer with its attachment pickers and voice notes - dozens of built, tested widgets - to rebuild a worse messenger by hand. Get it wrong toward components and you spend a day fighting the framework to force a shape it was never meant to take. **The first mistake is far more common and far more expensive, so the default is components.** Custom is the exception you justify, not the reflex.

**Default to the pre-built components ([`design-matching.md`](design-matching.md)).** Choose custom **only** when the design is genuinely not a messenger. Decide from concrete signals, not vibes:

| Signal in the screenshot / requirements | Points to |
|---|---|
| Message **bubbles** (incoming left / outgoing right), or could be styled into them | **Components** |
| A **channel list** -> tap -> conversation, or any 1:1 / small-group DM | **Components** |
| Per-message **avatar + name + timestamp + read receipts**, replies, reactions, attachments | **Components** |
| The ask is "make our chat look like **WhatsApp / iMessage / Telegram / Slack / Messenger / Discord DMs**" | **Components** (it's a tweak - the two axes: theming + a few component-builder slots) |
| Workplace / support / marketplace / social / dating chat | **Components** |
| A **flat, author-inline, bubble-less** feed (name in bold then text on one wrapping line), a la live chat | **Custom** |
| **No outgoing/incoming distinction** - every message rendered identically, regardless of sender | **Custom** |
| Chat is an **overlay / ticker / sidebar** on top of video or a non-chat surface, or shares the screen with bespoke app chrome (odds, product cards, reactions raining up) | **Custom** |
| **Very high volume + ephemeral** (hundreds of msgs/min, public viewers, nothing persisted) | **Custom** |
| Anonymous / guest **read-only viewers** vastly outnumber posters | **Custom** (and `livestream` channel type) |

**The litmus test:** *if you could get there with the two axes - theming (`StreamTheme` + `StreamChatThemeData`) + a few component-builder slots - it is a components job.* Only when matching the design through the components would mean **overriding the message row, the composer, the header, AND the list all at once into shapes they resist** - i.e. you're using the SDK only as a data source, not for any of its widgets - does custom win. When the count of widgets you'd have to fully replace approaches "all of them", that is the signal to drop to the core layer instead. When genuinely unsure, **build the components version first** - it's faster to confirm-or-reject than to discover mid-custom-build that a tweak would have done.

Note that "livestream" / "live-shopping" are **signals, not labels** - they route to custom because their *typical* shape matches the rows above (flat identical rows, overlay/ticker, high volume, read-only viewers), not because of the vertical's name. A livestream app that actually wants a normal bubble/channel-list chat panel stays on **components**.

If still ambiguous, ask one question (from [`SKILL.md`](SKILL.md)):
> Does this chat look like a standard messenger (channel list + bubbles), or a bespoke surface like livestream/overlay chat? It decides whether we customize the pre-built components or build custom UI on `stream_chat_flutter_core`.

State the decision and the signals that drove it before writing code. If the answer is **components**, stop here and go to [`design-matching.md`](design-matching.md) (read its procedure half in full - everything above the `# Reference` divider, which may span two Reads; its Reference half is per-region lookup). The rest of this page is the custom path.

---

## Step 1: Depend on the right packages (custom != `stream_chat_flutter`)

The custom path uses **`stream_chat_flutter_core`** (headless controllers and `*Core` builder widgets) on top of the low-level `stream_chat` client, which it re-exports (`StreamChatClient`, `User`, `Message`, `Channel`, `Filter`, ...). Add it with `flutter pub add stream_chat_flutter_core` and follow the "Getting started, core / custom UI" docs ([`docs-map.md`](docs-map.md)). Keep `stream_chat_flutter` out of this screen - reaching for `StreamChannelListView` / `StreamMessageListView` / `streamChatComponentBuilders` / `StreamChatThemeData` means you have drifted back onto the components path.

---

## Step 2: Pick the data source - `MessageListCore` over one `Channel`

`stream_chat_flutter_core` gives you **headless, builder-based** access to Stream data - the `*Core` widgets expose state + pagination through a `builder` callback with **no UI of their own**, so you render every pixel. For a single bespoke channel (a livestream feed, an overlay), the path is:

1. Own one `Channel` and provide it to the subtree with the **`StreamChannel`** inherited widget. `StreamChannel` calls `channel.watch()` on init when the channel is uninitialized - it subscribes to the channel's events and loads the first page for you (the WebSocket comes from `connectUser`) - and descendants read the channel via `StreamChannel.of(context).channel`.
2. Render the messages with **`MessageListCore`**, the headless message-list widget (docs: "Custom message list state (core)" in [`docs-map.md`](docs-map.md)). It reads the channel from the nearest `StreamChannel` and hands you the message list - plus loading / empty / error states and pagination - through builder callbacks:

```dart
MessageListCore(
  loadingBuilder: (context) => const Center(child: CircularProgressIndicator()),
  emptyBuilder:   (context) => const SizedBox.shrink(),
  errorBuilder:   (context, error) => Center(child: Text('$error')),
  messageListController: _messageListController, // MessageListController(), drives pagination
  messageListBuilder: (context, messages) => LiveFeed(messages: messages),
  paginationLimit: 25,
  maximumMessageLimit: 200, // caps messages kept in memory - see high-volume note below
)
```

`messageListBuilder` receives a `List<Message>` newest-first, ready for a bottom-anchored (`reverse: true`) list.

**High-volume feed (hundreds of msgs/min).** Keep it lean:
- Cap memory with `MessageListCore(maximumMessageLimit: N)` - older messages are trimmed as new ones arrive, so the feed stays light no matter how long it runs.
- Keep local persistence off (Step 3), so a hot feed does no per-message disk writes.
- Watch the `livestream` channel and render the SDK's native message order - render the list as delivered instead of re-sorting on every update.
- Pace the write path with slow mode (Step 5).

---

## Step 3: Connect the client - tune it for the vertical, and pick the viewer auth

Initialize the client **once** in an owned place (a service / provider / singleton), never in a widget `build()` ([`RULES.md`](RULES.md) "Client lifetime"), and provide it with `StreamChatCore` (wrap via `MaterialApp(builder: (context, child) => StreamChatCore(client: client, child: child!))` - its `child` is non-null). `StreamChatCore` turns off client-level state recovery, so listen for `EventType.connectionRecovered` and re-`watch()` the channel - see "`StreamChatCore` / reconnect recovery" in [`docs-map.md`](docs-map.md). Do **not** attach a persistence client: the default in-memory client is exactly right for an ephemeral, high-volume feed.

**Viewer auth - match it to whether the viewer posts** (see [`RULES.md`](RULES.md) "Permissions" and "Guest / anonymous users" in [`docs-map.md`](docs-map.md)). All three return a `Future<OwnUser>`:
- Read-only viewers (the majority on a livestream): `await client.connectAnonymousUser();` - no MAU cost, reads `livestream` channels.
- Pre-account viewers who post a little: `await client.connectGuestUser(User(id: 'guest-123'));` - only after you grant `create-message` (plus `create-reaction` etc.) to `guest` on the `livestream` type; by default guests can only read.
- A signed-in user who posts: `await client.connectUser(User(id: 'alice', name: 'Alice'), token);` with a backend/CLI token.

**Channel type:** use **`livestream`** (no membership gate: public read for guests and anonymous viewers, write for `user`):

```dart
final channel = client.channel('livestream', id: 'game5');
```

Set the per-message throttling knobs (slow mode, read/typing events) on the channel type **server-side** - Stream Dashboard -> Chat -> Channel Types, or the CLI / API - so they apply before the feed scales. Read the "Livestream chat" docs ([`docs-map.md`](docs-map.md)) before scaling.

---
---

## Reference Modules (Load Only What You Need)

| Module | Covers | Size |
|---|---|---:|
| [`references/custom-ui-step-4-render-the-feed-observe-s.md`](references/custom-ui-step-4-render-the-feed-observe-s.md) | Step 4: Render the feed - observe state, render newest-at-bottom; Step 5: Compose + send; Step 6: Reuse Stream's UI primitives only when they earn their keep, not by reflex | 14.3 KB |
