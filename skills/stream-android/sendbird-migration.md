# Sendbird -> Stream Chat Android migration

A generic, repeatable procedure for migrating an **Android app** (Kotlin / Jetpack Compose /
XML Views) from the **Sendbird Chat SDK** to **Stream Chat**. Written to work on *any* Sendbird
project regardless of how the SDK was integrated - behind Sendbird UIKit (Compose or XML), on the
raw `sendbird-chat` SDK with fully custom UI, via MVVM/MVI, single- or multi-activity, fragments +
Jetpack Navigation or Compose Navigation, or spaghetti. Do **not** assume a specific symbol exists;
**detect the shape** of the integration and re-implement it in place.

Golden rule: **change as little application code as possible.** Preserve the app's architecture,
navigation, and public types. Swap what's *inside* the SDK touchpoints, not the touchpoints.

**Source access.** You have the customer's Sendbird code, this skill, the **public Stream docs**
(getstream.io - fetchable), the **sample app** (`stream-chat-android-compose-sample`, public on
github.com/GetStream/stream-chat-android), and the **SDK source** (same repo). Reference those.
When you need a screen Stream doesn't bundle, the recipe lives in a public **cookbook** (Sec. 3.5) -
never invent one, and never reference an internal path.

---

## 0. Detect the integration shape (do this first)

```bash
# Which Sendbird artifacts + symbols, and where?
grep -rn "com.sendbird" --include=*.gradle* .                 # uikit / uikit-compose / sendbird-chat(-ktx)
grep -rn "SendbirdUIKit\|SendbirdChat\|sendbirdGroupChannelNavGraph\|ChannelListFragment\|ChannelFragment\|GroupChannel\|OpenChannel\|MessageCollection\|GroupChannelCollection\|SessionHandler" --include=*.kt .
```

Classify the **UI layer** (this decides the whole migration path - see Sec. 3):

| Sendbird UI in the source | Migration path |
|---|---|
| **`uikit-compose`** (`sendbirdGroupChannelNavGraph`, `SendbirdTheme`, Compose screens) | -> Stream **Compose bundled screens** (`ChannelsScreen`/`ChannelScreen` + info screens). Sec. 3.1 |
| **`uikit`** (XML Views: `ChannelListFragment`, `ChannelFragment`, activities) | -> Stream **Compose** hosted in the existing fragments via `ComposeView` (cross-framework, Sec. 3.3), **or** Stream XML `ui-components` for a like-for-like Views migration. Compose is the default target. |
| **No UIKit** - custom UI drawn directly on `sendbird-chat` (+ `-ktx`) collections/handlers | -> **keep the app's entire UI + architecture**; swap only the SDK layer underneath (Sec. 3.2). The surgical path. |
| **Spaghetti** (SDK calls scattered) | Migrate file-by-file; don't refactor unrelated code. |

Then classify **how the SDK is wrapped** - this decides what stays untouched. Migrate each pattern
preserving its **public surface**; callers don't change:

| Pattern in the source | How to migrate |
|---|---|
| **Repository / wrapper** (a class/interface hiding the SDK: `connect()`, `currentUser`, `messages()`) | Keep the interface **unchanged**; reimplement the concrete type against Stream. |
| **ViewModel calling the SDK directly** (`StateFlow`/`LiveData` + methods) | Keep the VM's public surface (exposed state + methods); replace the SDK calls inside. |
| **Singleton / global** (`object Chat`, `X.instance`) | Keep the object and its method signatures; swap the SDK calls inside. |
| **MVI / Redux store** (Intent -> pure reducer -> State, side effects re-dispatch) | Keep the store shape. The SDK touchpoints are **effects** (connect, send, watch, load) and **derived values** (a query built from state). Effects do the async Stream work **outside** the reducer and re-dispatch result intents; the reducer stays **pure**. (Verified on a real MVI app - this is the cleanest surgical case.) |
| **Direct / inline** (SDK calls straight in Activities/Composables) | Swap the calls in place; keep the surrounding layout + navigation. |
| **Spaghetti** (scattered, no boundary) | Migrate file-by-file; introduce a *thin* boundary only where it reduces churn. Don't rewrite unrelated code. |

