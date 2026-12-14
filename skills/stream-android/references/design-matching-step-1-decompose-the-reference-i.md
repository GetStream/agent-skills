# design-matching - Step 1: Decompose the reference into regions (every time)

Part of [`design-matching.md`](../design-matching.md).

## Step 1: Decompose the reference into regions (every time)

Go region by region. For **each** region: name what the design shows, compare to the Stream default,
and decide theming vs. structure vs. config vs. already-default. Produce an explicit task list - one
entry per region that differs. Do not skip a region because it "looks standard"; verify it against the
default.

**The recurring failure is under-decomposition.** The message bubble tends to get careful treatment
while the **composer, the header, and the channel-list row** get dismissed as "a field and some icons"
or "glyph + name" - and each turns out to be a multi-part composite that needs the same rigor (rows,
alignment, field shape; three header slots; leading-type + preview + trailing). Decompose those three
with the same care as the bubble. And keep every difference framed as an **SDK mechanism** (a derived
token, a bottom-aligned row, a shape that is structure-not-token), never as "app X does Y" - the method
derives from the reference in front of you, it does not encode any app.

**Capture measurements, not just identity.** The reference is a *spec*. For every region record the
concrete attributes you will reproduce: header height + title size/weight + subtitle; bubble corner
radius, tail, max width, alignment; icon sizes and gaps between composer buttons; font sizes/weights;
paddings; exact colors. "Looks roughly like it" is the failure mode.

### Get the dimensions right (do NOT eyeball round numbers)

Work in **dp**, not raw pixels. An `adb exec-out screencap` is in device pixels; convert:

```
dp = px * 160 / densityDpi          # densityDpi from: adb shell wm density
# e.g. Pixel 7 = 1080x2400 @ 420dpi -> 1 dp = 2.625 px -> width = 411 dp
```

Extract element sizes **automatically** - do not eye them off the image. `python3` + PIL + numpy:
threshold a cropped region and read real bounding boxes (dark glyphs on a light bar -> project onto
columns, cluster into glyphs, measure each box in px, divide by scale for dp). Controls are almost
always **smaller** than you guess. Match the measured dp, not a round number.

**Match stroke WEIGHT too** - a title, author name, message body, and timestamp are usually different
weights; map each to the closest `FontWeight` and set them independently (Stream typography tokens:
`bodyDefault`, `bodyEmphasis`, `headingSmall`, `metadataDefault`, `numeric*` - see Step 2).

### Sample every color from the reference - do not guess

Sample-and-match wallpaper, bubble fills, composer bar, each glyph, borders, and read-receipt ticks.
Sample the saturated **core**, not antialiased edges; isolate small colored elements from similar
colors in photo attachments before averaging.

- **Structural surfaces stay adaptive.** Pin sampled *brand/content* colors (bubble fills, wallpaper,
  ticks). But bind *chrome surfaces* (list background, composer bar) to the SDK's semantic tokens
  (`backgroundCoreApp`, `backgroundCoreElevation1`) so light/dark still works - a reference is usually
  a light screenshot; a pinned-white surface breaks in dark mode. Verify by toggling dark mode.

### A background may be a TEXTURE, not a flat color

WhatsApp/Telegram wallpapers are subtle **patterns**, and that texture is what separates the chat area
from the composer. Detect it (sample many points - varying = pattern), reproduce it via
`MessageListBackground` (tile the asset, or a faint tiled motif if the art is proprietary; say it is an
approximation), and match its **ink coverage** and **stroke width** by measurement, not by eye.

### Region checklist (walk all of these)

**Channel list screen** (if in scope) - decompose the ROW as thoroughly as a message row; it is not
just "glyph + name":
- [ ] List header (`ChannelListHeader*`): workspace/title, search bar, avatar, actions - a DIFFERENT
      slot from the message header
- [ ] **Row leading depends on channel TYPE** - a public channel (`#`), a private channel (lock), and a
      **DM (a person's avatar + presence dot)** look different. Do NOT prefix a DM with `#` (see the
      channel-vs-DM rule in Step 2.5)
- [ ] Row name: weight/color, and **read state** (unread rows are usually **bold**)
- [ ] Last-message **preview** line (present? one line? sender prefix? muted style?)
- [ ] Row trailing cluster: timestamp, unread **badge/count**, member **facepile**, muted/pin icon
- [ ] **Sections**: is the list grouped under named headers (favorites, unreads, categories)? (See the
      sectioning note in Step 2.5 - grouping is a data/query concern, not a slot.)
