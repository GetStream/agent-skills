# Stream Android - matching a reference design (screenshot / Figma / "make it look like X")

When the user gives a **target appearance** - a screenshot, a Figma frame, or "make the chat look
like WhatsApp / Telegram / Slack / a livestream" - the job is **not** "set a few colors." A reference
is a **checklist of regions**, and most real designs differ from Stream's Compose defaults in
*structure* - the bubble shape, where the timestamp and read receipts sit, the composer button set,
the wallpaper, the header - not just color. Changing the accent and the wallpaper and calling it done
is the classic failure; do not repeat it.

**Implement EVERY region - the composer is first-class, not optional.** Do not deliver a partial match
with the rest labelled "known cosmetic gaps." If a region needs a relayout (a bubble tail, metadata
inside the bubble, moving send/voice), do the relayout by overriding the right `ChatComponentFactory`
slot and reproducing the default's sub-parts. "Risky / more effort" is not a reason to skip; only
genuine impossibility is, and then say exactly what and why.

Run this **before** writing code, in addition to the normal `stream-android` build flow.

## The method: derive, do not clone

This skill does **not** encode any specific app's design, and it is not a "clone WhatsApp" tool. It is a
repeatable method for reproducing **any** reference. A reference may be **one or more screenshots**
covering different screens (channel list, message screen, thread, ...). **First classify each screenshot
and map it to its Stream surface (Step 0); then, for EACH screen:**

1. **Derive the design concepts** the reference expresses - surface/background, bubble style, metadata
   placement, header composition, composer inventory, density, typography, accent.
2. **Diff each concept against the Stream default** - what actually differs is the work; what already
   matches, leave alone.
3. **Decompose** the differences into concrete regions/components.
4. **Route** each difference to its mechanism - theming token, `ChatComponentFactory` slot, or config
   (Step 2).
5. **Build**, then **verify** region-by-region against the reference and iterate (Step 5).

Match **every** screen the reference covers - matching the message screen and leaving the channel list
at its default is a common, visible miss.

App names used below (WhatsApp, Telegram, Slack, a livestream, ...) are **illustrations of a concept**,
never a template to reproduce from memory. **Derive every value - color, size, position, weight - from
the reference in front of you**, not from what you recall about that app. A different reference yields
different regions and different mechanisms; the method is the same.

## Work in batches - a full match is many regions; do not let it take all day

- **Ground the pinned SDK version ONCE** (Step 3), then read every slot signature, `*Params` class,
  and default composable body you will need **in a single pass** - do not drip-feed greps while coding.
- **Decompose all regions, implement all of them, THEN build once.** Do not rebuild-and-screenshot
  after each tiny edit; batch a round, rebuild once, screenshot once.
- **Reuse one running emulator** (or device) and a persistent Gradle build; take **one** screenshot
  after a short settle. Iterate only on regions that actually fail.

---

## Two axes of customization (internalize this first)

Stream's Android Compose SDK has **TWO** customization axes, not three. (iOS and some platforms have a
third "Styles" axis for padding/inset/radius - **Android does not**; the SDK exposes no public
`StreamShapes`/`StreamDimens` types - radii/spacing live in an `internal` token object you cannot set.
Confirm this against the version the app pins - Step 3.)

| Axis | Mechanism | Changes | Cannot change |
|---|---|---|---|
| **Theming** | `ChatTheme(colors = StreamDesign.Colors(...), typography = StreamDesign.Typography(...))` | Colors, fonts | Layout/structure; and **padding / corner-radius / bubble shape** (no token) |
| **Structure** | `ChatTheme(componentFactory = object : ChatComponentFactory { ... })` - ~196 slots, each takes one `params: <Name>Params`; override the **narrowest** slot | The composables that render, their arrangement, padding, radius, chrome | Colors/fonts (that is theming) |
| *(cross-cutting)* **Config + hooks** | `ChatTheme(config = ChatUiConfig(...), channelNameFormatter =, messageAlignmentProvider =, dateFormatter =, reactionResolver =, ...)` | Behavior flags, message alignment, formatting, feature toggles | Visual structure |

