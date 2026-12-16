# Sendbird -> Stream Chat iOS migration

A generic, repeatable procedure for migrating an **iOS app** (Swift / SwiftUI / UIKit)
from the **Sendbird Chat SDK** to **Stream Chat**. It is written to work on *any*
Sendbird project regardless of how the SDK was integrated - behind a service/wrapper,
directly in views, via a coordinator/singleton, or as spaghetti. Do **not** assume a
specific symbol exists (no "find `ChatService`"); instead **detect the shape** of the
integration and re-implement it in place.

Golden rule: **change as little application code as possible.** Preserve the app's
architecture, navigation, and public types. Swap what's *inside* the SDK touchpoints,
not the touchpoints themselves.

---

## 0. Detect the integration shape (do this first)

Before changing anything, map the existing Sendbird footprint:

```bash
# Which Sendbird products/symbols are used, and where?
grep -rn "import Sendbird" .            # SendbirdChatSDK / SendbirdUIKit / SendbirdSwiftUI
grep -rn "SBU\|SendbirdUI\|SendbirdChat\|GroupChannel\|OpenChannel" --include=*.swift .
# Package pins:
cat *.xcodeproj/project.xcworkspace/xcshareddata/swiftpm/Package.resolved
```

Classify each touchpoint into one of these patterns and migrate it accordingly:

| Pattern found | How to migrate |
|---|---|
| **Wrapper / service** (a protocol or class that hides the SDK, e.g. `connect()`, `currentUser`) | Keep the protocol/public API **unchanged**. Re-implement the concrete type against Stream. Callers don't change. |
| **View model** (`@Observable` / `ObservableObject` calling the SDK directly) | Keep the VM's public surface (published state, methods). Replace SDK calls inside. |
| **Coordinator** (owns a `UINavigationController` / nav stack) | Keep the coordinator. Replace the VC it builds. |
| **Singleton manager** (`X.shared`) | Keep the singleton + its method signatures. Replace the SDK calls. |
| **Direct / inline** (SDK views & calls straight in a `View`/`VC`) | Swap the SDK view type and calls in place; keep surrounding layout/navigation. |
| **Redux / unidirectional** (Store + State + Action + pure reducer; effects re-dispatch) | Keep the store shape. The SDK touchpoints are **effects** (connect, send) and **derived values** (a `ChannelListQuery` computed from state). Effects do the async Stream work outside the reducer and re-dispatch result actions; the reducer stays pure. The view dispatches actions and renders `state` (e.g. a segmented filter writes via `dispatch(.selectScope)` and the list query is derived from `state.scope`). |
| **Spaghetti** (SDK calls scattered, no boundary) | Don't refactor the whole app. Migrate file-by-file; optionally introduce a *thin* boundary only where it reduces churn. Note it; don't rewrite unrelated code. |

The target UI framework is a **choice, not dictated by the source**: a Sendbird **UIKit** screen can migrate to Stream **SwiftUI** (`ChatChannelListView`/`ChatChannelView` + a `ViewFactory`) and vice-versa - pick whichever the team is standardizing on. Cross-framework (Sendbird UIKit -> Stream SwiftUI) is a first-class option, not a workaround.

Also note the **shared infrastructure** (SDK init/bootstrap, credentials/config, demo-data
seeding). That layer always changes; the integration-specific abstractions above should not.

---

## 0.5 Design & functional fidelity (read this every time - it's the part that's always wrong)

Swapping the SDK so the app *builds and connects* is the easy 80%. The migration is judged on
the **last 20%: does each screen look and behave like the Sendbird original?** Those gaps are
almost never visible from the channel **list** - they live **inside the chat screen** (bubbles,
alignment, header buttons, composer, custom cards). If you only look at lists and call it done,
you will ship a wrong-looking app. Three habits prevent this:

**0. The source app IS the benchmark - build it first if it doesn't exist.** Never design a
migrated screen from scratch. If you're adding a *new* integration/use-case that has no Sendbird
original yet, **build the Sendbird version first** (in the source SDK), run and screenshot it, and
treat that as the spec - then migrate to Stream to match it. Going straight to the Stream version
means you're inventing a design with nothing to check against, and it will be wrong. (Use a git
worktree at the Sendbird baseline to build the reference without disturbing the Stream work.)

