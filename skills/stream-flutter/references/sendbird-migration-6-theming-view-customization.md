# sendbird-migration - 6. Theming & view customization

Part of [`sendbird-migration.md`](../sendbird-migration.md).

## 6. Theming & view customization

| Sendbird | Stream |
|---|---|
| `SBUColors` (+ `SBUColors.setColors(...)`) | component themes on `StreamChatThemeData` (via `StreamChat(themeData:)`) + `StreamTheme` (a `ThemeExtension`) |
| `SBUThemeProvider` (`SBUTheme.light`/`.dark` toggle) | `StreamTheme(brightness: Brightness.light, colorScheme: ...)` / `StreamTheme(brightness: Brightness.dark, colorScheme: ...)` on `MaterialApp.theme` / `darkTheme` `extensions:`; a per-brightness `StreamChatThemeData` only for component-level overrides |
| `SendbirdUIKit.setFontFamily(...)` | text styles in the theme |
| `SBUStringProvider().setStrings(...)` (custom UI strings) | A kept Stream pre-built widget shows **default English** until overridden - its empty / loading / error states are the classic silent misses (e.g. an empty chat reverts to "Send a message to start the conversation" instead of the source's `noMessages`). Catch them all centrally: subclass `StreamChatLocalizationsEn` (from `stream_chat_localizations`), `@override` the specific getters (`sendMessageToStartConversationText` for the empty chat, `writeAMessageLabel` for the composer placeholder, ...), and register it as a `LocalizationsDelegate` in `MaterialApp.localizationsDelegates` (ahead of `GlobalStreamChatLocalizations.delegates`). Per-widget builders only cover the surfaces you remember to set: `StreamMessageListView(builders: StreamMessageListViewBuilders(empty: ...))` (the message list groups its placeholder slots under `builders:`), `StreamChannelListView(emptyBuilder:)` (top-level there), `StreamMessageComposer(placeholderBuilder:)`. |

This table only maps the concepts. The *how* for the regions migrations keep shipping at Stream
defaults - the composer, the message-row metadata, the bubble fill/text, and avatars - is inlined
below; the fully general procedure and every other region's mechanics (reaction relocation, custom
cards -> section 5, media overlays, the full theme-token tables) live in
[`design-matching.md`](../design-matching.md). Name concrete Sendbird values from `SBUColors` /
`SBUThemeProvider` per section 0.5 habit 1 (which carries the source path), confirming against the running app when runnable.

### Composer parity - inventory the source composer button-by-button

The composer is where Stream's defaults differ most from Sendbird's, and the gaps are obvious to anyone
comparing screens. **Don't accept Stream's default composer** - make it match the source exactly, per
integration:

- **Leading button.** Sendbird's is a **"+"** tinted with the accent (the attachment/menu trigger).
  Stream's default leading is also a `+`, but its **shape and fill differ** (an outlined chip vs the
  source's plain or filled glyph) - don't assume they match because both are a plus; crop and compare,
  and override the `messageComposerLeading` slot when they don't.