Two recurring mis-routings (each is why a screen "looks close" but is still wrong):
- Solving a **padding / corner-radius / bubble-shape** difference with a **theme color**. On Android
  there is no radius/inset token - "the bubble corners are too round", "the composer is too tall",
  "the bubble has too much padding" are all **structure** (override the slot), not theming.
- Solving a **structural** difference (metadata inside the bubble, a bubble tail, a `+` moved outside
  the field) with a **color token**. Structure -> `ChatComponentFactory`, not `StreamDesign.Colors`.

### The bubble-color trap - read before touching bubbles

The chat bubble tokens - `chatBgIncoming` / `chatBgOutgoing`, `chatTextIncoming` / `chatTextOutgoing`,
`chatBorderIncoming` / `chatBorderOutgoing`, `chatBgAttachmentIncoming/Outgoing` - are **derived
`internal val`s** on `StreamDesign.Colors`, computed from `brand` (a `ColorScale`), `accentPrimary`,
and `chrome`. **They are NOT constructor parameters.** You cannot set the outgoing bubble to an
arbitrary color (e.g. WhatsApp green) via `ChatTheme(colors = StreamDesign.Colors(...))`.

Two real paths to recolor a bubble:
1. **Move the `brand` scale / `accentPrimary`** the bubbles derive from - but this cascades to buttons,
   links, and every accent surface, so only when the whole app accent matches the reference.
2. **Override the `MessageBubble` slot** (fill/shape/border) and `MessageContent` / `MessageTextContent`
   (text) - the reliable path for a specific bubble color independent of the app accent.

**Pin the text with the fill - to a fixed color chosen for the FILL, not a theme token.** Left to derive,
the text uses `chatTextOutgoing` (`= brand.s900`), which **inverts with the theme** (`brand.inverted()` in
`defaultDark`), so a fill you pinned to one color keeps flipping its text underneath it: a light pinned
fill reads dark text in light (fine) but near-white in dark (~1.6:1, illegible); a dark/saturated fill
fails the other way. Set the text in the `MessageContent` / `MessageTextContent` override to an explicit
`Color(0xFF...)` with adequate contrast against the pinned fill - the **same value in both modes** (do NOT
pin to white - that fails on a light fill). **Verify outgoing-text contrast in BOTH light and dark** - the
regression only shows in the mode you didn't sample the fill from.

**Recoloring a bubble does not touch its side inset - dropping the avatar does.** The bubble's margin from
the screen edge is not in the color path (`MessageBubble` / `MessageContent` / `MessageTextContent` set only
the fill and the text *inside* the bubble). In `MessageContainer` that margin comes solely from the
`MessageAuthor` slot beside the content column - incoming = the avatar box (`padding(start=spacingMd,
end=spacingXs)` + avatar ~ 56dp), outgoing = `Spacer(width=spacingMd)` (16dp); `MessageSpacer` is empty by
default. So if the reference shows **no avatar** and you override `MessageAuthor` to empty, you delete that
inset too and every bubble goes **flush to the screen edge**. Emit a `Spacer` of the reference-measured
margin there (branch on `isMine`) instead of nothing - do **not** re-add it as horizontal padding inside the
bubble (that shifts the bubble's max-width and fights the row's Start/End alignment). Verify the
bubble-to-edge gap on both sides.

**Sample the brand/accent color EXACTLY, and set the full `brand` scale - not just `accentPrimary`.**
The accent drives many derived tokens (bubbles, buttons, links, ticks), so a *guessed* or slightly-off
accent makes the whole theme read wrong, and setting **only** `accentPrimary` (leaving the `brand`
`ColorScale` at its default) produces a flat, **washed-out** look. Pixel-sample the reference's brand
color (do not eyeball a "green"/"blue") and build a full `StreamDesign.Colors` with a matching `brand =
ColorScale(...)` (s50..s900 stepped around the sampled hue) plus `accentPrimary`, so accented surfaces
are vivid and consistent. Verify the rendered accent hex matches the sampled reference hex.

### Outgoing quoted reply: you must override the quote slot

When the outgoing bubble contains a quoted reply, you MUST override
`MessageQuotedContent` for the outgoing (mine) branch. Do not leave it at the
SDK default. This is the decision that gets missed: the region looks handled
because the main bubble is styled, but the quote is a separate slot with its
own tokens.