Also classify the **architecture** (MVVM / MVI / plain) and **navigation** (single- vs multi-activity;
Compose Navigation vs fragments + Jetpack Navigation). **All of these are preserved** - the migration
never rewrites the architecture or nav host; it only swaps SDK touchpoints inside them.

Note the **shared infrastructure** (SDK init, credentials/config, seeding). That layer always changes.

---

## 0.5 Design & functional fidelity (read every time - it's the part that's always wrong)

Swapping the SDK so the app *builds and connects* is the easy 80%. The migration is judged on the
**last 20%: does each screen look and behave like the Sendbird original?** Those gaps are almost never
visible from the channel **list** - they live **inside the chat screen** (bubbles, alignment, header,
composer, custom cards) and in **screens the source had that a naive swap silently drops** (Sec. 3.5). A
green build and a correct channel list are **not** "done".

**The source app IS the spec - build it first if a screen doesn't exist yet.** Never design a migrated
screen from scratch. If you're adding a use-case that has no Sendbird original, build the **Sendbird**
version first (in the source SDK), run and screenshot it, and treat that as the benchmark - then match
it on Stream. Going straight to the Stream version means inventing a design with nothing to check
against, and it will be wrong.

**The FIDELITY MANDATE.** A migration is not an SDK swap that compiles. It must REPRODUCE the source's
design and custom behavior, screen by screen:
- **Theme:** a Sendbird app with "no custom theme" is still not Stream-default. `uikit-compose` uses an
  M3 `SendbirdTheme`; `uikit` (XML) themes from **color resources** (`primary_*` / SBUColorSet family
  in `res/values/colors.xml`). Stream Compose reads **neither** - translate the accent to a
  `StreamDesign.ColorScale` brand + `accentPrimary` (Sec. 6). Never accept Stream's default blue.
- **Bubbles:** Sendbird's outgoing bubble is a **solid** accent fill with **white** text. Stream's
  derived bubble tokens are only a *pale tint* of the accent, and Stream's message text **ignores
  `LocalContentColor`** - so you must override both fill and text at the slot level (Sec. 6). Set the
  background alone and the text is dark/illegible.
- **Custom message types** (Sendbird `customType` + `data`, e.g. an RSVP/event card): re-implement on
  Stream (Sec. 5). Do NOT let them fall back to a plain text bubble.
- **DM names:** a nameless 1:1 must resolve to the other member's name (Sendbird's default), not
  Stream's "Channel" (Sec. 4).

**Reuse the design-matching rigor.** The per-screen UI-match craft - decomposing each screen region by
region, the **recolored -> theme token / realigned -> config / rearranged -> `ChatComponentFactory` slot**
triage, composer parity button-by-button, avatars, date separators - is exactly
[`design-matching.md`](design-matching.md). Load it for the look-matching pass: this skill covers the
**SDK migration**, that one covers **matching the look**. The single most common miss is flipping a
theme token when the answer is a **structural slot override** (radius/shape/padding/layout are structure
on Android - there is no Shapes theme axis).

