# design-matching - Spacing scale

Part of [`design-matching.md`](../design-matching.md).

### Spacing scale

Use consistent literal values for spacing and radius that match your measurements - 8, 12, 16, 24 lp are a common scale. Read the SDK's own paddings inside its widgets before adding your own, so you don't double-pad - e.g. `StreamMessageComposer` already applies its own inset around the leading/input/trailing row (read the exact value from the pinned source - don't assume a token or a round number like `8`/`16`), and factor that into your outer margins.

### Region checklist (walk all of these)

**Channel list screen** (if in scope)
- [ ] List header (title, search, buttons) | list item layout | avatar | swipe actions | empty/loading/error state | background

**Message screen - chrome**
- [ ] Navigation header: title, subtitle, back affordance, trailing avatar/buttons
- [ ] Chat background / wallpaper
- [ ] Date separators (the "Thu, Mar 12" pill) and the new-messages divider
- [ ] Scroll-to-bottom / jump-to-unread overlays

**Message screen - the message itself**

> **A one-sided reference is not a global rule - don't globalize the single frame you were given.** A messenger screenshot usually shows only the viewer's **own** (right-aligned) messages; that does **not** mean every message is right-aligned. Keep the messenger default (own = right / other = left - the SDK does this automatically; don't override it to match a one-sided reference) and **seed an incoming message to confirm both sides**. Same for content: a reference showing only image messages doesn't mean text messages lose their timestamp. For anything the reference doesn't show, follow the platform convention.

- [ ] **Layout style: bubbles (messenger) vs flat left-aligned rows (workplace).** Decides everything below - bubbles -> restyle via `StreamTheme.messageItemTheme` (bubble/text/attachment sub-styles) and, when needed, replace `messageItem` via the component-builder factory; flat workplace rows (avatar-top, header line, bottom reactions, thread summary, no in/out split) -> build the workplace archetype (see the section below).
- [ ] Bubble: fill color, border, corner radius, **tail/beak shape**, max width, alignment
- [ ] Bubble grouping (consecutive messages, who shows an avatar) - grouping is exposed inside a custom `messageItem` via `StreamMessageLayout.of(context)` (re-exported unprefixed by `stream_chat_flutter`; returns a `StreamMessageLayoutData`), which carries alignment + placement info the default row uses.
- [ ] **Metadata placement**: where do the timestamp and the delivery/read receipts sit - below the bubble (Stream default) or **inside it, bottom-trailing**? This is structural.
- [ ] Read/delivery indicator glyphs (single/double tick, color)
- [ ] Avatars next to messages (shown? side? shape?)
- [ ] Reactions (style, position - overlay vs. attached)
- [ ] Quoted / inline replies, thread reply summary
- [ ] Long-press message actions menu
- [ ] Any per-message affordances (e.g. a floating forward/reply arrow beside a bubble)

**Message screen - attachments**
- [ ] Image/photo grid (1/2/3/4+ grouped collage with "+N" is **already the Stream default** - do not rebuild it, only restyle if needed)
- [ ] Video, file, giphy, link, voice-recording, poll, custom attachments - customized via the per-type attachment component slots (`videoAttachment`, `fileAttachment`, ...) globally, or `attachmentBuilders` on a `messageBuilder` per-message
- [ ] The full-screen media viewer / gallery

**Composer** (almost always differs from default - inspect closely)
- [ ] Leading button(s) - e.g. a `+` attachment button on the left
- [ ] The input field container and the text input
- [ ] Icons *inside* the field, trailing edge - e.g. a sticker/emoji glyph
- [ ] Buttons to the *right* of the field - e.g. camera + microphone
- [ ] Send button glyph/placement; voice-record vs. send swap
- [ ] Attachment picker sheet (inline in Flutter - not a separate modal), command/slash suggestions, edit/quote states

**Cross-cutting**
- [ ] Fonts (`Theme.of(context).textTheme` + your custom `fontFamily` on `MaterialApp.theme`), accent color, icon set
- [ ] Light/dark behavior - toggle and verify

State the result as a task list with **measured numbers in the target column** - "40 lp, `#0E7A5F`, w600", never "smaller, darker green, bolder" (adjective field notes are why regions get re-measured twice): `Region -> default vs. target -> mechanism (theming token / widget builder / widget replacement / already-default / source-dive needed)`. Implement **all** differing regions, not just the cheap theming ones.

---

## Step 2: Region -> mechanism map (verified against the pinned SDK source)

The full region -> mechanism tables live in the **Reference half** of this file (below the `# Reference` divider). They route each design region to the slot / theme token / prop that reaches it, with the traps annotated per row. **Before implementing a region, open its section - Grep this file for the exact heading below and Read that section.** Do not implement a region from this index alone, and do not implement it from memory. **The general SDK docs are NOT a substitute** - the per-region traps live only here, and consulting the general docs *instead* reproduces exactly the misses these sections exist to prevent. Consultation is auditable: the Step-5 table records, per region, **which `##` section you consulted** - no consulted section = UNVERIFIED, no matter how it looks.

| Region you're implementing | Grep for | Covers |
|---|---|---|
| Header, wallpaper, date separators, scroll-to-bottom | `## Header / chrome` | `AppBar` strategy, `messageListViewTheme` background/wallpaper, list-frame builders, the model-driven title trap |
| Message row: bubble, text, metadata, receipts, avatar, grouping | `## Message row, bubble, metadata` | `messageItemTheme` sub-styles, `messageContent`/`messageHeader`/`messageFooter` slots, metadata **placement** (the three-slot combo), read/delivery model |
| Flat workplace row (no bubbles, avatar-top, left-aligned) | `## Flat workplace message-row archetype` | The canonical avatar-top workplace row and how to build it without dropping sub-features |
| Attachments: albums, video, files, link previews | `## Attachments` | Default-first builder pipeline, per-type overrides, the collage reuse rule |
| Composer: buttons, field, placeholder, send/mic swap | `## Composer (inspect every sub-slot - it usually differs)` | Every `messageComposer*` sub-slot, stock defaults, the per-slot checklist - the region most often wrong |
| Channel list: tile, badges, previews | `## Channel list` | `channelListItemTheme`, `itemBuilder`, trailing timestamp/unread badge |
| Theme token lookup | `## Theme tokens worth knowing` | The two-layer theming surface: which object owns which token |
| Overriding `messageItem` / `messageBuilder` / composer wholesale | `## Composite-override inventory` | What the default row/composer render internally, the three behavior buckets, `fromProps`, public sub-widgets to reuse |
| Confirming any signature / finding an unlisted slot | `## Grounding greps` | Per-slot source greps + the code-gen and barrel-export caveats |

These tables are a **curated routing map, NOT a complete inventory** - a region/slot/token that isn't listed means *not documented in this skill*, never *unsupported*: grep the authoritative source (Step 3) before concluding a customization is impossible or hand-rolling it.

---

## Step 2.5: Overriding a composite widget inherits ALL of its sub-features

The high-level slots - `messageBuilder` (whole message row), a wholesale composer replacement, `itemBuilder` on the channel list - each render **many** sub-features internally. When you override one, every sub-feature the default drew **disappears unless you reproduce it**: a custom row that handles only the case in front of you silently drops avatars, grouping, reactions, replies, and status - and a near-empty test channel hides the loss until the user spots it.

**Rule:** before overriding a composite slot, open the default widget in the pinned source, read its `build()`, and enumerate every sub-view; for each, reproduce it (reusing the SDK's own public sub-widgets - `StreamMessageItem.fromProps(props: defaultProps.copyWith(...))` keeps every internal default while you restyle) or consciously drop it and **tell the user**. Prefer the **narrowest slot** that achieves the change; keep the default widget restyled via theme whenever it can reach the design. The full anatomy - what `DefaultStreamMessageItem` composes, which interactions are SDK-internal vs must-forward vs app-owned wiring, and the reusable public sub-widgets - is in the Reference half: Grep `## Composite-override inventory`. Read it before touching any composite slot.

---

## Step 3: Grounding (do not guess widget signatures)

Per [`RULES.md`](../RULES.md) "Never declare an API missing without evidence": confirm every builder / theme prop against the pinned SDK before use. Small releases can add or rename slots.

**First, resolve the two source roots - don't hardcode or guess a version.** You need the `lib/src` root of two *different* packages: **`stream_chat_flutter`** (the pre-built UI - widgets, themes, chat factory extensions) and **`stream_core_flutter`** (the `StreamTheme` foundations + the component factory). `stream_core_flutter` is pulled in **transitively** by `stream_chat_flutter` - integrators never add it to `pubspec.yaml`, and its version (its own `0.x` line) is unrelated to the chat version (`10.x`), so never reuse one version for the other. Resolve each package's on-disk root from the project's **resolved package graph**: `.dart_tool/package_config.json` maps every package (transitive ones included) to its `rootUri` - read the entry for each package name and take its root. If `.dart_tool/` isn't there yet, run `flutter pub get` first, or fall back to the per-package `version:` in `pubspec.lock` and the matching pub-cache folder. Point `CHAT` and `CORE` at the two resulting `.../lib/src` paths. Don't confuse either with **`stream_chat_flutter_core`** - the headless controllers used only on the custom-UI path; three similarly-named packages.

With the roots resolved: the per-slot grep commands (every theme slot, every component-builder slot, every composer sub-slot Props type) are in the Reference half - Grep `## Grounding greps`. Read that section **before concluding any field, slot, or `copyWith` is missing** - it also carries the two caveats that cause false "doesn't exist" conclusions (much of the API is code-generated into `*.g.dart` part files, and a widget present in `src/` may not be barrel-exported). Then read the **default widget** a slot returns before overriding it - for the message row that's `DefaultStreamMessageItem` in `message_widget/stream_message_item.dart` (+ `message_widget/components/`); for the composer, each `Default*` in `components/message_composer/*.dart`.

**Live docs (fetch when in doubt):** the "Theming", "Component factory", "Message list", "Message composer", "Channel list widget" and "Reactions" rows in [`docs-map.md`](../docs-map.md).

---

## Step 4: Build the customized widgets

Assemble the customizations in the app's existing structure - **do not restructure navigation** (per [`RULES.md`](../RULES.md) "Project ownership").

**Fix at the lowest altitude that works - and match the size of the change to the size of the problem.**
- **Disambiguate an ambiguous design term BEFORE acting.** "Padding" can mean inner frame *or* outer margin; "start/end" is ambiguous too. Ask which is meant, or measure **all** candidate interpretations and show which is actually off - don't spend a structural change on an assumed reading.
- **Exhaust theme/builder levers before replacing an SDK subsystem.** Check every relevant knob (`bubble.padding`, `attachment.padding`, `text.padding`, the component builders) and read the subsystem's source to find where a value comes from, before concluding "no lever exists".
- **Surface a subsystem-replacement tradeoff BEFORE doing it.** Swapping an SDK subsystem (media gallery, composer field, reactions overlay) for a cosmetic gain loses real functionality (N-image layouts, video/file/upload states; or drafts/mentions/commands/voice) - state the cost and get a yes first.
- **A cosmetic complaint is a restyle, not a feature removal.** When a region "looks wrong" (the date pill, receipts), change how it *looks* (shape, color, weight, radius); remove/disable an SDK feature only when the developer explicitly asks or the reference genuinely lacks it.

Assemble each change at its entry point - the two axes from the top of this doc:

- **Theming (Axis 1)** -> set foundation tokens and message-row/leaf styling (bubble shape/color/padding, text, reactions, avatar) on the `StreamTheme` extension, and build a `StreamChatThemeData(...)` for the chat composite-widget slots passed to `StreamChat(themeData:)`. Recolor the Stream UI via `StreamTheme(colorScheme: StreamColorScheme.fromSeed(brand: ...))` (or `StreamColorScheme.light().copyWith(...)`) on `theme.extensions`, with the dark variant on `darkTheme.extensions`. Verify each theme entry exists in the pinned version. Padding/insets/radius are theme values here (`bubble.padding`, `text.padding`, `attachment.padding`, `quotedMessageTheme.shape`, ...) - only fall back to a builder or a widget wrap where no token exists.
- **Widget replacement (Axis 2)** -> register component-builder overrides through the factory: **globally** on `StreamChat(componentBuilders: StreamComponentBuilders(extensions: streamChatComponentBuilders(...)))`, or **scoped** to a subtree with `StreamComponentFactory` - and use the **per-widget** builders/configs (`messageBuilder`, `itemBuilder`, `builders`, `config`) directly on the parent widget where they're used. Pick the scope per Step 2's mechanism map. If a per-widget builder is reused in several places, hoist it to a top-level function or a `mixin`.

For custom bubbles/rows, define the `messageBuilder` in the channel page's `build`, not inline in the widget tree - hoisting keeps grouping/context-computation logic testable.

Wire the factory into the app's real entry point - do **not** ship a root that opens one channel directly (that is a verification scaffold only; see Step 5).

---