Why: the default `QuotedMessage` derives its fill and text from
`chatBgAttachmentOutgoing` and `chatTextOutgoing`, independent of the fill you
pinned on the bubble. Left alone it renders a separate rounded card and the
quote text inverts in dark. It is the bubble-color trap one level down, in a
slot you did not touch.

Fix: in the outgoing (mine) branch, apply the same treatment you gave the main
bubble text. Detect the branch carefully, because the slot's params are
swapped: `params.message` is the quoted message and `params.replyMessage` is
the containing message, so branch on whether `params.replyMessage` is the
current user's message, not `params.message`. Pin the quote author and quote
text to the same fixed ink, draw the quote flush on the bubble fill with no
background card, keep the accent bar. Delegate the incoming branch to the
default. Text-only quotes; do not build attachment-preview handling for a case
you are not seeding.

Verify: on a clean rebuild with the outgoing message seeded as a reply,
confirm in light and dark that the quote ink matches the main text, the quote
sits flush with no card, and incoming quotes are unchanged.

---

## Step 0: Identify the screens (one or more screenshots)

A design reference is usually **several screenshots** of different app screens. Before decomposing,
**classify each screenshot** by its telltale content, map it to the Stream surface + the slot family
that drives it, then run Steps 1-5 for EACH screen. Classify by structure, not by the app's name.

| The screenshot shows... | Screen | Stream surface | Slot family (where the design lives) |
|---|---|---|---|
| A vertical list of conversations (per row: avatar + name + last-message preview + time), a top/workspace bar, a new-chat affordance | **Channel list** | `ChannelsScreen` (e.g. a ChannelsActivity) | `ChannelListHeader` + `ChannelListHeaderLeading/Center/TrailingContent`; `ChannelListItemContent` + `ChannelItemLeading/Center/TrailingContent` |
| One conversation: message rows/bubbles + a header + a composer at the bottom | **Message screen** | `ChannelScreen` (e.g. a ChannelActivity) | `ChannelHeader` + `ChannelHeaderLeading/Center/TrailingContent`; `MessageContainer` / `MessageBubble` / `MessageContent`; `MessageComposer*` |
| A list of threads / "N replies" entries | **Thread list** | `ThreadsScreen` | `ThreadList*` |
| Member/channel details, shared media grid | **Channel info** | channel-info screens | `ChannelInfo*` / `GroupChannelInfo*` |

**The channel-list screen and the message screen have DIFFERENT headers** - the list header is
`ChannelListHeader*` (a workspace/title bar with its own actions), the message header is `ChannelHeader*`
(channel title + presence + actions). They are separate slots on separate screens - decompose and match
each on its own screen; never carry one screen's header to the other. **Match every screen the reference
covers**; if only one screenshot is given, match that one - but never leave a screen the reference shows
sitting at its Stream default.

**Non-chat components: ignore them structurally, but harvest the design language.** A reference may
include screens/components a chat SDK cannot and should not reproduce - a bottom tab/nav bar, a home
feed, a profile or settings screen, onboarding, marketing chrome. Do **not** try to build those into the
Stream chat surfaces; they are the host app's responsibility and out of scope for this skill. But **do
extract the cross-cutting design principles** from them - color palette, typography scale, corner-radius
/ shape language, spacing and density, icon style, elevation/shadows - and apply that language to the
chat screens so Chat looks native to the surrounding app. In short: **reproduce structure only for the
chat screens; derive the design *system* from the whole reference.**

---
---

## Reference Modules (Load Only What You Need)

| Module | Covers | Size |
|---|---|---:|
| [`references/design-matching-step-1-decompose-the-reference-i.md`](references/design-matching-step-1-decompose-the-reference-i.md) | Step 1: Decompose the reference into regions (every time); Step 2: Region -> mechanism map (verified against the SDK source) | 13.5 KB |
| [`references/design-matching-step-2-5-overriding-a-composite-.md`](references/design-matching-step-2-5-overriding-a-composite-.md) | Step 2.5: Overriding a composite slot inherits ALL of its sub-features; Step 3: Grounding (do not guess slot signatures); Step 4: Build the customization | 19.6 KB |
