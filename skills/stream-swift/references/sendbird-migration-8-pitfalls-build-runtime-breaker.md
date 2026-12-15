# sendbird-migration - 8. Pitfalls (build/runtime breakers)

Part of [`sendbird-migration.md`](../sendbird-migration.md).

## 8. Pitfalls (build/runtime breakers)

- **Link `StreamChat`** (not only `StreamChatSwiftUI`) - see Sec. 1.
- **Don't wrap `ChatChannelListView`** in `NavigationStack`/`NavigationView`; use
  `embedInNavigationView: false` to host it yourself; set the title via the `title:` param.
- **A segmented/filtered channel list "jumps" when you switch filters** if each switch rebuilds
  `ChatChannelListView` via `.id(filter)` with a **fresh** controller - the list flashes empty ->
  loaded. Fix: **cache one `ChatChannelListController` per filter** and **pre-warm them**
  (`synchronize()`) up front, so switching shows already-loaded channels instantly. Don't create a
  new controller in a computed `var` (it re-creates every render). For a custom *look* (e.g. an
  accent-tinted segmented control), build a small SwiftUI control rather than fighting
  `UISegmentedControl.appearance()` (a global proxy that bleeds across screens).
- **Create the `StreamChat` SwiftUI wrapper before any Stream view renders** (App `init`), or it crashes.
- **Don't create controllers/clients in a SwiftUI `body`** or computed var - own them as
  `@State`/`@StateObject`/stored properties (re-creating re-fires network calls).
- An `ObservableObject` with `@Published` needs `import Combine` once Stream modules are imported.
- Default arguments evaluated off the main actor (e.g. `init(userId: String = Config.userId)`,
  where `Config` is main-actor-isolated under MainActor-default isolation) warn - make the params
  optional (`= nil`) and resolve the default inside the (`@MainActor`) init body.