- **Remove what the source doesn't have.** Sendbird (default config) shows **no GIF/giphy** and **no
  slash-command** affordance, and the **mic is per-integration** - show Stream's voice recording only
  where the source enables it (`enableVoiceRecording: false` where it doesn't). An **added** control is
  a fail exactly like a dropped one.
- **Send button behavior at rest.** Check what each side shows with an **empty** field (send hidden,
  greyed, or swapped for a mic) and with **text typed** - the rest<->typing swap must match the source.
- **Placeholder text.** Sendbird's default is **"Enter message"**; Stream's is **"Send a message"**
  (`writeAMessageLabel`) - override via the localization subclass (table above) or
  `StreamMessageComposer(placeholderBuilder:)`.
- **Tint + field container.** Tint the `+`/send with the integration accent, and match the input
  field's **fill, border, corner radius, and height** to the source - measured, not eyeballed.

Inventory the source composer **left->right and right->left, in both states** (at rest and with text),
and reproduce exactly that set - no more, no less.

**The mechanisms (v10 - confirm each name against the pinned source, [`design-matching.md`](../design-matching.md) Step 3).**
The composer is slot-composed - `[messageComposerLeading] [messageComposerInput -> (messageComposerInputHeader |
messageComposerInputLeading | messageComposerInputCenter | messageComposerInputTrailing)] [messageComposerTrailing]` - and every slot is overridden
via `StreamChat(componentBuilders: StreamComponentBuilders(extensions: streamChatComponentBuilders(<slot>: (context, props) => ...)))`:

- **Bar + pill chrome (top hairline | pill fill | border | radius) - where the source's bar differs
  from Stream's, matching it needs a scoped-token override, not just a wrapper.** The composer paints
  its **own** bar (a `DecoratedBox` filled with `backgroundElevation1`) with a top hairline (`Border(top:)` in
  `colorScheme.borderDefault`); the pill reads the SAME tokens (`backgroundElevation1` fill,
  `borderDefault` border, `radius.xxxl` corner ~24). So wrapping the composer in a `Container(color:)`
  does nothing, and **leaving Stream's chrome where the source's bar looks different - its top separator
  and bordered pale pill against, say, a borderless solid field - is a FAIL, not a cosmetic detail.**
  Read the source bar's fill/border/hairline/corner off the baseline crop and drive the tokens to
  match; the mechanism is a scoped `Theme` around the terminal default (most Sendbird composers land on
  a borderless solid pill with no hairline - this skeleton reaches that; adjust the values to your
  source):

  ```dart
  messageComposerInput: (context, props) {
    final theme = Theme.of(context);
    final streamTheme = StreamTheme.of(context);
    return Theme(
      data: theme.copyWith(
        extensions: [
          // Keep the app's other extensions; the StreamTheme below replaces the inherited one.
          ...theme.extensions.values,
          streamTheme.copyWith(
            colorScheme: streamTheme.colorScheme.copyWith(
              backgroundElevation1: <source field fill>, // pill fill
              borderDefault: <source border, or transparent>, // transparent removes the pill border (the BAR hairline is outside this scope - see below)
            ),
          ),
        ],
      ),
      // The Default* widget (see the recursion rule in RULES.md).
      child: DefaultStreamMessageComposerInput(props: props),
    );
  },
  ```
  Corner differs? add `radius: streamTheme.radius.copyWith(xxxl: Radius.circular(<measured>))`. The bar paints its own chrome -
  its fill AND its top hairline (`Border(top:)` at bar level) - *outside* this input-slot scope: to
  retint the bar or kill the hairline, scope a second `Theme` with the same tokens around the **whole
  composer**.
- **Leading `+`.** Stock is an **outlined `+` chip**; Sendbird's is a plain rounded-square glyph
  tinted with the accent. Override `messageComposerLeading`: render the measured glyph and wire
  `props.onAttachmentButtonPressed`.
- **Send presence.** Disable the mic the source doesn't have (`enableVoiceRecording: false`) - but the
  stock trailing then renders a **persistent send, disabled while empty**, where Sendbird **hides send on an empty
  field**. Override `messageComposerInputTrailing`: listen to `props.controller`, return
  `SizedBox.shrink()` while the text is empty, else the accent-tinted send calling
  `props.onSendPressed`. The default slot is a **state machine** (slow-mode countdown | voice UI |
  confirm-edit | confirm-command | send) - reproduce the states the app uses, at minimum
  **edit -> confirm-edit**.
- **Vertical centering is a measured gate.** The bar row AND the in-pill row are both
  `Row(crossAxisAlignment: end)`, so a custom side-slot glyph **bottom-anchors and rides low**. Wrap
  each in `SizedBox(height: <measured single-line field height>, child: Center(glyph))` - every side
  slot in one pass (fixing send but not the `+` is the recurring miss). Gate: |glyph center-Y - pill
  center-Y| <= 2 px on a native-scale crop.

These recipes cover the stock Sendbird composer; for anything beyond them - each slot's full Props,
stock defaults per sub-slot, attachment-picker presentation, custom-field caveats - Grep
[`design-matching.md`](../design-matching.md) -> Composer.

### Message-row metadata - match the source's row layout, wherever it puts name/time/receipts

**The target is the source's arrangement, not any fixed layout.** Read off the baseline where the author
name, timestamp, and receipts actually sit relative to the bubble, and reproduce *that*. Stream's default
bundles author + time + ticks into one footer **below** the bubble, rendered only on the last message of
a run - so **leaving that default when the source arranges the row differently is a FAIL, the same as
shipping the default composer.** This is a standard, expected step; don't defer it as "risky
restructuring." It's a set of narrow slot overrides that each keep the default composite running (v10 -
confirm the names against the pinned source):

- **Name in a different place** (e.g. above the bubble) -> the extension slot **`messageHeader`** (its
  default carries pin/reminder annotations, never the name) - render the author row for the source's
  cases (per its grouping).
- **Time/receipts beside the bubble** -> the core **`messageContent`** slot (on `StreamComponentBuilders`
  **directly**, not under `extensions:`); it hands you `props.header`, `props.child` (bubble + reactions + replies row) and
  `props.footer`, so return `Column[header, Row[child, timeReceiptColumn], footer]`. It will **not** appear in `streamChatComponentBuilders(...)` - to
  confirm it (or any leaf slot) exists, grep the `StreamComponentBuilders` factory in
  `stream_component_factory.dart`, **not just** the extension helper `stream_chat_component_builders.dart`;
  a slot absent from one is usually a core param on the other. **Do not reach for the intuitively-named `messageFooter` slot
  to put time beside - it only stacks *below* the bubble.** `messageFooter` is the right tool only when
  the source actually renders the timestamp **below** (then use it and skip `messageContent`); a
  beside-the-bubble layout is `messageContent` or nothing.