**Derive every value from the source.** Read the Sendbird theme; if the app runs, screenshot it and
**pixel-sample** the accent (don't eyeball a constant). Keep the source APK + baseline screenshots and
compare the migrated app against them, screen by screen, on the real navigation path.

**Verify inside the chat, not just the list.** Open the list AND the chat, with an **incoming and an
outgoing** message visible, and check: outgoing bubble bg+text, incoming bg+text, DM title, header
action, composer button set, custom cards. An incoming-only chat hides the outgoing-bubble bug (the
most common one) - seed an outgoing message before shooting.

---

## 1. Packages + the v7 packaging gotcha

Remove Sendbird; add Stream. The dependency depends on the path you'll pick in Sec. 3:

| Path | Stream dependency |
|---|---|
| Bundled screens or cross-framework Compose (Sec. 3.1/Sec. 3.3) | `io.getstream:stream-chat-android-compose:<v>` |
| Custom UI on the low-level SDK (Sec. 3.2) | `io.getstream:stream-chat-android-client:<v>` **only** (no `-compose`) |

**GOTCHA - v7 published packaging differs from the source tree / the SDK's own dev docs.** Verify
against the published artifact (or the sources jar), not the local dev source, before writing imports:
- `stream-chat-android-state` and `-offline` are **NOT published separately** at 7.x (frozen at 6.41.0).
  The whole low-level **state layer is folded into `stream-chat-android-client`.**
- The public state extensions are in **`io.getstream.chat.android.client.api.state`**:
  `queryChannelsAsState`, `watchChannelAsState`, `QueryChannelsState`, `globalState`. (NOT
  `io.getstream.chat.android.state.extensions.*` - that package is absent from the published jar.)
  `ChannelState` is at `io.getstream.chat.android.client.channel.state.ChannelState`.
- The state layer **auto-installs** - a bare `ChatClient.Builder(apiKey, ctx).build()` is enough. Do
  **not** call `withPlugins(StreamOfflinePluginFactory, StreamStatePluginFactory)`; those factories are
  shaded to `client.internal.*` and are not the public path (the SDK sample's `withPlugins` is dev-only).

---

## 2. Initialization & authentication

| Sendbird | Stream |
|---|---|
| `SendbirdChat.init(InitParams(appId, ctx, useCaching, logLevel))` (async, `InitResultHandler`) | `ChatClient.Builder(apiKey, ctx).logLevel(...).build()` - **synchronous**. The async init gate (init-state flow, `InitResultHandler`) **collapses**; there's nothing to wait on. |
| `SendbirdUIKit.init(SendbirdUIKitAdapter{ appId, userInfo, accessToken, InitResultHandler })` (XML) | same - `ChatClient.Builder(...).build()`; the adapter's identity moves to `connectUser` |
| `SendbirdUikitCompose.init(UikitInitParams(appId, ...))` (a Flow) + `prepare(UikitCurrentUserInfo)` + `connect()` (uikit-compose) | same - `ChatClient.Builder(...).build()`; the init Flow / `prepare` / `connect` trio collapses into `build()` + one `connectUser(...)` |
| App ID is the only credential | client-safe **API key** + per-user **token** (dev token from `getstream token <id>` for local; backend-issued in prod). Never ship the API secret. |
| `SendbirdChat.connect(userId)` [tokenless test mode] | `chatClient.connectUser(User(id, name), token).await()` - **always token-authed** |
| `connect(userId, authToken)` | `connectUser(User(id, name), token).await()` |
| `SessionHandler.onSessionTokenRequired(requester)` (app-global) | a per-connect **`TokenProvider { loadToken() }`** passed to `connectUser`. NO app-global session handler; Stream calls the provider on connect and on expiry. |
| `updateCurrentUserInfo(nickname)` | set `name` inline on `User(...)` at connect - no separate round-trip |

Every Stream call is a `Call<T>` with two shapes - pick by the source's style:
- **`.await()`** (suspend; in the `stream-result-call` artifact) for a coroutine/suspend source.
- **`.enqueue { result -> }`** or `.enqueue(onSuccess, onError)` (non-suspend) for a **callback-shaped**
  source - usually the smaller diff (map each Sendbird `Handler` callback to an `enqueue` lambda).

**Both return `io.getstream.result.Result<T>` (a sealed `Success`/`Failure`) - they do NOT throw.**
Branch on the result (`result.onSuccess { }.onError { }` or `when (result) { is Result.Success -> ...;
is Result.Failure -> ... }`); don't wrap in try/catch expecting an exception. So a callback source's
`connect(userId, null, ConnectHandler{ onConnected(user, e) })` -> `connectUser(User(id,name), token)
.enqueue { it.onSuccess{...}.onError{...} }` - a near-mechanical 1:1 with the old callback.

---
---

## Reference Modules (Load Only What You Need)

| Module | Covers | Size |
|---|---|---:|
| [`references/sendbird-migration-3-ui-migration-pick-the-path-fro.md`](references/sendbird-migration-3-ui-migration-pick-the-path-fro.md) | 3. UI migration - pick the path from Sec. 0, then map screens; 4. Channels, messages & the state layer; 5. Messages & custom data (customType / data) | 19.8 KB |
