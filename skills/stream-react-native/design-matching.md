# Matching a reference design

Run this when the request carries a target appearance - a screenshot, a Figma frame, or
"make it look like WhatsApp / Slack / <app>". A reference design is a **checklist of
regions, not a color tweak**: every header, row, bubble, bar, sheet, and tile is a thing to
reproduce, and most differ from Stream's defaults structurally, not just by color.

A match is claimed only from a simulator screenshot captured after the last edit and
compared against the reference. Code that "should look right" is a guess.

Spec and implement independent React Native UI regions concurrently when supported, while keeping all changes inside the same component-prop and theme map.

## Read the reference

- **Figma link, no exports:** you can't authenticate to Figma - ask for a PNG export per
  frame; never guess a design from a URL or an app's name.
- **Scale:** phone screenshots are 2x or 3x, and RN style values are points.
  `scale = image px width / device point width` (`sips -g pixelWidth ref.png`: 1179 px at
  3x is 393 pt). Divide every dimension measured off the image by it; never enter raw
  pixels as style values.
- **Device** is a spec field: run the simulator whose point width matches the reference
  (`xcrun simctl list devicetypes`; a 393 pt reference is not a 402 pt device) - another
  width rewraps text and moves every measurement. A Figma frame -> its declared size.
- **A running app as the reference** (a migration's original, "match our old app"): run it
  on the same simulator and capture the states you need while it still runs - long-press
  menu, attachment sheet, keyboard up, a thread. Values read from its source are intended,
  not verified, and a theme file carries no layout: confirm structure against its pixels.
- **Sketch / wireframe:** match structure only; colors come from the theme, never sampled
  from pencil.

## Write the spec

Convert the reference into a written spec file before building:

- **Name every region** - header, list row, bubble, composer, sheet, tile, card. An
  unnamed region gets silently dropped.
- **Sample, don't guess:** the hex of each surface; dimensions measured off the image and
  divided by scale - never invented round numbers (16/24/44). Controls almost always
  measure smaller than you'd guess, often smaller than the SDK default, and the input gets
  what's left after the buttons, so oversized buttons shrink it.
- **Sample every fill at >=2 points** (top + bottom): one sample of a gradient returns its
  midpoint, which reads as a plausible flat color. Samples differing beyond ~+/-3 per
  channel mean a gradient (record stops and direction) or a texture (a wallpaper pattern
  is a tiled image). Sample small glyphs such as read ticks at their core, away from photo
  attachments of a similar hue.
- **Transcribe exact strings and glyphs:** the composer placeholder verbatim ("Message",
  not the SDK's "Send a message"), header title and subtitle, empty-state copy, each
  control's glyph, outline vs filled, and left/right order. Each text role (sender name,
  body, timestamp) has its own size and weight - record them separately.
- **Don't ship affordances the app can't back.** A control in the reference for a feature
  the app doesn't have (a call button in a chat-only header, a camera icon with no camera
  package) is either built for real or left out and reported - never a dead button. A
  camera button wired to `takeAndUploadImage()` crashes natively where there is no camera
  (the iOS simulator: "Source type 1 not available"): guard it (`Device.isDevice` from
  `expo-device`) and check it on a device.
- **Floating or docked composer, from the image:** wallpaper or messages continuously
  behind and around it (usually with a shadow) means floating; a separate bar or a seam
  where the list ends means docked. Ask only if the cues are genuinely ambiguous.
- **Design the states the reference doesn't show** - empty channel list, empty channel,
  loading, the long-press menu, the attachment picker, typing, the recorder, edit mode,
  dark mode if the app has it - extrapolated from the sampled tokens. An unthemed SDK
  default inside a matched design reads as broken, not neutral.
- **Threads not visible?** The replies indicator renders only on messages that have
  replies, so a screenshot rarely settles it. Threads stay on (Defaults to keep in
  SKILL.md) unless the user turns them off by name - then see "No threads" under Build.
- **Name the Stream concept behind every signal** - a signal you can't name is a region
  you'll drop:

| Signal in the image | Stream concept |
|---|---|
| Single/double tick, "seen" | Read + delivery receipts (`MessageStatus`) |
| Emoji pill with a count | Reactions (`ReactionListTop` / `ReactionListBottom`) |
| "N replies" under a message | Thread (`MessageReplies`) |
| Mini-quote block above a message | Quoted reply (`Reply`) |
| Image grid / file card / waveform | Attachments (`Gallery`, `FileAttachment`, `AudioAttachment`) |
| Stacked same-author bubbles, one avatar | Message grouping (`getMessageGroupStyle`) |
| Floating "Today" pill | Date separator (`StickyHeader`, `InlineDateSeparator`) |
| Bold row + badge in the list | Unread state (`ChannelPreviewUnreadCount`) |
| Dot on an avatar | Presence |
| "X is typing..." | Typing indicator (`TypingIndicator`) |
| Pill composer over the messages | `messageInputFloating` on `<Channel>` |
| Mic at rest, send while typing | `OutputButtons` |
| Tiles over a photo grid below the composer | `AttachmentPicker` |
| Equal grid of tiles | `CallContent` `layout="grid"` |
| One large tile + filmstrip | `CallContent` `layout="spotlight"` |
| Small draggable self-view | `FloatingParticipantView` |
| Mic-slash / colored ring on a tile | `ParticipantLabel` mute icon / speaking highlight |
| Circular buttons along the bottom | `CallControls` |
| "LIVE" badge + viewer count | `HostLivestream` / `ViewerLivestream` top view |
| Avatar + name + time + text card | Feeds activity (bespoke) |
| Heart / speech-bubble / bookmark + count | Activity reaction / comments / bookmark (bespoke) |
| "Follow" button | Follow graph (bespoke) |

