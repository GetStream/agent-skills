# design-matching - A "weird line" between two regions is almost always a COLOR SEAM, not a divider view

Part of [`design-matching.md`](../design-matching.md).

### A "weird line" between two regions is almost always a COLOR SEAM, not a divider view
Before hunting for a stray `Divider`, check the obvious cause: a visible line where two regions meet is usually just **two adjacent backgrounds with slightly different fill colors**. (In Stream the message-list<->composer `Divider()` is `.opacity(0)` - it is *not* the culprit; don't chase it.) **How to decide whether a separator should be there:** sample the reference's color on **both sides** of the boundary:
- Equal within a few units -> there should be **no** line -> make your two backgrounds the **same** color. The classic case: WhatsApp's composer bar (`~#F3F1EB`) equals its wallpaper (`~#F2EEE8`), so a distinct composer-bar color (`makeComposerViewModifier`) produces an unwanted seam - set the bar to the wallpaper color (or don't paint a bar).
- Reference shows a deliberate contrasting hairline -> reproduce it deliberately (e.g. a 0.5pt separator in the reference's measured color).

   **There are THREE separate line sources at the composer top - rule out all three:**
   - (a) the **color seam** above (composer-bar color != wallpaper);
   - (b) a **real 1pt divider view** - `MessageComposerView.composerDivider`, a `Rectangle` in `colors.borderCoreDefault`, rendered whenever `composerPlacement == .docked` (the `Divider()` in `ChatChannelView` is `.opacity(0)` and is NOT it). A grayish hairline.
   - (c) the **view's base background bleeding through the seam** - `ChatChannelView`'s root `.background(Color(colors.backgroundCoreElevation1))` (~ white) shows as a faint **white** line where the message-list bg and composer bg meet with a 1px gap. (Tell them apart by color: (b) is gray `borderCoreDefault`, (c) is near-white `backgroundCoreElevation1`.)

   **Decide from the reference** (sample the composer's top-edge row): no hairline there -> neutralize whichever sources show, all to the bar/wallpaper color - none have dedicated slots, so set the tokens:
   ```swift
   appearance.colorPalette.borderCoreDefault = wallpaperColor        // kills (b)
   appearance.colorPalette.backgroundCoreElevation1 = wallpaperColor // kills (c) - the WHITE line
   ```
   (Both are otherwise used only by transient overlays / the themed bubble on the message screen, so this is safe.) Verify by scanning **every row** across the **full width** of the composer-top band for a bright/white spike - a center-column probe can miss a 1px line by a few pixels. WhatsApp has no composer divider -> neutralize; an app that *does* (e.g. iMessage-ish) -> leave/recolor it.
6. **Reuse SDK design tokens for spacing/radius** (`@Injected(\.tokens)`: `spacingXs=8, spacingSm=12, spacingMd=16`; `radiusLg=12, radius2xl=20, radius3xl=24`) so custom views align with the un-overridden parts - but tokens are for **spacing/radius**, not a license to keep the default control/field **sizes**; those come from measurement (step 2-3). Read the container's existing paddings (`MessageComposerView` pads `spacingMd` around the row, `spacingXs` between items) so you don't double-pad.
7. **Verify with a SAME-SCALE SIDE-BY-SIDE CROP - this is the real check; numbers alone lie.** Glyph ink-boxes can "match" (+/-1pt) while the field is too tall, the strokes too heavy, or things off-center - i.e. it still "doesn't look like the screenshot". So, screenshot on the same device class (also `@3x`), crop **both** composer bars at **native resolution** (both are 3px/pt, so no resizing - sizes compare 1:1), and stack them to eyeball the real differences:
   ```bash
   magick "$REF" -crop ${W1}x210+0+${refY} +repage ref.png      # reference composer bar
   magick "$MINE" -crop ${W2}x210+0+${mineY} +repage mine.png   # your composer bar (find Y via the field-band script)
   magick ref.png mine.png -background black -append compare.png # stack; view it
   ```
   On the stack, check what numbers miss: **field height/compactness, stroke WEIGHT, vertical centering of each control against the field, overall balance.** Then re-measure to confirm the fixes. Loop until the side-by-side reads as the same composer, not just until the numbers match.

Checklist (walk all of these):

**Channel list screen** (if in scope)
- [ ] List header (title, search, buttons)  |  list item layout  |  avatar  |  swipe actions  |  empty/loading state  |  background

**Message screen - chrome**
- [ ] Navigation header: title, subtitle, back affordance, trailing avatar/buttons
- [ ] Chat background / wallpaper
- [ ] Date separators (the "Thu, Mar 12" pill) and the new-messages divider
- [ ] Scroll-to-bottom / jump-to-unread overlays

**Message screen - the message itself**
- [ ] **Layout style: bubbles (messenger) vs flat left-aligned rows (workplace/Slack).** Decides everything below - bubbles -> restyle/tweak the default row; flat workplace rows (avatar-top, header line, bottom reactions, thread summary, no in/out split) -> override `makeMessageItemView` into the **workplace archetype** above.
- [ ] Bubble: fill color, border, corner radius, **tail/beak shape**, max width, alignment
- [ ] Bubble grouping (consecutive messages, who shows an avatar)
- [ ] **Metadata placement**: where do the timestamp and the delivery/read receipts sit - below the bubble (Stream default) or **inside it, bottom-trailing** (WhatsApp/iMessage)? This is structural.
- [ ] Read/delivery indicator glyphs (single/double tick, color)
- [ ] Avatars next to messages (shown? side? shape?)
- [ ] Reactions (style, position - overlay vs. attached)
- [ ] Quoted / inline replies, thread reply summary
- [ ] Long-press message actions menu
- [ ] Any per-message affordances (e.g. WhatsApp's floating forward arrow beside a bubble)

**Message screen - attachments**
- [ ] Image/photo grid (NOTE: the 1/2/3/4+ grouped collage with "+N" is **already the Stream default** - `MessageMediaAttachmentsContainerView`; do not rebuild it, only restyle if needed)
- [ ] Video, file, giphy, link, voice-recording, poll, custom attachments
- [ ] The full-screen media viewer

**Composer** (almost always differs from default - inspect closely)
- [ ] Leading button(s) - e.g. WhatsApp's `+` attachment button on the left
- [ ] The input field container and the text input
- [ ] Icons *inside* the field, trailing edge - e.g. a sticker/emoji glyph
- [ ] Buttons to the *right* of the field - e.g. camera + microphone (Stream's default here is empty)
- [ ] Send button glyph/placement; voice-record vs. send swap
- [ ] Attachment picker sheet, command/slash suggestions, edit/quote states

**Cross-cutting**
- [ ] Fonts, accent color, icon set
- [ ] Light/dark behavior

State the result as a task list: `Region -> default vs. target -> mechanism (theming token / ViewFactory slot / already-default / source-dive needed)`. Implement **all** differing regions, not just the cheap theming ones.

---
