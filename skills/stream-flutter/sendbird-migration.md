# Sendbird -> Stream Chat Flutter migration

A repeatable procedure for migrating a **Flutter app** from the **Sendbird Chat SDK**
(`sendbird_chat_sdk` / `sendbird_uikit`) to **Stream Chat** (`stream_chat_flutter` /
`stream_chat_flutter_core`). It works on *any* Sendbird integration regardless of how it was wired
- behind a service/repository, in a state object, directly in widgets, or as spaghetti. Do **not**
assume a specific symbol exists; **detect the shape** of the integration and re-implement it in
place.

Golden rule: **change as little application code as possible.** Preserve the app's architecture,
navigation, and state management (cross-ref [`RULES.md`](RULES.md) -> "Project ownership"). Swap
what's *inside* the SDK touchpoints, not the touchpoints themselves.

Exit criterion - read before starting: **the migration is done when every Sendbird-backed screen,
region, and interaction (section 0's touchpoints; not the app's unrelated screens) has been compared against
the source baseline and driven on the device (section 0.5)** - matched, or reported with its specific
blocker. A green build that renders every screen is *not* done.

---

## 0. Detect the integration shape (do this first)

```bash
grep -rn "sendbird_chat_sdk\|sendbird_uikit\|sendbird_chat_widget" pubspec.yaml
grep -rn "SendbirdChat\|SendbirdUIKit\|SBU\|GroupChannel\|OpenChannel" lib/
```

Classify each touchpoint and migrate it in place:

| Pattern found | How to migrate |
|---|---|
| **Service / repository** hiding the SDK | Keep its public API; re-implement the body against Stream. Callers don't change. |
| **State object** (`ChangeNotifier` / Provider / Riverpod / Bloc calling the SDK) | Keep the public surface (state + methods); replace the SDK calls inside. |
| **Direct-in-widget** (SDK calls/widgets straight in a `Widget`) | If the rendering widgets are the app's *own*: keep the widget tree, swap only the SDK data calls/types inside (appearance unchanged). If a **Sendbird UI widget** is embedded: replace it with a Stream widget - see the UI-strategy fork below. |
| **UIKit screens** (`SBUGroupChannel*Screen`) | Replace with composed Stream widgets (section 3). Sendbird UIKit is **group-channel-only** - there are no open-channel UIKit screens. |
| **Singleton** (`X.instance`) | Keep the singleton + signatures; replace the SDK calls. |
| **Spaghetti** (calls scattered, no boundary) | Migrate file-by-file; don't refactor unrelated code. Note it. |

Also note **shared bootstrap** (SDK init, credentials/config, seeding) - that layer always changes.

### What renders each screen decides the UI strategy (the first fork, before any code changes)

The test is **per rendering widget: is it the developer's *own* Flutter widget, or a Sendbird UI
widget?** - not where the SDK happens to be called from.

- **Developer's own widgets** (plain Flutter/Material - `ListView`, `ListTile`, `TextField`, custom
  widgets - using Sendbird only for *data*: `GroupChannel`, `BaseMessage`, `MessageCollection`):
  **preserve them; replace only the low-level client behind them** (Sendbird core SDK ->
  `stream_chat_flutter_core` controllers / `StreamChatClient`, wired behind the same widgets). **The
  app must look identical before and after** - appearance-wise there should be no difference. Do
  **not** re-skin with `stream_chat_flutter` pre-built widgets; re-implementing a working custom UI is
  wasteful and changes the product against the developer's intent.
- **Sendbird UI widgets** (anything a Sendbird package renders - `sendbird_uikit`'s `SBU...`
  screens/components, or any UI widget from `sendbird_chat_widget`): these **disappear when the SDK is
  removed**, so you must **replace each with a Stream widget** (section 3) and match the Sendbird look
  **region-by-region** (section 0.5). This holds even if they were dropped straight into an otherwise-custom
  widget tree.
- Most apps are cleanly one or the other - quick signal: `sendbird_uikit` in deps -> UIKit / rebuild
  path; `sendbird_chat_sdk`-only -> custom / preserve path - but a **mixed** app is possible, so decide
  **per widget**. (`sendbird_chat_widget` can supply *both* helpers, e.g. notification caching, and UI
  widgets: swap/drop the helper calls, but **replace** any of its UI widgets.)
- **Explicit override:** re-implement a custom UI on Stream's pre-built components **only if the user
  asks**.

([`SKILL.md`](SKILL.md) -> "pick the UI strategy first" applies only when you are *building* UI, i.e.
the rebuild path.)

---
---

## Reference Modules (Load Only What You Need)

| Module | Covers | Size |
|---|---|---:|
| [`references/sendbird-migration-0-5-design-functional-fidelity-r.md`](references/sendbird-migration-0-5-design-functional-fidelity-r.md) | 0.5 Design & functional fidelity (read this every time - it's the part that's always wrong); 1. Packages (pub.dev) | 19.5 KB |
| [`references/sendbird-migration-2-initialization-authentication.md`](references/sendbird-migration-2-initialization-authentication.md) | 2. Initialization & authentication; 3. UI components; 4. Channels | 14.1 KB |
| [`references/sendbird-migration-5-messages-custom-attachments.md`](references/sendbird-migration-5-messages-custom-attachments.md) | 5. Messages & custom attachments | 8.1 KB |
| [`references/sendbird-migration-6-theming-view-customization.md`](references/sendbird-migration-6-theming-view-customization.md) | 6. Theming & view customization; 7. Seeding / demo data; 8. Pitfalls (build/runtime breakers) | 19.5 KB |