- [ ] Row density/height, dividers, background

**Message screen - chrome**
- [ ] Header: title, subtitle/member count, back affordance, trailing avatar/action
- [ ] Chat background / wallpaper
- [ ] Date separators and the unread separator
- [ ] Scroll-to-bottom / scroll-to-unread overlays

**Message screen - the message**
- [ ] Layout style: **bubbles** (messenger) vs **flat left-aligned rows** (workplace/Slack: avatar-top,
      author-status-time header, bottom reactions, thread summary, no in/out split)
- [ ] Bubble: fill, border, corner radius, **tail/beak**, max width, alignment
- [ ] Grouping (consecutive same-author messages; who shows an avatar)
- [ ] **Metadata placement**: timestamp + delivery/read ticks - below the bubble (Stream default) or
      **inside it** (WhatsApp/iMessage)? Inside = structural.
- [ ] Read/delivery glyphs (single/double tick, color)
- [ ] Avatars beside messages (shown? side? shape?)
- [ ] Reactions (style, position), quoted replies, thread-reply summary
- [ ] System / deleted / moderated messages

**Message screen - attachments**
- [ ] Image/photo grid (the grouped collage is already the Stream default - restyle, do not rebuild)
- [ ] Video, file, giphy, link, audio-recording, poll, custom attachments

**Composer** (almost always differs - inspect closely, in BOTH states: at rest and while typing)
- [ ] Leading button(s) - e.g. WhatsApp `+`
- [ ] Input field container + text input
- [ ] Icons inside the field, trailing (sticker/emoji) - and **send / voice-record live here**
- [ ] Buttons right of the field (camera + mic) - Stream's slot here is **empty by default**
- [ ] Send button glyph/placement; voice-record vs send swap

**Cross-cutting**
- [ ] Fonts, accent color, icon set
- [ ] Light/dark behavior

State the result as a task list: `Region -> default vs target -> mechanism (theme token / factory slot /
config / already-default)`. Implement **all** differing regions, not just the cheap theming ones.

---

## Step 2: Region -> mechanism map (verified against the SDK source)

Slot names are `ChatComponentFactory` methods; tokens are `StreamDesign.Colors` / `Typography`;
config is `ChatUiConfig` + `ChatTheme` hook params. Confirm every signature in the pinned source
before use (Step 3) - this table routes, it is not verbatim API.

| Design region | Axis | mechanism |
|---|---|---|
| Chat wallpaper / background | Structure | `MessageListBackground` slot |
| App bar / channel header | Structure + hook | `ChannelHeader` + `ChannelHeaderLeading/Center/TrailingContent`; title via `channelNameFormatter` |
| Accent color | Theming | `accentPrimary` (+ `brand` scale) |
| Fonts | Theming | `StreamDesign.Typography` (`bodyDefault`, `bodyEmphasis`, `headingSmall`, `metadataDefault`, `numeric*`) |
| List / surface background | Theming | `backgroundCoreApp`, `backgroundCoreElevation0..3` |
| Outgoing/incoming bubble FILL | Structure* | `MessageBubble` slot (derived tokens not settable - see trap) |
| Bubble TEXT color | Structure* | `MessageContent` / `MessageTextContent` |
| Bubble shape / tail / radius | Structure | `MessageBubble` slot (no radius token) |
| Metadata (timestamp/ticks) placement | Structure | `MessageBottom` / `MessageFooterContent`; in-bubble -> `MessageContent` + `MessageBubble` |
| Message alignment (left-align livestream/open) | Hook | `messageAlignmentProvider` |
| Full row relayout (flat workplace rows) | Structure | `MessageContainer` / `MessageItem` (composite - reproduce sub-parts) |
| Avatars (shape/size/style) | Structure | `Avatar` / `UserAvatar` / `ChannelAvatar` slots - **override these to change avatar SHAPE** (e.g. rounded-square vs circle); clipping around the default avatar does NOT reshape it. `MessageAuthor` positions the in-row avatar |
| Reactions | Structure + config | `MessageReactions` slot; `reactionResolver`; `ChatUiConfig.messageActions.reactionsEnabled` |
| Thread-reply summary | Structure | `MessageFooterContent`; thread screens via `ThreadList*` slots |
| Date / unread separators | Structure | `MessageListDateSeparatorItemContent`, `MessageListUnreadSeparatorItemContent` |
| Composer leading `+` | Structure | `MessageComposerLeadingContent` |
| Composer input field | Structure | `MessageComposerInputCenterContent` (+ `MessageComposerInput`) |
| Composer send / voice (in field) | Structure | `MessageComposerInputTrailingContent`, `MessageComposerSendButton`, `MessageComposerAudioRecordingButton` |
| Composer buttons right of field | Structure | `MessageComposerTrailingContent` (empty by default - add here) |
| Floating vs docked composer | Config | `ChatUiConfig.composer.floatingStyleEnabled` |
| Voice recording enabled | Config | `ChatUiConfig.composer.audioRecordingEnabled` |
| Channel list row | Structure | `ChannelListItemContent` + `ChannelItemLeading/Center/TrailingContent` |
| Unread badge / read state | Structure | `ChannelItemUnreadCountIndicator`, `ChannelItemReadStatusIndicator` |
| Live video pane (livestream) | N/A | Not a Stream chat component - the host app renders video; chat is composed beside/over it |

