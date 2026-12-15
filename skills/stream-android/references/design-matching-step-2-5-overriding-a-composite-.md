# design-matching - Step 2.5: Overriding a composite slot inherits ALL of its sub-features

Part of [`design-matching.md`](../design-matching.md).

## Step 2.5: Overriding a composite slot inherits ALL of its sub-features

The high-level slots render **many** children internally. Override one and every sub-feature it drew
**disappears unless you reproduce it**. A custom row that handles only the case in front of you (one
outgoing bubble) silently drops avatars, grouping, reactions, replies, and status - and a near-empty
test channel hides the loss.

**Rule:** before overriding a composite slot, read its default `@Composable` body in the pinned source,
enumerate every sub-view and branch, and for each decide reproduce (call the SDK's own slot/composable)
or consciously drop (and say so). Prefer the **narrowest** slot; reach for the big hammer only when a
structural change truly needs it.

- `MessageContainer` (avatar + bubble + reactions + top/bottom) - override only for a full row relayout
  (flat workplace rows). Otherwise use `MessageBubble` / `MessageContent` / `MessageBottom`.
- `MessageComposer` - a large assembly with ~30 sub-slots. **Never override wholesale.** Target
  `MessageComposerLeadingContent` (the `+`), `MessageComposerInputTrailingContent` (send + voice-record -
  they live INSIDE the field, not in a right-of-field slot), `MessageComposerSendButton`,
  `MessageComposerInputCenterContent` (the field). `MessageComposerTrailingContent` (right of field) is
  **empty by default** - add a camera/mic cluster there.
  **Run the row-count test on the composer, every time (the single most-skipped relayout).** Count the
  rows in the reference composer. Stream's default is **ONE row**: `leading | input field | trailing`.
  Swapping sub-slots can only ever change what sits *within that one row* - it is **structurally
  incapable of adding a second row**. So:
  - **Reference composer is 1 row** -> sub-slot swaps are fine (`MessageComposerLeadingContent`, etc.).
  - **Reference composer is 2+ rows** (e.g. the input field spans its own row, with a toolbar of icons +
    send on a separate row below - the Slack/Discord pattern) -> you **MUST override the whole
    `MessageComposer`** and rebuild the arrangement as a `Column { inputFieldRow; toolbarRow }`. There
    is no other way to get a second row. Reuse the SDK's input + send + attachment sub-composables so
    text entry, send, and attachments keep working; only the *arrangement* is yours. Do NOT ship a
    single-row composer with the icons rearranged and call it a match - that is the recurring failure.
  Also match **where each control sits within its row** - e.g. a send button pinned to the far right of
  the toolbar row is not the same as a send button trailing the input field. Match row count AND
  per-row placement, not just the icon set.
  **Vertically align custom composer content (the ragged-icon trap).** The default `MessageComposer`
  lays its integration row out with `verticalAlignment = Bottom` (so a multi-line field grows upward
  while the buttons stay pinned to the bottom). A custom leading/trailing icon that is *shorter* than
  the input field therefore sits **low and ragged** next to it - the composer looks broken on its own,
  before any design question. Fix it by giving every composer element the **same height** and centering
  within it (e.g. wrap each icon cluster in a `Box(Modifier.height(rowHeight), contentAlignment =
  Center)` and give the input the same height) so their centers line up; keep icon sizes and inter-icon
  spacing consistent. Verify the row looks level in the screenshot.
  **The input field's SHAPE/border is structure, not a token - and the SDK ALWAYS draws a border
  stroke.** The SDK's `MessageComposerInput` wraps the text field in `MessageInput`, which bakes in a
  `.border(borderCoreDefault, RoundedCornerShape)` **plus** a background fill (a pill) - there is no
  radius/shape token to flip (same as bubbles). **Check for the border STROKE specifically, separate from
  shape/fill:** many designs have a composer with a subtle *fill* but **no stroke at all** (Slack), or a
  fully flat field (Telegram) - the SDK's stroke then reads as an extra outline the reference does not
  have. This is **easiest to miss in dark mode**, where the light-gray stroke is the only thing wrong on
  an otherwise-close screen and an agent glances past it as "there's a field, looks fine." If the
  reference field is **flat / borderless / stroke-less**, a **different radius**, or a different fill, do
  NOT try to theme it away:
  **override `MessageComposerInput`** and render the SDK's borderless center content directly
  (`MessageComposerInputCenterContent(MessageComposerInputCenterContentParams(state, onInputChanged))`)
  in your own flat container - this keeps the real text field + placeholder while dropping the pill. When
  you take over the input wrapper you also drop its built-in send/mic and any attachment/quoted/edit
  previews (composite-slot rule): re-add a **send** affordance (the wrapper's `params` carries
  `state.inputValue` and `onSendClick` - show send when `inputValue` is non-blank), and reproduce or
  consciously drop the rest per the reference (Telegram's rest state shows no mic and no send).
  **The center content already carries its own start inset, vertical inset, and min-height - your
  container must not re-add them.** Give your flat container only border, shape, fill, and width; never
  add a second start padding (the placeholder inset doubles), vertical padding, or height (the field
  compounds tall). A compounded-tall input also overshoots a compact reference and, because the
  composer's own integration row is padded and `Bottom`-aligned with no centerline hook (an SDK
  constraint, not settable), drops a shorter leading control below the field's centerline - so size any
  custom leading control to the input's height and center its glyph so their centers line up
  (ragged-icon trap above).
- `ChannelHeader` - use `ChannelHeaderLeading/Center/TrailingContent`. Drive the title from
  `channelNameFormatter` (set once; it feeds BOTH the header and the channel list - never hardcode the
  reference's literal channel name, or every channel shows that one name). **Resolve nameless DMs here
  too:** a direct message usually has no `name`, so the default title falls back to a placeholder
  ("Channel") - make `channelNameFormatter` return the **other member's name** for a nameless DM so the
  message header shows the person, not "Channel" (this is the SAME formatter that distinguishes DM vs
  channel in the list - fix it once, both surfaces benefit). **The default header rarely
  matches a reference - do NOT rubber-stamp it "already-default."** Stream's default is: back-arrow
  (leading), centered title + subtitle (center), **channel avatar / member facepile (trailing)**.
  Decompose the reference's header across ALL THREE slots and reproduce whatever it shows in each:
  - **Trailing is the silent miss.** The default trailing content is a **channel avatar / facepile**.
    If the reference shows **action icons** there (call, huddle, search, AI, overflow) or **nothing**,
    you must **override `ChannelHeaderTrailingContent`** to render those icons (or an empty box) - leave
    it default and the avatar stays, which is almost never what the reference shows.
  - **Center may be a styled container, not bare text.** Some designs wrap the title+subtitle in a
    rounded/tinted pill or a tappable search-like box (Slack). If so, reproduce that container in
    `ChannelHeaderCenterContent`, not just the text.
  - **Leading** may swap the back-arrow's glyph/weight or add an avatar beside it.
  It is one of the most visible regions and a common silent miss - and the message header
  (`ChannelHeader*`) is a DIFFERENT slot from the channel-list header (`ChannelListHeader*`); match each
  on its own screen.
- `ChannelListItemContent` (+ `ChannelItemLeading/Center/TrailingContent`) - **decompose a list row as
  thoroughly as a message row.** The default draws avatar (leading) + name & last-message preview
  (center) + timestamp & unread badge (trailing); override one and reproduce the rest (composite-slot
  rule). The recurring miss is treating every row as `# + name` and dropping the preview, the trailing
  badge/facepile, and the read-state weight.
  - **Channel vs DM (do NOT `#`-prefix a DM).** A workplace design marks **channels** with a `#` (public)
    or lock (private) glyph, but a **direct message** with the other member's **avatar + presence dot** -
    never a `#`. Decide per row from the channel's data, not by assuming: a DM is typically a channel
    with **no set `name`** / a small distinct member set (`channel.members`), whereas a named channel has
    a `name`. Branch in `ChannelItemLeadingContent` (glyph vs member avatar) and in the name shown
    (`channelNameFormatter` feeds BOTH header and list - make it fall back to the other member's name for
    a nameless DM, and do not inject a literal `#`; add the `#`/lock glyph in the leading slot, not into
    the formatted name). Verify with the seeded data, which mixes channels and people.
  - **Sections are a data/query concern, not a slot.** Stream's channel list is a single sorted query;
    it does not natively render custom named groups (favorites / unreads / categories). If the reference
    groups rows under section headers, that requires **separate filtered `queryChannels` calls** (one per
    section) or a custom list - beyond theming. Reproduce the row **style** faithfully, and if true
    sectioning is out of scope for a styling pass, **say so** rather than faking one flat list as if it
    matched.

### Header trailing action: keep exactly one weighted centre child

Prefer the three header sub-slots. If you replace `ChannelHeader` wholesale,
you discard `HeaderScaffold`'s layout, including the `weight(1f)` it passes to
the centre child. Its Row uses `Arrangement.spacedBy(spacingXs)`, not
`SpaceBetween`, so with no weighted child every child packs left and the
trailing action strands mid-row instead of sitting at the right margin. With
two weighted siblings they split the free space and it strands as well.

What forces the replacement: `HeaderScaffold` unconditionally emits a 1dp
`HorizontalDivider` and fixes the bar height, and neither is reachable from the
sub-slots. So a reference with no header divider forces you to rebuild the Row,
which is what introduces this bug.

Fix: when you rebuild the header Row, give exactly one child `weight(1f)`, the
centre content. Leave leading and trailing unweighted so they hug their edges.
If instead you override `ChannelHeaderCenterContent` and keep the default
`ChannelHeader`, apply the `params.modifier` you are handed, which already
carries the weight.

Verify: measure the trailing control's right edge to the screen's right edge
and compare to the reference. Stranded inboard (observed at roughly 96dp
against a reference of roughly 18dp) means the weight is missing or duplicated.

---

## Step 3: Grounding (do not guess slot signatures)

Ground every signature against **the version the app pins** - most of the ~196 slots are not
individually documented. Find the pinned version (`io.getstream:stream-chat-android-compose:<version>`
in the app's Gradle files), then read that version's source: on GitHub at the matching tag, or a local
checkout at that **tag** (not a moving branch).

```bash
# GitHub: github.com/GetStream/stream-chat-android/tree/<version>/stream-chat-android-compose/...
# or in a local checkout, read the pinned tag:
BASE=stream-chat-android-compose/src/main/java/io/getstream/chat/android/compose/ui/theme
git -C <checkout> show <version>:$BASE/ChatComponentFactory.kt        # every slot + default @Composable body
git -C <checkout> show <version>:$BASE/ChatComponentFactoryParams.kt  # the *Params fields each slot receives
git -C <checkout> show <version>:$BASE/StreamDesign.kt                # color + typography tokens
```

Always read a slot's default `@Composable` body before overriding it (Step 2.5) and its `*Params` fields
(you usually have more state than you think - see the note under Step 2). **The SDK renames APIs across
major versions** (screens, menu/actions components, config classes, and per-slot arguments moved into
`*Params`). If the source you read disagrees with the names in this doc, you are reading a different
version than the app pins - trust the pinned version's source and follow that.

---

## Step 4: Build the customization

Wire the axes at the app's existing `ChatTheme(...)` call site (e.g. inside `ChannelActivity` /
`ChannelsActivity`) - **do not** change the app's entry point or navigation (Project ownership, below).

```kotlin
val colors = if (isSystemInDarkTheme()) StreamDesign.Colors.defaultDark() else StreamDesign.Colors.default()
    .copy(accentPrimary = brandAccent, backgroundCoreApp = sampledSurface /* semantic surfaces stay adaptive */)

val factory = object : ChatComponentFactory {
    // Override ONLY the slots the decomposition flagged; read each default body first (Step 2.5).
    @Composable
    override fun MessageBubble(params: MessageBubbleParams) { /* custom fill/shape/tail; reproduce content */ }
    @Composable
    override fun MessageListBackground(params: MessageListBackgroundParams) { /* wallpaper */ }
    @Composable
    override fun RowScope.MessageComposerLeadingContent(params: MessageComposerLeadingContentParams) { /* + button */ }
}

ChatTheme(
    colors = colors,
    typography = StreamDesign.Typography.default(fontFamily = brandFont),
    componentFactory = factory,
    config = ChatUiConfig(/* composer.floatingStyleEnabled, audioRecordingEnabled, ... */),
    channelNameFormatter = customNameFormatter,       // if the header/list title needs it
    messageAlignmentProvider = alignmentProvider,      // if left-aligning (livestream/open)
) { /* existing ChannelScreen / ChannelsScreen content */ }
```

Reproduce the sub-parts of any composite slot you override (Step 2.5). Do not ship a root that opens one
channel directly - that is a verification scaffold only (Step 5).

---

## Step 5: Verify against the reference - region by region (mandatory)

A match is **not done** until the app builds, runs, and the result is compared to the reference.
Presence-and-color is not enough; verify **size, position, and proportion** too.

1. **Seed data that triggers every customized region.** An empty/one-message channel hides exactly the
   elements that get dropped. Ensure visible: an **incoming and an outgoing** message; a run of 3+
   consecutive messages from one author (grouping + avatar rule); a photo album; reactions; a reply;
   long multi-line text; enough history for a date separator.
   **A region the data cannot populate is UNVERIFIED, not PASS ("data-limited" != matched).** If the
   reference shows member avatars but the seeded users have no photo URL, a member facepile / "N online"
   count / huddle badge / reactions the seed lacks, or a section the query doesn't return - you have NOT
   verified that region's layout. Two honest options: (a) **seed the data** so the region actually
   renders (add an image URL, a reaction, more members) and verify it, or (b) mark it **data-limited**
   in the comparison table with what's missing. Never green-tick a region you couldn't see because the
   data was thin, and never confuse a **data** gap (missing avatar image) with a **layout** gap (avatar
   in the wrong place) - say which it is.
2. **Build, install, open the real message screen, screenshot it.**
   ```bash
   ./gradlew :app:installDebug
   adb shell am start -n <pkg>/<launcher-activity>
   # navigate to a channel (adb shell input tap <x> <y> on a channel row, or a throwaway direct-open
   # scaffold you DELETE afterwards), then:
   adb exec-out screencap -p > result.png
   adb shell wm density        # for px -> dp
   ```
   Verifying only the channel list does not verify the message screen. If you add a temporary
   direct-open scaffold to reach the screen, it is **throwaway: delete it before delivery** (not
   disable - remove the code, the extra, the dead branch) and re-verify on the real navigation path.
3. **Build a comparison table.** For each Step-1 region: target attribute (size/position/color/presence)
   -> what rendered -> PASS / FAIL. Walk the whole checklist; do not stop at the regions that look right.
4. **Re-check the silently-lost elements** every time: the author **avatar on incoming messages** +
   grouping; the **header** height/alignment/title (and that a *different* channel shows its own name -
   not a hardcoded one); the **composer in BOTH states** (at rest: camera/mic; typing: send).
   High-variance regions to confirm explicitly (each has bitten a real run): (a) **header customized**,
   not left at the centered-title default; (b) **accent = the exact sampled hue** with a full `brand`
   scale (rendered hex == reference hex), not a washed-out `accentPrimary`-only guess; (c) **metadata (timestamp +
   delivery/read status) positioned as the reference shows it** - Stream defaults to BELOW the bubble,
   so if the reference places it inside the bubble, lay it out inside; (d) no metadata/text **overlap**
   and correct bubble **content padding** on a **short** message; (e) **composer matches the reference AND
   looks level on its own** - row count correct (multi-row -> rebuilt as a Column, not the default single
   row); every element **vertically centered** (no icon sitting low against the input - the bottom-align
   trap); and the input field **shape AND border** match (if the reference field has no stroke, the SDK's
   baked-in border/pill is gone - check this explicitly in **dark mode**, where a stray light stroke is
   the classic last mismatch on an otherwise-close screen); and the composer is a **single controlled
   height** with the placeholder's left inset matching the reference (the center content's insets/min-height
   not doubled by the wrapper); (f) **message header trailing** shows the
   reference's action icons
   (or nothing), NOT the default channel avatar/facepile - and the center matches (pill/container if the
   reference has one); (g) **channel-list rows fully decomposed** - preview/trailing/read-state present
   per the reference, and **DMs show a member avatar (not a `#`)** while channels show `#`/lock. Check on
   the seeded data, which mixes channels and people; (h) **outgoing-bubble text legible in BOTH modes** -
   if the outgoing FILL is pinned, the TEXT must be pinned to a fixed color too (the derived
   `chatTextOutgoing` inverts in dark), so a bubble that passes in light does not go near-white and
   illegible in dark. Toggle dark mode and read the outgoing text.
5. **Iterate until every region passes.** Fix, rebuild, re-screenshot. Do not declare done on the first
   screenshot.
6. If you genuinely cannot build/run, say so plainly and list which regions are implemented-but-unverified
   - never imply a match you did not see.
7. **Do not deliver with a region left at its default and call it a "known gap."** Every region in the
   Step-1 checklist - the composer especially - must be implemented to match. Report something as
   unmatched only when it is genuinely impossible (say what + why), never because it is more effort.

---

## Project ownership (rules)

- **Do not scaffold a new app.** If there is no Android project, tell the user to create one in Android
  Studio first. This skill customizes an **existing** Stream Compose integration
  (channel list -> message screen).
- **Do not change the app's entry point or navigation** unless asked. "Make the channel look like X" is a
  styling request. Do not make the app open one hardcoded channel directly as shipped behavior - that is
  an architecture change and it hides header/navigation bugs.
- **Preserve the app's structure** - do not convert XML to Compose or restructure navigation to match a
  design. Match the design inside the existing screens.
