# Stream Swift - non-negotiable rules + iOS pitfalls

Every rule below is stated once. Read it before writing code. The docs cover *how* to use each API; this file covers what the docs do not shout about and what breaks builds.

---

## Secrets and auth

- Never hardcode a Stream API **secret** in app code, `Info.plist`, or chat. The client holds only the **API key** and a **user token**; the secret stays server-side / in the CLI.
- Token model: backend-issued token when a backend exists; CLI token (`getstream token <user_id>` or `... --ttl <duration>`) for local/demo (preferred when no backend); a static pasted token only when the user insists.
- Never invent or fabricate credentials. Never use `devToken()` in production - it lets any client impersonate any user.
- In generated code, reference credentials via named constants (`Config.apiKey`, `Config.userToken`) in a dedicated config file - never embed raw values inline.

## No wrapper or bridge abstractions

Do not introduce `VideoCallBridge`, `CallManager`, `StreamWrapper`, `SDKAdapter`, or similar middle layers. Use SDK types directly: `StreamVideo` / `StreamVideoUI` at app init, `CallViewModel` as `@StateObject` in the root call view, `callViewModel.call?.state` for call state.

The **only** exception is a thin file-isolation service for combined Chat + Video apps (see pitfalls). Even then it just holds the SDK instances - no methods, no extra logic.

## Project ownership

Preserve the app's existing architecture. Do not convert UIKit to SwiftUI, do not replace CocoaPods with SPM, and do not flatten an existing coordinator / DI / navigation setup unless the user asks. If there is no iOS project, tell the user to create it in Xcode first - do not scaffold from the CLI.

**Do not change the app's entry point or navigation unless asked.** The default Chat integration is **channel list -> tap -> pushed message screen**. Do not make the app open one hard-coded channel directly (`ChatChannelView` as the root) as a shipped behaviour - that is an architecture change the user did not request, and it hides header/navigation bugs because the direct-open path never exercises `makeChannelHeaderViewModifier` / `makeChannelDestination`. Any temporary scaffold used to screenshot a screen (e.g. a direct-open root for design verification) is **throwaway: DELETE it before delivery** (not merely disable it - no `verifyMessageScreen`-style flag, dead `if/else` branch, or scaffold-only constant/import may remain in the shipped code) and re-verify on the real navigation path. "Make the channel look like X" is a styling request, not a request to change how the app is entered.

## Match the Chat UI layer to the vertical

Stream Chat has two layers; picking the wrong one is an architecture mistake, not a styling one.

- **Pre-built UI components** (`StreamChatSwiftUI` / `StreamChatUI`, customized via ViewFactory + theming) - for standard-messenger verticals: social / community chat, marketplace, workplace (Slack-like), support, DMs. Their UI already resembles these apps; customize, do not rebuild.
- **Custom UI on the low-level `StreamChat` client + State Layer** - for livestream chat (Twitch / YouTube / Kalshi), live shopping, overlay / ticker chat, and any bespoke surface. The pre-built components fight this kind of UI; do not recommend or wire them here. Build views directly on the State Layer (`LivestreamChat` for high volume, else `Chat`, `ChannelList`, etc.) / Controllers, with `StreamChat` (+ optional `StreamChatCommonUI`) linked but **not** `StreamChatSwiftUI`. Run [`custom-ui.md`](custom-ui.md) (the decision + the build procedure); see [`docs-map.md`](docs-map.md) "Chat - Custom UI" for the docs it routes to.

**Default to components, and lean hard that way.** The expensive, common mistake is over-choosing custom - rebuilding a worse messenger by hand and throwing away avatars, grouping, reactions, threads, attachments, typing, receipts, and the composer's pickers/voice notes. The litmus test: *if theming + a few `ViewFactory` slots + `Styles` could match the design, it is a components job* (even strong reskins like WhatsApp). Pick custom only when you'd otherwise be replacing the row, composer, header, AND list all at once - using the SDK purely as a data source. When unsure which applies, build the components version first (faster to confirm-or-reject), or ask before writing code (see [`SKILL.md`](SKILL.md)).

## Permissions: match the channel type to the vertical

Stream Chat's built-in channel types ship sensible default permission policies - start from the one that fits the vertical instead of hand-rolling permissions:

| Vertical | Channel type | Default posture |
|---|---|---|
| Social / dating / marketplace DMs | `messaging` | Membership-gated: members read/write; not public |
| Workplace / Slack-like | `team` | Membership + roles for broader team spaces |
| Livestream / live-shopping | `livestream` | Public read/write without membership; supports guest + anonymous viewers |
| In-game chat | `gaming` | Game-tuned defaults |
| AI assistant / agent chat | `agent` (Stream Agents creates it) | The app never creates or posts to it: it opens a session - [`stream-agents.md`](stream-agents.md) |

Then tune only what the vertical needs:

- **Livestream viewers:** connect read-only viewers as **anonymous** (`connectAnonymousUser()` - read-only, can read `livestream` channels, no MAU cost) or as **guest** (`connectGuestUser(userInfo:)` - limited writes, pre-account). Do **not** mint a full per-user JWT for every anonymous viewer. Moderate with the `channel_moderator` role, not client-side `admin`.
- **Regular chat:** keep channels membership-gated; do not make `messaging` channels world-readable to imitate livestream - use the `livestream` type for that.
- **Roles:** user-level (`user`, `guest`, `anonymous`, `admin`) vs channel-level (`channel_member`, `channel_moderator`); built-in roles cannot be mixed across levels.

Security (non-negotiable): **permission checks apply to client-side calls only - server-side calls (API key + secret) bypass all permissions.** Never rely on client permissions to protect sensitive actions, never give the app the secret or an `admin` role, and never grant elevated permissions to ordinary client users. Customize policies in the Dashboard (Chat > Roles & Permissions) or via the API (`UpdateChannelType`, `CreateRole`) - never from app code. Routes: [`docs-map.md`](docs-map.md) "Permissions and roles".