\* Structure because the underlying color tokens are derived and not directly settable (see the trap).

**The message slots carry the full state - use it (do not assume data is missing).** `MessageContent`,
`MessageContainer`, `MessageBottom`, and `MessageFooterContent` all receive
`params.messageItem: MessageItemState`, which exposes `message` (hence `message.createdAt` and
`message.syncStatus`), `isMine`, **`isMessageRead`**, and `messageReadBy`. So **metadata that belongs
INSIDE the bubble** (WhatsApp/iMessage timestamp + read tick, bottom-trailing) is done in
`MessageContent` reading `messageItem` - the timestamp/read state is **not** confined to the
below-bubble `MessageFooterStatusIndicator` slot. Derive the tick from `message.syncStatus`
(sent / pending / failed) plus `isMessageRead`. Before concluding "the SDK can't do X", read the slot's
`*Params` in source (Step 3) - the state is usually there.

**In-bubble metadata must be LAID OUT, not overlaid (the recurring bug).** The tempting shortcut is to
absolutely-position the timestamp + tick at the bubble's `BottomEnd` (a `Box` overlay) and reserve a
`bottom` padding on the text. It looks fine on a medium message and breaks two ways: (1) on a message
whose **last line is wide**, the overlay sits **on top of the text** (time/tick overlap the words);
(2) on a **short** message ("hello?") the bubble sizes to the short text, so the wider metadata
**overflows the bubble edge** and the reserved bottom padding reads as a too-tall, half-empty bubble.
Root cause: an overlay does not contribute to the bubble's measured size, so the bubble never reserves
room for it. **Fix: make the metadata part of the bubble's layout so the bubble sizes to
`max(textWidth, metadataWidth)` and nothing overlaps.** Two options:
- **Faithful WhatsApp/iMessage:** a custom `Layout`/`SubcomposeLayout` that places the metadata inline
  after the last word when it fits on the last line, and wraps it to its own trailing line when it does
  not. This reproduces the exact "time tucks into the last line" behavior.
- **Robust approximation:** `Column { messageContent(); Row(Modifier.align(Alignment.End)) { Timestamp(); Tick() } }`
  so the metadata always sits on its own bottom-trailing line **inside** the bubble - width becomes
  `max(text, metadata)`, no overlap, no manual bottom-padding hack. Give the time->tick `Row` real
  spacing (>= 4dp) so they do not crowd each other.
Measure the reference to choose: is the metadata **inline** with the last text line, or on **its own
line**? And test both a **short** ("ok") and a **long/wide** message - the short one is where overlay
bugs show.

**Reproduce the bubble's internal content padding (or text touches the edge).** The default bubble pads
its content away from the bubble border; a custom `MessageBubble`/`MessageContent` that wraps
`super.MessageContent(...)` in a bare `Box(clip + background)` **drops that padding**, so the text hugs
the bubble edge. Re-apply content padding **explicitly** - there is no dimens token, so measure it from
the reference (typically ~8-12dp horizontal, ~6-8dp vertical) and set it in the override. Likewise keep
the bubble's outer margin from the screen edge and its max-width. This is the composite-slot rule again:
padding is one of the things the default drew that silently disappears when you take over the slot -
reproduce it.

**Reactions default to a floating pill overlapping the bubble - reposition if the reference differs.**
The SDK renders reactions as a small pill **overlapping the top corner** of the message. Many designs
instead show reactions as **chips laid out below the message content** (Slack/Telegram). That is a
*position* change, not a recolor: move them via `MessageReactions` (and, for a below-content row, the
`MessageFooterContent` / row layout), the same way in-bubble metadata is a layout change. Verify a
message that actually has reactions - an unreacted seed hides this entirely (see "data-limited" below).

---
