# design-matching - Step 2: Region -> mechanism map (verified against the SDK source)

Part of [`design-matching.md`](../design-matching.md).

## Step 2: Region -> mechanism map (verified against the SDK source)

Slot names below are the `ViewFactory` methods in `Sources/StreamChatSwiftUI/ViewFactory/ViewFactory.swift`. Each takes a single `<Name>Options` value (fields are in `ViewFactory/Options/*.swift`). Override only what you need; the rest fall back to defaults. **Confirm the exact signature + options fields in the source for the pinned version before using them** - this map is for routing, not verbatim API (see "Grounding" below).

### Header / chrome
| Design region | Slot(s) / token | Docs page (`.../sdk/ios/swiftui`) |
|---|---|---|
| Channel header (title, subtitle, back, trailing) | `makeChannelHeaderViewModifier` | `chat-channel-components/channel-header.md` |
| Bars visibility | `makeChannelBarsVisibilityViewModifier` | overview |
| Chat wallpaper / background | `makeMessageListBackground` | `chat-channel-components/message-list.md` |
| Date separator pill | `makeMessageListDateIndicator`, `makeDateIndicatorView` | `message-components/message-display-options.md` |
| New-messages divider | `makeNewMessagesDividerView` | message-list |
| Scroll-to-bottom / jump-to-unread | `makeScrollToBottomButton`, `makeJumpToUnreadButtonOverlay` | message-list |

### Message row, bubble, metadata
| Design region | Slot(s) / token | Docs page |
|---|---|---|
| Whole message row (restructure layout, e.g. metadata INSIDE bubble, bubble tail) | `makeMessageItemView` (the big hammer) | `swiftui-cookbook/custom-message-list.md` |
| Text bubble content | `makeMessageTextView`, `makeStreamTextView`, `makeEmojiTextView` | message-list |
| Top/author/date row | `makeMessageTopView`, `makeMessageAuthorAndDateView`, `makeLastInGroupHeaderView` | `message-components/message-display-options.md` |
| Timestamp | `makeMessageDateView` | message-display-options |
| **Read / delivery receipts** | `makeMessageReadIndicatorView` | `message-components/read-indicators.md` |
| Deleted / system message | `makeDeletedMessageView`, `makeSystemMessageView` | message-display-options |
| Bubble fill / border colors | theming: `chatBackgroundOutgoing`/`Incoming`, `chatBorderOutgoing`/`Incoming`, `chatBorderOnChatOutgoing`/`Incoming` | `theming.md` |
| Bubble **shape / tail / radius** | structural - override `makeMessageItemView` (no token for a WhatsApp/iMessage tail) | custom-message-list |
| Avatar beside message | `makeUserAvatarView`; toggle via message display options | `message-components/custom-avatar.md` |
| Reactions | `makeMessageReactionView`, `makeBottomReactionsView`, `makeReactionsContentView`, `makeReactionsOverlayView`, `makeReactionsDetailView`, `makeMoreReactionsView` | `message-components/message-reactions.md` |
| Quoted / inline reply, thread summary | `makeQuotedMessageView`, `makeChatQuotedMessageView`, `makeMessageRepliesView`, `makeThreadRepliesDividerView` | `message-components/inline-replies.md`, `message-threads.md` |
| Message actions menu | `makeMessageActionsView`, `makeMoreChannelActionsView` | `message-components/message-display-options.md` |
| Typing indicator | `makeInlineTypingIndicatorView`, `makeSubtitleTypingIndicatorView` | `message-components/typing-indicators.md` |

#### Workplace / Slack message-row archetype (avatar-top, author | status | timestamp header, bottom reactions, thread summary)

Slack / Teams / Discord-style **workplace** chat is **still a components job** (channel list -> message list -> composer - do not drop to custom UI), but the message **row** is a structurally different shape from a messenger bubble, so you override **`makeMessageItemView`** (the big hammer) and reproduce its sub-features (**Step 2.5 applies in full** - read `MessageContainerView` and reuse its sub-views; the most-dropped element is still the incoming avatar + grouping). The canonical workplace row, leading->trailing / top->bottom:

- **No incoming/outgoing split, no bubbles.** Every message renders **identically, left-aligned, full-width**, regardless of sender - do **not** mirror the current user's messages to the right or draw a bubble fill. This is the biggest departure from the messenger archetype: **ignore `isSentByCurrentUser` for layout.**
- **Avatar: rounded-square (not a circle), top-leading**, aligned to the **first text line** - not vertically centered on the whole row. Reuse `factory.makeUserAvatarView` but match the rounded-square shape + measured size.
- **Header line (one row):** **author name** (bold)  |  optional **custom status** (emoji/badge, usually from user extra data)  |  **timestamp** (compact, e.g. "9:41 AM"). This is the `makeMessageTopView` / `makeMessageAuthorAndDateView` content, but workplace shows it on the **first message of each grouped run**, inline with the name. Measure each role's weight separately (name `.semibold`/`.bold`, time light/secondary) per "Weight is its own dimension".
- **Body + attachments** below the header, **indented to align under the name** (not under the avatar). Reuse `factory.makeMessageAttachmentsView` / the SDK text view - the 1/2/3/4+ photo collage is already correct.
- **Reactions row at the BOTTOM** as attached pill chips (emoji + count), left-aligned under the body -> use **`makeBottomReactionsView`**, not the floating top-overlay style. **Configure the emoji in the DATA layer, NOT the view** - see "Reactions are data" below; a hand-rolled type->emoji map in a custom view desyncs from the picker/overlay/detail views.
- **Thread-reply summary** under the message (participant avatars + "N replies" [+ last-reply time]) -> see "Thread-reply summary" below. The default `makeMessageRepliesView` shows only **ONE** participant + a curved connector line, so for the Slack multi-avatar look you build a custom summary. Workplace chat is **thread-first**, so this is first-class, not optional.
- **Grouping:** consecutive messages from the same author in a short window render **compact** - avatar + name + status hidden, body only (Slack shows a hover-timestamp in the gutter). The default row's `showsAllInfo`/grouping drives this - preserve it, don't force full info on every row.

Measure the row exactly like any other region (avatar size + corner radius, header font weights/sizes, body indent, reaction-pill size, vertical rhythm) - "a left-aligned name + text" is not the spec.

**Threads are first-class in workplace apps - wire and match them, don't leave them default-styled.** The reply summary on the row (`makeMessageRepliesView`), the thread screen's divider (`makeThreadRepliesDividerView`), and, if in scope, the **thread list** (`ThreadListView` + its slots - docs `thread-list.md`, `message-components/message-threads.md`) are all part of the workplace design. Decompose and match each; shipping the SDK default thread UI while the rest is themed is the same "known gap" failure the composer usually is.

**The header is custom too** (Slack's is a workspace/channel title + member-count subtitle + trailing actions, often glassy) -> `makeChannelHeaderViewModifier` via `.toolbar` placements (Step 2.5's header rules apply verbatim, including the divider trap and the model-driven title). For a frosted/glass header bar, apply the public `LiquidGlassBorderlessModifier`/`LiquidGlassModifier` to your toolbar background (see the Liquid Glass section).

#### Reactions are DATA (config-driven) - never hard-code emoji in a custom view

