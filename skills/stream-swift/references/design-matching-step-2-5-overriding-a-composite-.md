# design-matching - Step 2.5: Overriding a composite slot inherits ALL of its sub-features

Part of [`design-matching.md`](../design-matching.md).

## Step 2.5: Overriding a composite slot inherits ALL of its sub-features

The high-level slots - `makeMessageItemView`, `makeChannelHeaderViewModifier`, `makeMessageComposerViewType`, `makeChannelListItem` - each render **many** sub-features internally. When you override one, every sub-feature the default drew **disappears unless you reproduce it.** A custom view that handles only the case in front of you (one outgoing image bubble) silently drops avatars, grouping, reactions, replies, and status - and a near-empty test channel hides the loss until the user spots it.

**Rule:** before overriding a composite slot, open the default view it returns in the pinned source, read its `body`, and **enumerate every sub-view and every conditional branch**. For each one, decide: reproduce it (reusing the SDK's own sub-view) or consciously drop it - and if you drop it, say so to the user. Prefer the **narrowest slot** that achieves the change; reach for the big hammer only when a structural change truly needs it (metadata inside the bubble, a bubble tail), and even then compose the SDK's sub-views rather than rebuild them from scratch.

**`makeMessageItemView` (default `MessageContainerView`) carries the following - verify each against the pinned source, do not assume this list is complete:**
- Author **avatar** beside incoming messages, including the grouping opacity (only the last-in-group / first message shows it) - *the most commonly dropped element*
- **Message grouping**: consecutive messages from the same author are spaced tighter; `showsAllInfo` drives whether the avatar + metadata + date show
- Reactions (top overlay **and** bottom), the long-press -> **message-actions** menu, the reactions-overlay preview
- Quoted / inline reply view, thread-reply summary
- Delivery/read status + timestamp (or author+date row), the **send-failure indicator**
- **System** and **deleted** message rendering (don't draw these as normal bubbles)
- Text + attachments (reuse `factory.makeMessageAttachmentsView` or `MessageView` for the photo collage - it is already correct)

Reuse the SDK sub-views inside your custom row instead of reinventing them: `factory.makeUserAvatarView`, `factory.makeMessageAttachmentsView`, `factory.makeMessageReactionView` / `makeBottomReactionsView`, `factory.makeMessageRepliesView`, `factory.makeMessageReadIndicatorView`.

**The navigation header (`makeChannelHeaderViewModifier`) is finicky - and the obvious fix is a trap. Budget for it.**

**First, the trap (verified in source - do not repeat this mistake).** `ChatChannelView` applies your header modifier to a **zero-height `Divider().opacity(0)` placed *between* the message list and the composer** - not to the whole screen (read `ChatChannelView.swift`: the modifier sits on that divider inside the `VStack { messageList; Divider().modifier(headerModifier); composer }`). Consequences:
- Rendering your header inside the modifier via `.safeAreaInset(edge: .top)` or a `VStack { header; content }` puts it **at the bottom, just above the composer** - because "top of that divider" is near the bottom of the screen. This is the #1 header failure.
- The reason the **default** header works is that it uses `.toolbar { ToolbarItem(.principal/.navigationBarTrailing) { ... } }`. **Toolbar content attaches to the navigation bar at the top of the screen regardless of where the modifier sits.** That is the *only* in-modifier mechanism that reaches the top.

**So, to customize the header, do ONE of these - never a `safeAreaInset`/`VStack` inside the modifier:**
1. **Preferred - `.toolbar` inside the modifier.** Provide your own `ToolbarItem`s plus `.toolbarBackground(<color>, for: .navigationBar)` + `.toolbarBackground(.visible, for: .navigationBar)`, and `.navigationBarBackButtonHidden(true)` if you supply your own back button. **Layout that actually works for an avatar + two-line title (verified):** put the **back button alone** in `.navigationBarLeading`, and the **avatar + title/subtitle VStack in `.principal`** with `.frame(maxWidth: .infinity, alignment: .leading)` + a trailing `Spacer`. Do **not** cram back + avatar + title into one `.navigationBarLeading`/`.topBarLeading` item - that region is width-constrained, so the flexible title Text gets compressed to **zero width and renders blank** (a real trap; the back+avatar show but the name vanishes). The default `ChannelTitleView` is the fidelity baseline for fonts/sizes.
   - **Glassy designs: iOS 26 auto-glasses toolbar BUTTONS/groups (the back button, a trailing icon group) into glass capsules - but NOT a custom `.principal` view.** So a glassy Slack-style title (`#` + title + member-count in a glass pill) renders as a *plain* view unless you wrap it yourself: pad the principal content and apply a glass modifier (`LiquidGlassBorderlessModifier(shape: .roundedRect(tokens.radius3xl))`) with `.toolbarBackground(.hidden, for: .navigationBar)` so only your pills float. Don't assume the principal inherits the toolbar's glass - it doesn't.
   - **Apply the glass to the COMPACT title content, then push it with a `Spacer` - do NOT apply it after `.frame(maxWidth: .infinity)`.** If you glass a full-width principal, the frosted glass spans the **entire nav bar** and reads as an **opaque bar** - the message content no longer shows behind it (the "not transparent anymore" bug). Instead: `HStack { titleContent.fixedSize().padding().modifier(glass); Spacer(minLength: 0) }.frame(maxWidth: .infinity)`. The glass hugs the title; the transparent `Spacer` gap lets the list scroll visibly behind the nav bar (the point of a floating glass header). `.fixedSize()` keeps the flexible title from collapsing.
   - **To make content scroll BEHIND the floating header, set a transparent `UINavigationBarAppearance` - and DON'T touch the message list's safe area.** A transparent bar (`configureWithTransparentBackground()` on `standard`/`scrollEdge`/`compact`, set once at launch) is enough: the SDK's message-list `ScrollView` already scrolls under the nav bar, so with the bar transparent the content is sharply visible behind the glass pills. Do this via `UINavigationBarAppearance` because `.toolbarBackground(.hidden)` inside the header modifier sits on the SDK's zero-height divider and doesn't reliably reach the bar. **Do NOT also apply `.ignoresSafeArea(.container, edges: .top)` to the message list (e.g. via `makeMessageListContainerModifier`)** - it's unnecessary AND it renders a **full-screen white scrim** over the whole list (verified: body ink jumps from ~28 to ~233), washing everything out. The transparent appearance alone gives content-behind-the-bar *without* the scrim.
2. **Only if the target header is genuinely taller than a nav bar can hold** (large avatar + multi-line + extra rows): hide the bar (`.toolbar(.hidden, for: .navigationBar)`) **and provide the header through a custom channel destination** so it works on the real navigation path - i.e. override `makeChannelDestination` (or wrap `ChatChannelView` in your own container that draws a top header and hides the bar). Do **not** fake it by rendering a header in the app's root view for one hard-coded channel - that only covers a directly-opened channel and leaves the normal *channel-list -> push* flow with **no header at all** (a real regression that an open-channel-directly scaffold hides).

Either way, match the target's header **height, title font size/weight, subtitle, and avatar size**, and **verify on the real push path** (open the channel list and navigate in), not only on a direct-open scaffold - the header is exactly what a direct-open scaffold fails to exercise.

**Header content MUST be model-driven - never hardcode the reference's literal title/subtitle.** The title is **one specific channel's** name in the screenshot, but your header renders for **every** channel; if you hardcode it (or fall back to a fixed string like the current user's name / the demo title), **every channel shows that same wrong title** (the exact bug a user will catch by opening a different chat). Drive it from the model:
- **Title:** `utils.channelNameFormatter.format(channel: channel, forCurrentUserId: chatClient.currentUserId)` - the SAME formatter the SDK's default header AND channel list use. Don't hand-roll the title in your header alone; if it's wrong, it's wrong in both places, so fix it at the formatter. **Never** fall back to a hardcoded literal.
- **The blank-name trap (`DefaultChatChannelNamer` returns `nil`).** The default namer resolves a name ONLY from the **top-level `channel.name`** OR, for **DM channels** (auto-generated id), the member names; for a channel with a **custom id that is not a DM and whose name lives in `custom`/extra data**, it returns `nil` -> **blank in BOTH the list and the header**. Many backends store the channel name under `custom` (top-level `channel.name` stays nil), so this hits often. **Fix via the SDK's hook, once, for both surfaces:** set `utils.channelNameFormatter` to a custom `ChannelNameFormatter` that reads the custom name then defers to the default, and pass that `Utils` to `StreamChat(...)`:
  ```swift
  final class CustomNameFormatter: ChannelNameFormatter {
      private let def = DefaultChannelNameFormatter()
      func format(channel: ChatChannel, forCurrentUserId currentUserId: UserId?) -> String? {
          if let n = channel.name, !n.isEmpty { return n }
          if case let .string(n)? = channel.extraData["name"], !n.isEmpty { return n }   // name stored in custom
          if let n = def.format(channel: channel, forCurrentUserId: currentUserId), !n.isEmpty { return n }
          // The default returns nil for a NON-DM channel (custom id) with no name even
          // when it has members -> derive member names so it doesn't render blank:
          let others = channel.lastActiveMembers.filter { $0.id != currentUserId }
              .compactMap { $0.name ?? $0.id }.sorted()
          guard !others.isEmpty else { return channel.lastActiveMembers.first { $0.id == currentUserId }?.name }
          switch others.count {
          case 1:  return others[0]
          case 2:  return "\(others[0]) and \(others[1])"
          default: return others.prefix(2).joined(separator: ", ") + " and \(others.count - 2) more"
          }
      }
  }
  // utils.channelNameFormatter = CustomNameFormatter()
  ```
  **Do NOT just defer to `DefaultChannelNameFormatter` for the no-name case** - its member-derivation only runs for **DM channels** (`isDirectMessageChannel` = auto-generated id); a no-name channel with a **custom id** + members returns `nil` -> blank, so reproduce the member-name derivation yourself (above). Then the header just calls `utils.channelNameFormatter.format(...)` - no per-header fallback - and the channel list shows the same names. (Setting top-level `channel.name` from the CLI may not work - this app keeps `name` under `custom` - so the formatter hook is the reliable fix.)
- **Subtitle:** `channel.onlineInfoText(currentUserId:)` for the general case; only special-case a label like "Message yourself" via a **model condition** (e.g. `channel.name == currentUser.name`), never an unconditional constant.
- **Verify on a second, different channel** (open a DM in the scaffold): the title must change to that channel's name. A note on scaffolds: a raw `channelController(for:)` may not have member names loaded immediately, so the derived name can be briefly blank - the member fallback above and the real list->push path (channel already loaded) both resolve it.

---

## Step 3: Grounding (do not guess slot signatures)

Per [`RULES.md`](../RULES.md) "Docs discipline": most of these ~100 slots are **not** individually documented. The authoritative reference is the SDK source for the pinned version - one file lists every slot, another shows every default:

**WARN: Pick the checkout that matches the project's pinned version - never blind `head -1`.** Multiple Xcode projects on the machine each have their own DerivedData, and a *sibling* project can hold a **different version** of the same Stream package. `find ... | head -1` routinely returns the wrong one, and the API differs across versions (e.g. 5.5.x splits styling into a `Styles` protocol with Options-based slots and an Appearance/ColorPalette in `StreamChatCommonUI`; older trees put `ViewFactory.swift`/`ColorPalette.swift` at the package root with non-Options slots and `makeMessageViewModifier` on the factory). Reading the wrong tree wastes a build cycle and produces code that will not compile. So: read `Package.resolved` for the pinned version, then **verify every candidate checkout with `git describe` and use the matching one** - and prefer the checkout under *this* project's own DerivedData (or a custom `-derivedDataPath` you control).

```bash
# pinned version (source of truth)
VER=$(grep -A4 stream-chat-swiftui */*.xcodeproj/project.xcworkspace/xcshareddata/swiftpm/Package.resolved \
      Package.resolved 2>/dev/null | grep -m1 version | grep -oE '[0-9]+\.[0-9]+\.[0-9]+'); echo "pinned: $VER"
# every candidate checkout, with its actual tag - pick the one whose tag == $VER
for d in $(find ~/Library/Developer/Xcode/DerivedData /tmp -type d -path "*checkouts/stream-chat-swiftui" 2>/dev/null); do
  echo "$(git -C "$d" describe --tags 2>/dev/null)  ->  $d"
done
CO="<the matching checkout>/Sources/StreamChatSwiftUI"   # then verify it has the expected layout:
ls "$CO/ViewFactory" 2>/dev/null && echo "Options-based (5.5.x+ style)" || echo "older root-level layout"
grep -nE "func make[A-Za-z]+\(" "$CO/ViewFactory/ViewFactory.swift"          # every slot
sed -n '1,60p' "$CO/ViewFactory/Options/MessageViewFactoryOptions.swift"     # an Options struct's fields
grep -rn "func makeMessageReadIndicatorView" "$CO/ViewFactory/DefaultViewFactory.swift"  # what a slot renders by default
```

If the source you are reading disagrees with the live docs about whether a slot/token exists (`chatBackgroundOutgoing` vs `messageCurrentUserBackground`, `Styles`/`RegularStyles` present or not, slots taking `options:` vs positional args), that is the tell you are on the **wrong version** - re-check `git describe` before writing code, and remember the **build's own checkout is authoritative** over any other tree you happened to read.

Read the **default view** a slot returns (e.g. `LeadingComposerView`, `MessageReadIndicatorView`, the message container) before overriding - it shows what you are replacing and what its options carry. For placement changes (metadata inside the bubble, a bubble tail), the per-element slots are not enough; override `makeMessageItemView` and rebuild the row, reusing the SDK's sub-views where you can. Cross-check the version against `Package.resolved`; say where you found anything source-derived rather than presenting it as documented.

## Step 4: Build the factory

Conform one class to `ViewFactory` - it **must** declare **both** `@Injected(\.chatClient) var chatClient` **and** `var styles = ...` (both are required members with no default for a custom conformer; only `DefaultViewFactory` gets `styles` for free, so omitting `var styles` fails to compile - use `RegularStyles()` for the stock look, or your own `Styles` / `LiquidGlassStyles()`). Override every slot the decomposition flagged, and pass it to `ChatChannelListView(viewFactory:)` so it propagates to the pushed message screen. Wire all three axes:
- **theming** -> build an `Appearance` (recent versions: `Appearance().colorPalette.<token>` from `StreamChatCommonUI`, re-exported by `StreamChatSwiftUI`) and pass it to `StreamChat(chatClient:appearance:)`. (`Appearance` is `@MainActor` - build it at launch / on the main actor; configuring it off-main is a Swift 6 concurrency error - see [`RULES.md`](../RULES.md).)
- **`Styles`** -> if any region flagged a padding/inset/corner-radius/container-chrome difference, conform a class to `Styles` (you cannot subclass `RegularStyles` - it is not `open`), implement the relevant `make...ViewModifier`, **re-supply RegularStyles' non-defaulted chrome** (composer background, input/button/scroll/suggestions modifiers - see the WARN: box; skipping this is what leaves the composer white), and set `var styles = MyStyles()` on the factory.
- **structure** -> the overridden `ViewFactory` slots.

Pass the factory to `ChatChannelListView(viewFactory:)` for the real entry point - do **not** ship a root that opens one channel directly (that is a verification scaffold only; see Step 5).