## Route each region

Pick the cheapest mechanism that reaches the design:

1. **Theming** - one `DeepPartial<Theme>` passed to both `<OverlayProvider value={{ style }}>`
   and `<Chat style={style}>`: each builds its own theme, and the overlay (long-press menu,
   gallery, sheets) reads only the first. Colors, fonts, padding, radii, and sizes live
   here. The SDK switches its own semantics with the OS appearance, but your `semantics`
   literals apply in both modes: build two palettes and pick one with `useColorScheme()`.
   Overrides don't cascade - yours merge after the SDK resolves its token references, so
   `accentPrimary` doesn't retint tokens defined from it (`buttonPrimaryBg` - the send
   button - `chatTextMention`, `badgeBgPrimary`, `chatWaveformBarPlaying`). Set each
   token you need as a hex literal; a `$token` string in your style is never resolved.
   Video: one theme on `<StreamVideo style={...}>`.
2. **Injection** - your component for one slot through a single
   `<WithComponents overrides={{ ... }}>` above the navigator; a component passed as a
   `<Channel>` prop is silently ignored. The slots are `DEFAULT_COMPONENTS` plus
   `OptionalComponentOverrides` in the core's `contexts/componentsContext/defaultComponents.ts`.
   The optional ones (`MessageContentTopView` / `BottomView` / `LeadingView` /
   `TrailingView`, `MessageSpacer`, `MessageText`, `Input`) have no default, so grepping
   only the defaults map reports them missing. A host imported directly
   (`AttachmentPicker`) still resolves its children from context - grep its
   `useComponentsContext()` destructure before calling a region fixed. Overrides are read
   once at mount (SKILL.md, Chat), so an override's colors come from `useTheme()` inside
   it, not from a palette variable it closes over. Video: slot props on
   `CallContent` / `ParticipantView` (a component, or `null` to hide).
3. **Bespoke** - a build on SDK hooks and state. All Feeds UI is bespoke: Feeds has no
   prebuilt RN components.

**Replacing a prebuilt region means inheriting everything it drew.** Defaults to keep in
SKILL.md lists what a custom message and a custom composer owe. Beyond those:

- A custom channel preview: unread count, last message + timestamp, delivery status,
  muted/pinned state, and the tap. The slot gets `{ channel, lastMessage, unread, muted,
  pinned }`; `onSelect` comes from `useChannelsContext()` - read from props it no-ops every
  row tap and still passes every screenshot.
- A custom composer: the `AttachmentPicker` toggle and previews (see Build),
  `OutputButtons` (send, mic, edit, cooldown, and AI stop all swap there), and audio
  recording when enabled.
- The channel header is app-owned (navigation header, or a view inside `<Channel>`): title
  and avatar from channel state, presence or member count, typing, back navigation.
- Custom call controls: mic/camera toggle state, flip, hang-up. A custom participant tile:
  name, mute indicator, video-off fallback, speaking highlight, network quality,
  screenshare.

Reproduce each or mark it N/A with the design reason - never silently drop one.

**Composer structure test.** Floating is a prop - `messageInputFloating` on `<Channel>` -
never a translucent or rounded fill painted on a docked composer; settle it before any
color work. Then count rows. `MessageComposer` renders one row:
`MessageComposerLeadingView` (attach) | the pill (`InputView` + `MessageInputTrailingView`,
which holds `OutputButtons`) | `MessageComposerTrailingView` (empty). A one-row reference is
customized within that row - for send/mic outside the pill, render the SDK's
`MessageInputTrailingView` from your `MessageComposerTrailingView` override and null the
`MessageInputTrailingView` slot (keeps its recording-state handling). A 2+-row reference
(input above a toolbar) can't come from restyling: override the optional `Input` slot, which
replaces everything inside the composer wrapper, as a column reusing `InputView`,
`AttachButton`, and `OutputButtons`.
---

## Reference Modules (Load Only What You Need)

| Module | Covers | Size |
|---|---|---:|
| [`references/design-matching-build.md`](references/design-matching-build.md) | Build; Verify; Appendix: Chat RN v9 reskin cheat-sheet | 14.1 KB |