- **Hide the default footer** you've replaced -> `StreamTheme.messageItemTheme.metadataVisibility: StreamMessageLayoutVisibility.all(StreamVisibility.gone)`.

The one non-obvious constraint: `messageContent` sees only the composed widgets, not the `Message`, so pass the
message down from the `messageItem` slot (which has it) through a tiny `InheritedWidget`, read with
`maybeOf` (`/giphy` previews build `messageContent` outside `messageItem`). **That
hand-off is the reusable mechanism - the skeleton below is worked for the common stock-Sendbird case
(name-above, time-beside); if your source differs (metadata *inside* the bubble, a role/status badge,
inline meta on short messages, a different order), keep the same message-hand-off + slot pattern and
build whatever the source shows - the arrangement inside the slots is yours, not fixed:**

```dart
// carries the message down to messageContent
class _MsgScope extends InheritedWidget {
  const _MsgScope({required this.message, required super.child});
  final Message message;
  static Message? maybeOf(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<_MsgScope>()?.message;

  @override
  bool updateShouldNotify(_MsgScope oldWidget) => oldWidget.message != message;
}

// messageItem publishes it (and raises maxWidth so flanking meta doesn't force early wraps)
messageItem: (context, props) => _MsgScope(
  message: props.message,
  child: DefaultStreamMessageItem(props: props.copyWith(maxWidth: <measured>)), // NOT StreamMessageItem.fromProps - recurses
),

// messageContent reads it and arranges the bubble + meta as the source does (inline lambda - its Props isn't nameable)
messageContent: (context, props) {
  final message = _MsgScope.maybeOf(context);
  if (message == null) return DefaultStreamMessageContent(props: props); // /giphy preview
  return SizedBox(
    width: double.infinity,
    child: Column(
      crossAxisAlignment: StreamMessageLayout.crossAxisAlignmentOf(context),
      children: [
        if (props.header != null) props.header!,
        Row(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.end,
          children: [Flexible(child: props.child), _timeReceipt(message)], // child = bubble + reactions + replies row
        ),
        if (props.footer != null) props.footer!,
      ],
    ),
  );
},
```

- **Two gates after the `messageItem` override:** seed one attachment message into a scratch channel
  rendered by the same UI and confirm the list still paints (SDK attachment widgets embed
  shrink-wrapping viewports that can blank the whole list under intrinsic measurement), and re-crop
  **wrap parity** (multi-line bubbles break at the same words as the source).

The general machinery - content-kind routing for media overlays, metadata *inside* the bubble,
reaction-pill relocation - is [`design-matching.md`](../design-matching.md) -> Message row, bubble, metadata.

### Message bubble fill & text - set the color per side, and set the text with it

The message row reads **`StreamTheme`**, not the Material `ColorScheme`: the default outgoing bubble is
`colorScheme.brand.shade100` (a pale brand tint), incoming is `colorScheme.backgroundSurface` - so
recoloring `MaterialApp`'s seed leaves the bubbles unchanged. Set the source's fills on
`StreamTheme.messageItemTheme.bubble`, and set the **text** with them - a solid Sendbird outgoing bubble
needs its fill **and** an on-accent text color, or the text stays dark and illegible:

- **Fill (per side)** -> `bubble.backgroundColor: StreamMessageLayoutProperty.resolveWith((p) =>
  p.alignment == StreamMessageAlignment.end ? outgoing : incoming)` - one property that resolves by
  alignment (don't set a flat color; it applies to both sides).
- **Text color (per side)** -> `messageItemTheme.text.textColor`, a `StreamMessageLayoutProperty` resolved by
  alignment like the fill; outgoing is usually white on a solid accent. `text.textStyle` carries font, size
  and weight. The outgoing bubble also has a default `bubble.side` border in `brand.shade100`; set it per side too.

Bubble **geometry** - border/radius, the squared tail corner on the last message of a run, body-text
size, and `maxWidth` - is the section 0.5 *Bubble geometry & text scale* row + [`design-matching.md`](../design-matching.md) -> Message row, bubble, metadata.

### Avatars - match the source's shape/size, don't invent

Match the source's avatar exactly and don't "upgrade" a plain placeholder. Where the source shows the
**default grey person-circle** (no uploaded images), Stream must too - not an invented colorful/initials
avatar; where the source **hides** the avatar (1:1 / bot chats), hide it
(`StreamTheme.messageItemTheme.avatarVisibility`), and set the default size via `.avatarSize`.
`StreamUserAvatar` renders **circular only** and sizes to fixed `StreamAvatarSize` buckets (`xs` 20 | `sm`
24 | `md` 32 | `lg` 40 | `xl` 48 | `xlPlus` 64 | `xxl` 80 | `xxxl` 104 lp) - a **rounded-square** (Slack-style) avatar or an
off-bucket measured size needs a small custom widget (a `ClipRRect` around the user's image with an
initials fallback). For a migrated **1:1**, draw the **other member's single** avatar, not Stream's
member cluster (section 4).

---

## 7. Seeding / demo data

The client can act **only** as the connected user. Sendbird's test-mode multi-user creation does
**not** map. Create other users / cross-user messages **server-side** (`getstream` CLI - see
[`setup.md`](../setup.md) section 2). The current user's own channels/messages can be created from
the client.

---

## 8. Pitfalls (build/runtime breakers)

- **Provider-tree order** is a hard runtime constraint (`StreamChat` -> `StreamChannel` ->
  `StreamMessageListView`).
- **Dispose controllers** (`StreamChannelListController` etc. are `ChangeNotifier`s) in
  `State.dispose` - Sendbird's queries had no dispose requirement.
- **`StreamChannel.value` for sub-routes:** the default `StreamChannel(...)` repositions the loaded
  message window on mount (anchors to `initialMessageId` / last-read / latest). Use
  `StreamChannel.value(...)` for a thread / modal / info route off an already-initialized channel to
  keep its window intact.
- **Attach `stream_chat_persistence` before `connectUser`** (`client.chatPersistenceClient = ...`).
- **Don't `await` a blocking OS permission dialog before `connectUser`.** A preserved app that requests
  push/notification permission on the critical path (e.g. inside `login()` ahead of connecting) hangs on
  a blank screen while the system dialog is up. Connect first, then request permission off the critical path.
- **Full replace vs. per-field update - same rule for users, channels, and messages.** The `update*`
  call replaces the whole object, dropping any field you didn't include; the partial call sets/unsets
  individual fields. Reach for `update*` only when you intend a full replace:
  - **User** - `client.updateUser(user)` (full) vs `client.partialUpdateUser(id, set: {...}, unset: [...])`.
  - **Channel** - `channel.update(...)` / `client.updateChannel(...)` (full) vs `channel.updatePartial(set:,
    unset:)` / `client.updateChannelPartial(...)`.
  - **Message** - `channel.updateMessage(msg)` (full) vs `channel.partialUpdateMessage(msg, set:, unset:)`.

---

## 9. Procedure checklist
1. **Detect** the integration shape + the per-widget UI strategy (section 0).
2. **Derive the source spec** (section 0.5 habit 0) - read the Sendbird theme + UIKit default rendering for
   every **Sendbird-backed** screen/variant (section 0's touchpoints - not the app's unrelated screens), list
   and chat, incoming and outgoing; **run the source and screenshot to confirm when it's runnable**,
   flagging unconfirmed values as unverified. Establish this spec **before** writing any Stream code.
3. **Swap packages** (section 1).
4. **Credentials**: API key + token via the CLI (section 2, [`setup.md`](../setup.md) section 2).
5. **Wire one client** + provider; repoint existing bootstraps without changing their public API (section 2).
6. **Migrate each touchpoint** - views + navigation + action wiring (section 3), channels (section 4),
   messages/attachments (section 5).
7. **Re-apply theming/customization** via the two axes (section 6 - its inline *Composer parity* /
   *Message-row metadata* recipes included; [`design-matching.md`](../design-matching.md) for the
   general procedure).
8. **Move seeding server-side** (section 7).
9. **Verify against the baseline** (section 0.5 habits 2-3 + [`design-matching.md`](../design-matching.md)
   Step 5) - walk the section 0.5 checklist on every screen at native scale (preserve path: zero visual
   change), drive every interaction the source has, and iterate until every region passes. **The
   region-by-region comparison - not a green build, not this checklist - is the exit criterion;**
   report what was verified and name anything left unverified or unmatched, with its blocker.
10. **Offer data migration** (section 10).

---

## 10. Data migration (offer after the code migration)

The steps above migrate the **code/SDK**; they move no history - a migrated app talks to an
**empty** Stream app until you seed or import. Once it builds, connects, and matches the source,
**ask** whether to also migrate the Sendbird **data** (users, channels, message history, reactions).
That work is server-side and SDK-independent, so it lives in the shared runbook
[`../stream/sendbird-data-migration.md`](../../stream/sendbird-data-migration.md) - read and follow it
if the user says yes. Do **not** start a data migration unsolicited.