## AI and LLM integrations

Runbook: [`stream-agents.md`](stream-agents.md); docs map: stream skill's agents-docs-map.md. The non-negotiables:

- **Every AI feature is built on Stream Agents** with the Agents SDK's SwiftUI views (`StreamAgentsUI`, `StreamAgentsVoice`). Never `StreamChatAI`, the standalone `stream-chat-swift-ai` package, or a hand-built list on a Chat channel for an AI conversation or a voice agent's transcript.
- **The model runs on Stream, never in the app.** No LLM provider key, Stream secret, or admin token in the iOS target. The app holds the API key and a user token from the developer's backend.
- **Ask the session, never the channel.** The agent doesn't answer a message sent to the session's `agent` channel; the composer, the generative UI host and the app's own code ask through `AgentSessionState` (`createResponse`).
- **Own each `AgentSessionState` once** (`@StateObject`, or an `ObservableObject` a `@StateObject` owns) and close it when its screen goes away: creating it opens a session.

## Client lifetime

Initialize Stream clients **once** at app launch or in an owned service object. Never create a client in a SwiftUI `View` body, a computed property that re-runs on redraw, or a transient callback with no owner. Store controllers / view models / SDK helpers as owned state (`@State`, `@StateObject`, `ObservableObject`, or stored properties).

On account switch, fully disconnect / log out the current user before connecting the next one - wait for logout completion (offline storage + optimistic updates can corrupt if you connect mid-logout).

## UI and concurrency

UI state changes belong on the main actor - hop back to the main actor before mutating SwiftUI or UIKit state from an SDK callback or async task. Match the project's existing concurrency style (async/await vs completion handlers) instead of rewriting unrelated code.

**Don't silence Swift 6 `Sendable` errors with an escape hatch.** That means no `@unchecked Sendable` box, `UncheckedSendable` wrapper, `nonisolated(unsafe)`, or `Task.detached` added just to make a value cross actors. Each one hides the exact data race Swift 6 checking exists to catch. Fix the cause instead:
- Isolate the state that owns the value (`@MainActor`, or an actor).
- Pass `Sendable` value types across actors instead of references.
- Use the framework's `async` API, which does the work on its own threads while the caller only awaits the result. For example, `MTLDevice.makeLibrary(source:options:) async` and `makeRenderPipelineState(descriptor:) async` instead of a detached task.
- If a framework type is thread-safe but not yet annotated in an older SDK, import that module with `@preconcurrency` only for the toolchains that need it. The iOS 18 SDK doesn't mark `MTLDevice` or `MTLRenderPipelineState` `Sendable`, and every iOS 26 SDK does:

  ```swift
  #if compiler(>=6.2)
  import Metal
  #else
  @preconcurrency import Metal  // Xcode 16's SDKs don't mark Metal's objects Sendable yet
  #endif
  ```

`@unchecked Sendable` is a last resort, only on a type you own whose thread safety you can state, with a comment that says how it is safe. (This came out of the GetStream/stream-chat-swift#4338 review.)

## Mindful API usage (best practices)

The SDK talks to a rate-limited, billed backend. Sloppy usage causes throttling, UI jank, and cost. Read the relevant best-practices page (routes in [`docs-map.md`](docs-map.md)) before building a vertical.

- **Do not spam `queryChannels` (or any query).** Query once with a filter + sort + sensible `pageSize`, paginate with `loadMore*`, then rely on `watch` + WebSocket events for live updates - do not re-query on every change. For a single channel, only one of `watch` / `query` / `create` is needed; do not chain redundant calls.
- **No rendering loops.** Never create a client, controller, query, or state object in a SwiftUI `body` or computed var - each redraw re-fires network calls. Own them as `@State` / `@StateObject` / stored properties (see Client lifetime). A list that re-fetches on every scroll, or a view that reconnects on every appear, is the symptom.
- **Authenticate once.** Connect the user once and reuse the connection. For expiring tokens supply a `tokenProvider` and let the SDK refresh - never poll, manually reconnect on expiry, or connect/disconnect in a loop. Wait for logout before connecting the next user. Never ship dev tokens or the API secret.
- **Respect budgets and limits.** There is a per-app query-channels budget plus global rate limits; back off on errors instead of retrying tightly, and paginate instead of requesting huge pages.

### Case-specific tuning

Defaults are tuned for standard messaging, not every vertical - configure to fit:

- **Livestream / live-shopping chat:** use the `livestream` channel type; **disable read events, typing indicators, connect events, file uploads, and custom messages**; disable offline/local storage (per-message write overhead bottlenecks under volume); enable slow mode for high traffic; pre-load users via batch upsert (up to 100 per call). The API auto-throttles typing/read events past ~100 watchers and messages past ~5/sec - design for it. Source: the livestream best-practices page.
- **Marketplace / workplace:** read the marketplace best-practices page before scaling channel and user counts.

## Docs discipline

The live iOS docs are the source of truth (see [`SKILL.md`](SKILL.md) for the `.md` convention and [`docs-map.md`](docs-map.md) for routing). Do not answer SDK specifics from training data. If you did not fetch it this conversation, fetch it. Cite the page. Never guess a `ViewFactory` / `ColorPalette` / method name - these look guessable but are routinely wrong; fetch the page first.

---
---

## Reference Modules (Load Only What You Need)

| Module | Covers | Size |
|---|---|---:|
| [`references/RULES-ios-pitfalls-the-build-breakers.md`](references/RULES-ios-pitfalls-the-build-breakers.md) | iOS pitfalls (the build-breakers) | 13.7 KB |