- **"Modifying state during view update"** from a `.task { await connect() }` that mutates
  `@State`: if the awaited call returns **synchronously** (e.g. the app already connected at a
  parent screen, so the stack's `connect()` returns immediately), the whole closure runs inside
  the current update and the state write is flagged. Put an `await Task.yield()` at the top of the
  async fn so the mutation lands on the next runloop tick.
- The injected appearance key is `\.colors` (a `ColorPalette`), not `\.appearance`. Note
  `ColorPalette` is a **reference type** - `var p = InjectedValues[\.colors]; p.x = ...` warns
  "never mutated, use `let`" (you're mutating the shared object, not rebinding); use `let`.
- `Token` is `ExpressibleByStringLiteral` (for literals) but use `try Token(rawValue: stringVar)` for a `String`.

### Navigation back & UIKit nav items (the "can't go back" trap)

When you host a UIKit Stream VC (`ChatChannelListVC`/`ChatChannelVC`) inside SwiftUI with the
outer bar hidden + your own `UINavigationController`, a back-to-previous-screen button is your
responsibility - and it's easy to lose:

- **`ChatChannelListVC` re-installs its nav items in `setUpAppearance()`** - it sets
  `title = "Stream Chat"` AND `navigationItem.leftBarButtonItem = <current-user avatar>`.
  Setting your title/back button after `loadViewIfNeeded()` is **NOT enough**: `setUpAppearance()`
  runs (in `viewDidLoad` and again on trait changes) and clobbers them, leaving the user on a
  "Stream Chat" header with the avatar and **no way back**. The only robust fix is to **subclass
  and override `setUpAppearance()`**: call `super`, then set your `navigationItem.titleView` and a
  real back button as the `leftBarButtonItem`. `ChatChannelListVC.make(with:)` returns `Self`, so
  `MyListVC.make(with: controller)` gives you the subclass.
  ```swift
  final class BrandedChannelListVC: ChatChannelListVC {
      var onClose: (() -> Void)?
      override func setUpAppearance() {
          super.setUpAppearance()
          title = "Team Space"; navigationItem.titleView = brandedTitleLabel
          navigationItem.leftBarButtonItem = UIBarButtonItem(
              image: UIImage(systemName: "chevron.left"), style: .plain,
              target: self, action: #selector(close))   // -> onClose() -> dismiss()
      }
  }
  ```
  (`ChatChannelVC` puts its info on the *right*, so a left back button there survives without this.)
- Wire the back button to dismiss the SwiftUI push: pass `@Environment(\.dismiss)` into the
  representable and call it from the bar-button action.
- **Only customize the back button on the *root* of your hosted nav stack - never on a *pushed*
  chat VC.** A `ChatChannelVC` (or subclass) pushed from the list gets a working default back
  button (it pops to the list, tinted by `navigationBar.tintColor`). If you override its
  `navigationItem.leftBarButtonItem` with a custom action (e.g. one wired to a closure that's only
  set on the deep-link path), you **delete the working pop** and back does nothing in the chat.
  Set custom title views / right-bar buttons there, but leave the left item alone.
- **SwiftUI** Stream views (`ChatChannelListView` with `embedInNavigationView: false`,
  `ChatChannelView`) pushed inside a `NavigationView` get the system back button for free -
  don't hide that bar.
- **Don't drive a deep link with a hidden `NavigationLink(isActive:)` inside a `NavigationView`.**
  A programmatic, always-present `isActive` link coexisting with real row-tap `NavigationLink`s
  **corrupts the nav stack** - back then needs several taps before it works, and nested UIKit nav
  controllers can't pop at all. It's also deprecated (iOS 16). For an env-var deep link used only
  for screenshots, present with **`.fullScreenCover`** so it never touches the real nav stack;
  verify custom toolbar headers on the **real row-tap path** instead (they only render there).

### Per-screen dark mode for a UIKit integration - `overrideUserInterfaceStyle`, NOT `preferredColorScheme`

To render one UIKit-hosted integration dark (e.g. an open-channel hub), it's tempting to slap
`.preferredColorScheme(.dark)` on the SwiftUI host. **Don't** - applied to a `NavigationView`-pushed
view it disrupts the navigation hierarchy and **breaks the back button** (the symptom: every other
screen's back works, this one's doesn't). Force dark on the **UIKit** side instead:
- Set `overrideUserInterfaceStyle = .dark` on **each view controller** - the list VC *and* the
  pushed chat VC (in its `viewDidLoad`). Setting it only on the `UINavigationController` does **not**
  reliably cascade to the Stream message list / composer (they render white). The list and chat
  each need it set on themselves.
- Then the SwiftUI host needs no `preferredColorScheme`, and back works normally.

Note the earlier "trait change re-runs nav setup" risk still applies - which is exactly why the
list's title/back button belong in a `setUpAppearance()` override (above), not a one-time post-load
assignment.

### Headers

Both `makeChannelListHeaderViewModifier` and `makeChannelHeaderViewModifier` must set the title
via `.toolbar { ToolbarItem(placement: .principal) { ... } }` (that's what the defaults do) - a
`VStack`/`safeAreaInset` header inside the channel header modifier lands at the bottom (it wraps
a zero-height divider above the composer). A custom `ViewFactory` class must declare both
`@Injected(\.chatClient) var chatClient` and `var styles = RegularStyles()` (only
`DefaultViewFactory` gets `styles` for free).

A Sendbird **group-channel** header has a channel-**info** button on the trailing edge; Stream's
default chat header has none. Add it in `makeChannelHeaderViewModifier` with a trailing
`.toolbar` item - `Image(systemName: "info.circle")` -> push
`ChatChannelInfoView(channel: channel)` (e.g. a hidden `NavigationLink(isActive:)`). Set the
title with a `.principal` item in the same modifier.

---

## 9. Procedure checklist

1. **Detect** the integration shape and inventory Sendbird touchpoints (Sec. 0).
2. **Swap packages**: remove Sendbird, add `StreamChat` + `StreamChatSwiftUI`/`StreamChatUI` (Sec. 1).
3. **Credentials**: get an API key; issue a dev/backend token; put them in the config type
   (replace the Sendbird App ID). Never commit the secret.
4. **Wire one Stream stack** (client + SwiftUI wrapper + connect); repoint existing
   bootstraps/abstractions at it without changing their public API (Sec. 2).
5. **Migrate each touchpoint** per its pattern (Sec. 0 table), swapping views (Sec. 3), channels (Sec. 4),
   messages/custom attachments (Sec. 5).
6. **Re-apply theming + customizations** via `Appearance` + `ViewFactory` (Sec. 6). Derive every
   color/layout value **from the source** (Sec. 0.5), don't accept Stream defaults.
7. **Move seeding server-side** where it relied on client-side multi-user creation (Sec. 7). Seed an
   **outgoing** message per chat and **>2 members** on open channels (Sec. 4) so verification is real.
8. **Verify design + functional fidelity, per screen - including inside each chat** (Sec. 0.5). For
   every integration: open the list **and** the chat (deep-link env hook + screenshot, since the
   simulator can't tap), with an incoming **and** outgoing message visible, and run the Sec. 0.5
   checklist (bubble bg+text both directions, alignment, header info button, composer suggestion
   placement, custom card/icon rendering & padding, badge tint). Compare against the Sendbird
   original and iterate - a green build and a correct channel list are **not** "done".
9. **Offer data migration** (Sec. 10) - once the code migration builds, connects, and looks right,
   ask whether to migrate the Sendbird **data** too, and if so run the shared runbook.

---

## 10. Data migration (offer it after the code migration)

The steps above migrate the **code/SDK**. They do **not** move any history - a migrated app
connects to an **empty** Stream app until you either seed it or import the Sendbird data. So
once the migration builds, connects, and matches the source design, **ask the user whether they
also want to migrate their Sendbird data**:

> The SDK migration is done and verified. Do you also want to migrate your Sendbird **data**
> (users, channels, message history, reactions) into Stream? There are three approaches:
> **A** hard switch (simplest, needs a maintenance window), **B** uni-directional sync (zero
> downtime, the most common choice), or **C** bi-directional sync (zero downtime, no forced app
> update, Enterprise).

Data migration is **server-side and SDK-independent** - it is identical whether the client is
Swift, Kotlin, Flutter, or React - so it lives in a shared, language-agnostic runbook rather
than here: [`../stream/sendbird-data-migration.md`](../../stream/sendbird-data-migration.md). If
the user says yes, **read that file and follow it**.

Do **not** start a data migration unsolicited - it touches production data and may incur
attachment-transfer cost. If the user only wanted the SDK swap, stop after step 8.
