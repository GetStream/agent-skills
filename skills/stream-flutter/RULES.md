# Stream Flutter - non-negotiable rules + Flutter pitfalls

Every rule below is stated once. Read it before writing code. The docs cover *how* to use each API (route through [`docs-map.md`](docs-map.md)); this file covers what the docs do not shout about and what breaks builds.

---

## Secrets and auth

- Never hardcode a Stream API **secret** in app code, `pubspec.yaml`, `dart_defines.json`, or chat. The client holds only the **API key** and a **user token**; the secret stays server-side / in the CLI.
- Token model: backend-issued token when a backend exists; CLI token (`getstream token <user_id>` or `... --ttl <duration>`) for local/demo (preferred when no backend); a static pasted token only when the user insists.
- Never invent or fabricate credentials. Never use dev tokens in production - they disable token auth and let any client impersonate any user. For no-backend "just a name" sign-in use **guest** users instead - but `guest` cannot create, browse or self-join `messaging` channels by default (it can read and post only where it is a member), so grant `create-channel` / `read-channel` / `add-own-channel-membership` to `guest` as needed (see "Permissions" below).
- One Stream project = one API key for Chat, Video, and Feeds; the same user JWT works for all of them.

## No wrapper or bridge abstractions

Do not introduce `ChatManager`, `VideoCallBridge`, `StreamWrapper`, `SDKAdapter`, `FeedsService`, or similar middle layers between the app and the SDK. Use SDK types directly: `StreamChatClient` + the `StreamChat` widget, `StreamChannel` per channel screen, controllers as `State` fields, `StreamVideo.instance` + `Call` objects, `StreamFeedsClient` + feed objects.

The only exceptions: a thin service that isolates initialization when the app uses multiple Stream products, and the documented patterns in [`video-patterns.md`](video-patterns.md) (e.g. the livestream-feed `CallManager`) that exist to solve a real concurrency problem.

## Project ownership

Preserve the app's existing architecture:

- Do **not** convert existing navigation (GoRouter, auto_route, Navigator) or state management (Provider, Riverpod, Bloc) unless the user asks. Inject the Stream client through the existing DI pattern - never add a second one.
- Do **not** change the app's entry point or navigation to show one hard-coded channel. The default Chat integration is **channel list -> tap -> pushed channel screen**. Any temporary scaffold used to screenshot a screen is throwaway: delete it before delivery and re-verify on the real navigation path.

If there is **no Flutter project**:

- When the user **explicitly asks to create a new app**, scaffold it yourself: `flutter create --org <reverse.domain> --project-name <name> --platforms android,ios <dir>`. An empty, pre-named directory is a strong signal of where it goes.
- Otherwise (integration/setup with no app), do **not** scaffold silently - tell them to run `flutter create my_app` first.

## Client lifetime

Initialize Stream clients **once**, before `runApp` (or in an owned service). Never create a client, controller, channel, `Call`, or query inside a `build` method, a `StatelessWidget` body, or a getter that re-runs on rebuild. Store controllers as `late final` fields on a `State` and dispose them in `dispose()`; cancel every stream subscription there too.

- **Chat:** `StreamChat` must be an ancestor of every Stream Chat widget (typically `MaterialApp(builder: (context, child) => StreamChat(client: client, child: child))`). Await `connectUser` before showing chat UI. On account switch, `await client.disconnectUser()` before connecting the next user.
- **Video:** `StreamVideo(...)` registers a singleton; `StreamVideo.instance` throws before construction. On account switch, `await StreamVideo.reset(disconnect: true)` **before** constructing a new `StreamVideo(...)` - the constructor throws if a singleton exists.
- **Feeds:** `StreamFeedsClient(apiKey: ..., user: ..., tokenProvider: ...)` once, then `await client.connect()` (it throws on failure, unlike most Feeds calls). Dispose feed objects you created when their screen goes away.

## UI and concurrency

Stream callbacks and futures complete on the main isolate - do not `compute()` / `Isolate.spawn()` Stream work. Prefer `StreamBuilder` / `ValueListenableBuilder` / the SDK builders (`PagedValueListenableBuilder`, `PartialCallStateBuilder`, `StateNotifierBuilder`) over manual `setState` + subscription juggling.

## Mindful API usage (best practices)

The SDK talks to a rate-limited, billed backend. Read the relevant best-practices page (routes in [`docs-map.md`](docs-map.md)) before building a vertical.

- **Do not spam queries.** Query once with filter + sort + a sensible page size, paginate with the controller / `queryMore*`, then rely on watch + WebSocket events. Never re-query on every change.
- **No rendering loops.** A controller or query created in `build` re-fires network calls on every rebuild - the symptom is a list that resets pagination or a screen that reconnects on every appear.
- **Authenticate once.** For expiring tokens supply a token provider (Chat: `client.connectUserWithProvider(user, tokenProvider)`; Video: `tokenLoader`; Feeds: `tokenProvider`) and let the SDK refresh - never poll or reconnect in a loop.
- **Debounce search-as-you-type** (Chat's message search controller already does it in `search(query)`), and back off on errors instead of retrying tightly.
- **Livestream chat:** use the `livestream` channel type and skip offline persistence in the app. The recommended settings (read events, typing indicators, connect events, uploads and custom events off; slow mode for high traffic) live on the **channel type**, so they apply to every `livestream` channel in the app. Source: the "Livestream chat" row in [`docs-map.md`](docs-map.md).

## Docs discipline

The live Flutter docs are the source of truth (see [`SKILL.md`](SKILL.md) for the `.md` convention and [`docs-map.md`](docs-map.md) for routing). Do not answer SDK specifics from training data - if you did not fetch it this conversation, fetch it. Cite the page. Never guess a widget parameter, theme property, component-builder slot, or method name - they look guessable and are routinely wrong.

## Never declare an API missing without evidence

`stream_chat_flutter` re-exports `stream_chat_flutter_core` -> `stream_chat`, **and** `stream_core_flutter` (where `StreamTheme`, `StreamColorScheme`, `StreamComponentBuilders` / `StreamComponentFactory`, `StreamMessageLayout`, and the message-item theme live). `stream_chat_persistence` and `stream_chat_localizations` are **not** re-exported - import them explicitly. So a `grep 'class X' stream_chat_flutter/lib` that comes back empty means you looked in the wrong package, not that the API is gone.

Never report a symbol as missing / renamed / unsupported - or silently hand-roll a workaround - unless you can point to the failed check: a grep across the **whole resolved set** (all `stream_*` packages in `~/.pub-cache` at the versions `pubspec.lock` names) or a compile error against the pinned version.

## Never assume a default

Never assume a widget's default behavior, what a callback does, what a theme token controls, or that two widgets auto-wire to each other (a message list and a composer do not). Ground the claim against the pinned SDK source or drive it on the device. Unverified assumptions about defaults are where migrations and design-matches silently lose features.

---
---

## Reference Modules (Load Only What You Need)

| Module | Covers | Size |
|---|---|---:|
| [`references/RULES-chat.md`](references/RULES-chat.md) | Chat; AI and LLM integrations; Video | 20.5 KB |
| [`references/RULES-feeds.md`](references/RULES-feeds.md) | Feeds | 2.3 KB |