**The recurring mistake: building a custom bottom-reactions view with a `["haha": ":joy:", ...]` map in SwiftUI.** It looks fine on the row but the reaction is **not recognized by the picker, the reactions overlay, or the reaction-detail view** - they read a different source, so the data desyncs (you can add a reaction the picker can't show, or a count that doesn't match). **Configure reactions in the DATA layer instead, then let the SDK's views render them consistently** (docs: `message-components/message-reactions.md` - *Customizing the message reactions view*):
- **`Appearance.Images.availableMessagesReactionEmojis: [MessageReactionType: String]`** - maps each reaction type to its emoji; the SDK's `ReactionsIconProvider` reads it **everywhere** (bottom reactions, top overlay, picker). Set it on the `Appearance` you pass to `StreamChat(...)`. Add **every** type you seed/use (custom types like `argentina`/`frog` included).
- **`Appearance.Images.availableEmojis`** - the expanded emoji picker list.
- **`Utils(sortReactions:)`** - reaction ordering.
- Then render reactions: a custom pill view is fine **as long as it READS the emoji from the config** (`@Injected(\.images).availableMessagesReactionEmojis[type]`) rather than hardcoding a map - that's still config-driven (single source), it just changes presentation. Build a custom one when the reference needs it, because the SDK default differs in two details users notice:
  - **The SDK's default bottom reactions HIDES the count when it is exactly `1`; Slack (and many designs) show "1".** If the reference shows a number on a single reaction, the default won't match - render the count **always**. (Reaction types stay alphanumeric - `haha`, `white_check_mark`, `argentina`; the emoji comes from the config map.)
  - **Pill chrome (padding, fill, border, the user's-own-reaction highlight) is part of the spec** - measure and match it; don't ship the SDK default pill and assume it's close.
  - Toggle a reaction from your pill via the message controller (`addReaction`/`deleteReaction`) - data layer, stays in sync.

#### Thread-reply summary (multi-avatar, Slack style)

The default `makeMessageRepliesView` renders **only `message.threadParticipants.first`** (one avatar) plus a curved connector line, indented for a bubble row - so a workplace summary that should show **several** participant avatars looks wrong and misaligned. Build a custom summary: `message.threadParticipants` carries **all** participants (verified - a 12-reply thread returns its 7 distinct repliers), so render up to ~5 overlapping rounded-square avatars + "N replies" (+ optional last-reply time), with **no connector line**, aligned under the body (not double-indented). Open the thread the same way the default does - post the SDK's navigation notification (the `ChatChannelViewModel` observes it):
```swift
NotificationCenter.default.post(
    name: Notification.Name("threadMessageNavigationNotification"),   // MessageRepliesConstants is internal - replicate the literal
    object: nil,
    userInfo: ["threadMessageParentId": message.messageId]
)
```
(Confirm the notification name/keys in the pinned source before relying on them.)

#### Reactions overlay - re-implement only when the user explicitly asks

The long-press **reactions overlay** (`makeReactionsOverlayView(options: ReactionsOverlayViewOptions)`) snapshots the whole screen, blurs it, floats the message big, and shows the reaction picker + actions menu - a messenger idiom that can feel heavy/wrong for a **workplace/Slack or livestream** surface (where a small inline reaction picker or an action sheet fits better). It's fully overridable (docs: *Customizing the reactions overlay view*) - `ReactionsOverlayViewOptions` carries `channel`, `currentSnapshot`, `messageDisplayInfo`, `onBackgroundTap`, `onActionExecuted`. **This is an opinionated, sizeable change, so build it only when the user explicitly asks for it** - otherwise keep the SDK default; don't replace it proactively.

When you DO build it, **prefer a modal bottom SHEET with a medium detent over an inline popover** for workplace/Slack (this is the idiomatic shape - confirmed against the reference). The overlay slot just hosts it: return `Color.clear.sheet(isPresented:) { SheetContent().presentationDetents([.medium, .large]).presentationDragIndicator(.visible) }`, and call `onBackgroundTap()` in the sheet's `onDismiss`. The sheet content (matching Slack):
- a **quick-reactions row** - emoji from `availableMessagesReactionEmojis` in **CIRCLES** (Slack uses circles, not rounded squares), highlighting the user's own. Use **FIXED-size circles with real spacing inside a horizontal `ScrollView`** (`ScrollView(.horizontal) { HStack(spacing: 12) { ... }.padding(.horizontal, 16) }`), **not** `.frame(maxWidth: .infinity)` stretch-to-fill - stretching makes the circles touch with no gaps and overflow the edges (the "no paddings" bug), and a scroll view lets the row hold more reactions than fit (the "needs scrolling" expectation). Note the scrolling row must break out of any parent horizontal padding (pad the sections individually, not the whole VStack);
- a row of **big action tiles** (Reply / Forward / Save) - rounded rects, icon over label;
- an **action list** (Mark Unread, Remind Me, Copy Link, Copy Message, More Actions...) with leading icons + a trailing chevron/badge, grouped with dividers.
- **Use a VISIBLY gray fill** for the circles/tiles (`systemGray6`/`systemGray5`) - `secondarySystemBackground` on a white sheet is nearly invisible and reads as "missing background." Give the sheet itself a solid background (`.background(Color(uiColor: .systemBackground))`).
Wire what maps cleanly to Stream (reaction -> message controller toggle; Reply -> open thread via the navigation notification; Copy -> `UIPasteboard`); the Slack-specific rows (Forward/Save/Remind Me) are visual unless you implement them - say which are wired.
**Don't just drop `makeReactionsContentView` into the overlay** - it crams *all* configured reactions into a plain bar and reads as unfinished ("definitely not good").

#### Composer leading `+`: inside the field pill vs. outside (a detail users catch)

The SDK renders the leading `+` (`makeLeadingComposerView`) as a button **outside** the input field; with `LiquidGlassStyles` it also gets a **glass circle**. Slack's `+` is a **bare glyph INSIDE one unified pill** (`+ | text | mic`). You can get the `+` truly inside **without** a from-scratch composer - reuse the SDK's input view under your own glass pill (verified, the right pattern):

1. **The field's glass is applied INSIDE `ComposerInputView`** (`makeComposerInputViewModifier`), so an `HStack { +; ComposerInputView }` would leave the `+` *outside* that glass. So **drop the field's internal glass**: in your `Styles`, `makeComposerInputViewModifier` -> `EmptyViewModifier`.
2. **Override `makeComposerInputView`** to return `HStack { plusButton; ComposerInputView(factory: self, <map every ComposerInputViewOptions field>) }` and apply **your** glass pill (`LiquidGlassModifier(shape: .roundedRect(tokens.radius3xl), isInteractive: true)`) to the whole HStack -> `+` and field share one pill. Reusing `ComposerInputView` verbatim keeps text entry, send/voice, edit/quote banners, attachment previews, and drafts working.
3. **The `+` needs the attachment-picker state, which is only handed to `makeLeadingComposerView`.** So **capture it there**: `makeLeadingComposerView` does `self.capturedPickerState = options.state; return EmptyView()` (the leading slot is built before the input slot in `MessageComposerView`, so it's set in time). Your inside-`+` opens the picker with `capturedPickerState?.wrappedValue = .expanded(.media)`. (One composer at a time -> a single captured binding on the factory is fine.)

This reuses the SDK composer (no `makeMessageComposerViewType` rewrite, no dropped features). Prefer it over a full custom composer; reach for `makeMessageComposerViewType` only if you must also change the composer's *reported height* (e.g. to shrink the floating bottom-inset gap), since that height is set by `MessageComposerView` itself.

**Two details to get right (users catch both):**
- **Center the `+`, don't let it sink.** The SDK composer HStack is `alignment: .bottom`, so a side button drops to the bottom of the field. In your wrapper use `HStack(alignment: .center)` (and frame the `+` to a fixed size, e.g. 40x40) so it centers on the field - verify it's not bottom-aligned.
- **The `+` has a CIRCLE, but it lives INSIDE the ONE composer pill - it is NOT a separate glass shape.** Apply a single glass modifier to the **whole** `HStack { plus; ComposerInputView }`, and give the `+` a plain **circular background inside** it. **Do NOT give the `+` its own `.glassEffect`/`LiquidGlassModifier` and do NOT use a `GlassEffectContainer`** to "merge" two glass shapes - that renders the `+` as a *separate* glass circle with the page background showing through the gap to the field (the "+ is outside the input / white view between them" bug). One pill, one glass modifier, a circle drawn inside it.
- **`LiquidGlassModifier` draws a 1pt BORDER (`colors.buttonSecondaryBorder`); use `LiquidGlassBorderlessModifier` when the reference has no hard outline.** A visible hairline around the pill that the design doesn't have is this stroke - switch to the borderless variant (same glass, no stroke). (The SDK ships both.)
- **SAMPLE the small colors - don't assume.** The `+`-circle fill is a recurring miss: the reference's was a **subtle gray** (`~#F3F3F3`, `systemGray6`), not pure white and not a raised/shadowed button. `sips`/PIL-sample the circle, the pill fill, and the border off the reference and match the measured values rather than reaching for white.

#### Composer gap (floating composer)

With the floating composer (`LiquidGlassStyles` / `.floating`), `ChatChannelView` reserves a bottom inset below the last message (~ the composer's measured height + bottom safe area) so content clears the floating pill - which reads as an **oversized empty gap**. **This is the CHANNEL SCREEN's inset, not the composer's, so a custom composer (even `makeMessageComposerViewType`) does NOT fix it** - the inset comes from `FloatingComposerHeightPreferenceKey`, which is **internal** (you can't override it). The honest options:
- **Accept it** (it's the floating composer's reserved space) and tune `utils.composerConfig.inputViewMinHeight` down a little.
- **Switch to a docked composer** (`composerPlacement = .docked`, transparent bar via `makeComposerViewModifier`, divider neutralized) - content sits directly above the pill, **no gap**. The trade-off is no "content scrolls under the pill" effect. If the reference's gap is tight, docked is usually the closer match despite being docked.
- A fully custom **channel screen** (not just the composer) that manages its own inset - a much bigger lift; rarely worth it.
Decide against the reference and tell the user the trade-off; don't silently leave a large gap or silently swap floating<->docked.