**1. Derive every value from the source - never guess, never accept Stream's default.**
For each screen, the design spec already exists: it's the Sendbird theme + the Sendbird SDK's
default behavior + (if runnable) the original app on screen. Extract concrete values:
- Colors: read the source theme (`SBUColorSet.primaryMain`, custom `SBUTheme`/`SBUColorSet`
  overrides, per-integration accent). The outgoing bubble is usually `primaryMain` **solid**
  with **white** text; incoming is light gray. Stream's defaults are a *pale tint of accent* -
  so if you don't set them explicitly, they're wrong. Compute Stream colors **from** the source
  values; don't approximate "a blue."
  - When you hand-build a view (a custom cell, card, header), pull the color of **each element**
    from the source theme - text included, not just backgrounds. Sendbird uses **emphasis tiers**
    (`onLight/onDark` x High/Mid/Low = ~88% / 50% / 38% opacity) and specific `SBUFontSet` sizes/
    weights per element. Match the tier per element: copying the layout but making every label
    full-strength white/black inverts the intended hierarchy (e.g. author should be *quieter* than
    the message). Don't reach for the *target* SDK's semantic palette (`textPrimary`, etc.) as a
    stand-in; it won't carry the source's tiering.
  - Some elements use the **secondary** color, not text/primary: a Sendbird **open-channel author
    name is `SBUColorSet.secondaryLight` (a green, #69C085 in dark)** - not a grey text tier and
    not `primaryMain`. Verify which palette slot an element actually uses; don't assume.
  - **Match what RENDERS, not what the theme code intends - the theme source can lie.** A
    per-integration `apply()` may set `ColorSet.primaryMain` and still not re-color the thing you
    expect: in the **SwiftUI** SDK, setting `ColorSet.primaryMain` does **not** repaint the message
    bubble - the outgoing bubble stays the SDK default purple **#8C45CC** regardless. (The **UIKit**
    SDK *does* propagate `SBUColorSet.primaryMain` to the bubble via `SBUTheme.set`.) So a theme file
    that says "indigo" can render purple. **Confirm every color against the running source app and
    pixel-sample it** (don't eyeball, don't trust the constant): screenshot the source, then
    `Image.open(png).getpixel()` / count the dominant saturated color, and set the Stream value to
    that exact hex. Read `SBUColorSet.swift`/`SBUFontSet.swift`/`SBUTheme.swift` (source at
    `github.com/sendbird/sendbird-uikit-ios`, `Sources/Theme/`) to *name* the value, but let the
    rendered pixel be the source of truth.
    - **Caveat - rendered != always intended.** When the rendered color *contradicts the
      integration's own accent* (e.g. the bubble renders the SDK-default purple while the whole
      integration is branded indigo), that's likely an SDK quirk, not the design. Don't blindly
      replicate the quirk: prefer **brand consistency** (use the integration's accent for the
      bubble) and, if it's ambiguous, **ask** rather than guess - getting the same element "wrong"
      twice is the signal to stop guessing and confirm the intended color with the user.
- Layout/behavior: Sendbird's defaults are the spec. A **group channel** header shows a
  channel-**info** button on the right (not an avatar). An **open channel** lays messages out
  **left-aligned with the author name on top** (no my-side/their-side bubble split). The composer
  "+" opens an attachment/menu. Reproduce these, don't leave Stream's different defaults.

Then **classify the *kind* of difference** - it tells you which knob to reach for, and using the
wrong one is why a screen "looks migrated" but is still off:
- **Recolored** (same layout, different colors) -> set the `Appearance` **palette** (Sec. 6).
- **Realigned** (same cell, moved side) -> a **config flag** (e.g. `messageListAlignment`) (Sec. 4).
- **Rearranged** (the cell/item itself is restructured - elements reordered, bubble removed,
  author moved) -> a flag **cannot** express this. **Override the item `ViewFactory` slot** with a
  custom view (`makeMessageItemView` for the whole message row) (Sec. 4/Sec. 6).
A flag flip when the answer is a custom item view is the single most common "still looks like
Stream, not Sendbird" miss.

**2. Inspect EVERY screen variant, and inside it run this checklist.** For each integration,
open the list **and the chat**, with at least one **incoming and one outgoing** message visible:

| Check | Common failure |
|---|---|
| **Outgoing** bubble **background** | left as Stream's pale accent tint instead of source's solid color |
| **Outgoing** bubble **text color** | dark/illegible on a solid bubble - set independently of background; **UIKit ignores `chatTextOutgoing`** (see Sec. 6) |
| **Incoming** bubble background + text | not matched to source gray |
| **Message alignment** | open/community channel rendered as normal split bubbles instead of left-aligned (Sec. 4) |
| **Message cell *layout*** | items **rearranged** in the source (e.g. author-on-top, no bubble) but you only flipped an alignment flag - a config flag can't restructure a cell; **override `makeMessageItemView`** (Sec. 4) |
| **Header right-side button** | missing the channel-**info** button a Sendbird group header has |
| **Composer button inventory** | Stream shows buttons the source doesn't (a **GIF/commands** button, a **voice/mic** button) or the wrong leading icon. Match it 1:1 (see Sec. 6 *Composer parity*) - Sendbird's leading button is a **"+"** (not a paperclip), there is **no GIF/commands** button, and the **mic** appears **only** where the source enables voice (per-integration). |
| **Composer suggestions** | quick-reply chips placed *outside* the composer instead of inside it (Sec. 6) |
| **Send-button / icon tint** | composer "+"/send left default instead of the integration accent |
| **Avatars** | invented colorful/gradient avatars where the source shows the **default grey person-circle** (no profile images set). Match the source's avatar shape, style, and size. |
| **Avatar shown in 1:1 / bot chat** | source **hides** the sender avatar (e.g. a concierge/support bot chat) but Stream shows one - hide it to match. |
| **Custom cards/widgets** | render as plain text, an empty bubble, or **awkwardly nested inside a default bubble** (clear the bubble bg, Sec. 6) |
| **Custom-view icons** (UIKit) | SF Symbol not shown - needs explicit `preferredSymbolConfiguration` + a sized frame (Sec. 6) |
| **Unread badge color** | left red; Sendbird tints it with the accent (UIKit `accentError`) |

**3. Verify on the real chat screen - and you can't tap in the simulator.** A list screenshot
hides every bubble/composer bug. Add a **temporary deep-link env hook** so you can open a
specific chat directly and screenshot it, e.g.:
```swift
if let raw = ProcessInfo.processInfo.environment["DEMO_CHANNEL"], let cid = try? ChannelId(cid: raw) {
    // show ChatChannelView(channelController: client.channelController(for: cid)) directly
}
```
Launch with `SIMCTL_CHILD_DEMO_CHANNEL=messaging:weekend-plans xcrun simctl launch ...`. **Seed an
outgoing message** (server-side, `SendMessage ... user_id=<current user>`) before shooting - an
incoming-only chat hides the outgoing-bubble color/text bug, which is the most common one. Compare
each shot against the Sendbird original (or its theme values) and iterate until they match.

---

## 1. Packages (SPM)

Remove the Sendbird packages and add Stream's. Stream uses **one core + per-UI-framework** packages.

| Remove (Sendbird) | Add (Stream) |
|---|---|
| `sendbird-chat-sdk-ios` (`SendbirdChatSDK`) | `github.com/GetStream/stream-chat-swift` -> product **`StreamChat`** (core/low-level) |
| `sendbird-uikit-ios[-spm]` (`SendbirdUIKit`) | `github.com/GetStream/stream-chat-swift` -> product **`StreamChatUI`** (UIKit) |
| `sendbird-swiftui-ios` (`SendbirdSwiftUI`) | `github.com/GetStream/stream-chat-swiftui` -> product **`StreamChatSwiftUI`** (SwiftUI) |

Notes:
- **Link `StreamChat` explicitly** on the target. `StreamChatSwiftUI` does *not* re-export it; without it `import StreamChat` fails ("No such module 'StreamChat'").
- A SwiftUI app needs `StreamChat` + `StreamChatSwiftUI`. A UIKit app needs `StreamChat` + `StreamChatUI`. An app with **both** (common in these multi-variant projects) links all three - that's fine, they share one `ChatClient`.
- Stream resolves a transitive `StreamCore` package automatically.
- Pin the SwiftUI + core packages to the **same minor** (they ship in lockstep, e.g. `5.5.x`). `stream-chat-swiftui` declares `stream-chat-swift from: <same version>`.
- Info.plist usage strings carry over conceptually: Stream wants `NSPhotoLibraryUsageDescription`, `NSPhotoLibraryAddUsageDescription`, `NSCameraUsageDescription`.

---
---

## Reference Modules (Load Only What You Need)

| Module | Covers | Size |
|---|---|---:|
| [`references/sendbird-migration-2-initialization-authentication.md`](references/sendbird-migration-2-initialization-authentication.md) | 2. Initialization & authentication; 3. UI components; 4. Channels | 21.1 KB |
| [`references/sendbird-migration-8-pitfalls-build-runtime-breaker.md`](references/sendbird-migration-8-pitfalls-build-runtime-breaker.md) | 8. Pitfalls (build/runtime breakers); 9. Procedure checklist; 10. Data migration (offer it after the code migration) | 10.5 KB |
