# Stream Swift - docs routing map

Prefer local single-SDK docs via the `getstream` CLI - faster, zero web fetches, and already filtered to Swift/iOS:

| Product | CLI doc id (preferred) | Fast symbol search |
|---|---|---|
| Chat - iOS SDK (UI components + State Layer) | `getstream docs chat-sdk/ios` | `getstream docs search chat-sdk/ios "<symbol>" --limit 6` |
| Chat - low-level client API reference | `getstream docs chat/ios-swift` | `getstream docs search chat/ios-swift "<symbol>" --limit 6` |
| Video | `getstream docs video/ios` | `getstream docs search video/ios "<symbol>" --limit 6` |
| Feeds | `getstream docs activity-feeds/ios` | `getstream docs search activity-feeds/ios "<symbol>" --limit 6` |
| Stream Agents (Swift-only slice) | `getstream docs agents/swift` | `getstream docs search agents/swift "<symbol>" --limit 6` |

Run `d=$(getstream docs <id>)` once per product and read `$d/<path>` below (`$d/INDEX.md` if unlisted). Read at most 3 pages per request and cite what you used. (Web fallback only if CLI is unavailable: `https://getstream.io/docs/llms.txt`.)

Chat has **two doc trees**: the iOS SDK (`chat-sdk/ios` - pre-built UI plus the `client/` State Layer) and the low-level API reference (`chat/ios` - the full client capability surface).

---

## Chat (`d=$(getstream docs chat-sdk/ios)` / `c=$(getstream docs chat/ios-swift)`)

**First decide the layer** (see "pick the UI strategy" in [`SKILL.md`](SKILL.md)):

- Standard-messenger vertical (social, marketplace, workplace, support, DMs) -> **Pre-built UI** (sections below); reference design -> [`design-matching.md`](design-matching.md).
- Livestream / live-shopping / overlay chat -> **Custom UI on the low-level client + State Layer** (its own section below) - do not use the pre-built components; run [`custom-ui.md`](custom-ui.md).

**Matching a reference design (screenshot / Figma / "make it look like <app>")?** Do not pick rows a la carte and stop at theming. First run [`design-matching.md`](design-matching.md): it decomposes the design into every region (header, composer button set, timestamp + read-receipt placement, bubble shape/tail, date separators, attachments, ...) and maps each to its `ViewFactory` slot or theming token. The rows below are where it sends you per region; the full ~100-slot surface lives in `ViewFactory.swift` (read it - most slots are undocumented).

Install is shared by both layers: `$d/basics/integration.md`.

### Chat - v4 docs (legacy fallback - ONLY when the customer explicitly pins v4)

Every path in this Chat map targets **v5** - the skill's default and minimum ([`setup.md`](setup.md) Sec. 3). Use v4 **only when the customer explicitly asks** (a locked older app). When they do, fetch `d4=$(getstream docs chat-sdk/ios/v4)` - it uses the identical relative paths (`$d4/basics/integration.md`, `$d4/swiftui/getting-started.md`, `$d4/uikit/getting-started.md`, `$d4/INDEX.md`).

Two cautions on v4:
- **The API differs - read the v4 page, never carry a v5 signature onto v4.** The v4 tree predates the `Styles` protocol, the `StreamChatCommonUI` `Appearance`, `LiquidGlassStyles`, and much of the modern State Layer, so [`design-matching.md`](design-matching.md) / [`custom-ui.md`](custom-ui.md) (both v5-shaped) do **not** apply verbatim. Confirm every symbol against the v4 page and the pinned v4 source.
- **Only `chat-sdk/ios` is versioned under `v4`.** The low-level client API reference (`chat/ios`) and best-practices pages are not - leave those unchanged.

### Chat - Pre-built UI (SwiftUI / UIKit)

**Start here (`d=$(getstream docs chat-sdk/ios)`):**
- Getting started, SwiftUI: `$d/swiftui/getting-started.md`
- Getting started, UIKit: `$d/uikit/getting-started.md`
- Overview: `$d/_index.md`

#### Chat - SwiftUI (`$d/...`)

| Want to ... | Page in `$d` (`chat-sdk/ios`) |
|---|---|
| Channel screen overview | `swiftui/chat-channel-components/overview.md` |
| Message list | `swiftui/chat-channel-components/message-list.md` |
| Channel header | `swiftui/chat-channel-components/channel-header.md` |
| Message composer | `swiftui/chat-channel-components/message-composer-overview.md` |
| Composer commands / slash | `swiftui/chat-channel-components/composer-commands.md` |
| Custom attachments in composer | `swiftui/chat-channel-components/message-composer.md` |
| Channel list item | `swiftui/channel-list-components/channel-list-item.md` |
| Channel list header | `swiftui/channel-list-components/channel-list-header.md` |
| Channel list search | `swiftui/channel-list-components/channel-list-search.md` |
| Channel list helper views | `swiftui/channel-list-components/helper-views.md` |
| Channel list tap handling | `swiftui/channel-list-components/list-tap-events.md` |
| Channel filters and sorting | `swiftui/channel-list-components/query-filters.md` |
| Swipe actions | `swiftui/channel-list-components/swipe-actions-channels.md` |
| Reactions | `swiftui/message-components/message-reactions.md` |
| Threads | `swiftui/message-components/message-threads.md` |
| Inline replies | `swiftui/message-components/inline-replies.md` |
| Attachments | `swiftui/message-components/attachments.md` |
| Typing indicators | `swiftui/message-components/typing-indicators.md` |
| Read indicators | `swiftui/message-components/read-indicators.md` |
| Message display options | `swiftui/message-components/message-display-options.md` |
| Custom avatar | `swiftui/message-components/custom-avatar.md` |
| Thread list | `swiftui/thread-list.md` |
| Theming (colors, fonts, images) | `swiftui/theming.md` |
| ViewFactory / customizing components | `swiftui/view-customizations.md` |
| Polls | `swiftui/polls.md` |
| Draft messages | `swiftui/drafts.md` |
| Voice recording | `swiftui/voice-recording.md` |
| Localization | `swiftui/localization.md` |
| Cookbook: create-channel flow | `swiftui/swiftui-cookbook/creating-channels.md` |
| Cookbook: custom channel list | `swiftui/swiftui-cookbook/custom-channel-list.md` |
| Cookbook: custom message list | `swiftui/swiftui-cookbook/custom-message-list.md` |
| Cookbook: custom composer | `swiftui/swiftui-cookbook/custom-composer.md` |
| Cookbook: blocking users | `swiftui/swiftui-cookbook/blocking-users.md` |

#### Chat - UIKit (`$d/...`)

| Want to ... | Page in `$d` (`chat-sdk/ios`) |
|---|---|
| Customizing components | `uikit/custom-components.md` |
| Theming | `uikit/theming.md` |
| Channel list | `uikit/components/channel-list.md` |
| Channel | `uikit/components/channel.md` |
| Message list | `uikit/components/message-list.md` |
| Message view | `uikit/components/message.md` |
| Message composer | `uikit/components/message-composer.md` |
| Thread / thread list | `uikit/components/thread.md` / `uikit/components/thread-list.md` |
| Reactions | `uikit/views/reactions.md` |
| Avatar | `uikit/views/avatar.md` |
| Message actions | `uikit/guides/customize-message-actions.md` |
| Attachments / custom attachments | `uikit/guides/working-with-attachments.md` / `uikit/guides/custom-attachments.md` |
| Polls / drafts | `uikit/polls.md` / `uikit/drafts.md` |
| Navigation | `uikit/navigation.md` |
| Localization | `uikit/localization.md` |

### Chat - Custom UI (low-level client + State Layer)

Use this layer for livestream / live-shopping / overlay chat and any bespoke surface. There are **no** pre-built views here - you drive the SDK's state objects and render your own SwiftUI/UIKit. **Run [`custom-ui.md`](custom-ui.md) first** - it carries the components-vs-custom decision and the build procedure. Two sources:

**(a) State Layer + Controllers (`d=$(getstream docs chat-sdk/ios)`):**

| Want to ... | Page in `$d` |
|---|---|
| State overview (start here) | `client.md` |
| State Layer (modern async/await: `Chat`, `ChannelList`, `MessageSearch`, ...) | `client/state-layer/state-layer-overview.md` |
| Livestream chat object (`LivestreamChat` - in-memory, high-volume) | `client/livestream-chat.md` |
| Controllers (delegate-based alternative) | `client/controllers/controllers-overview.md` |
| Channels state and filtering | `client/controllers/channels.md` |
| Listening to events | `client/controllers/events.md` |
| Offline support | `client/offline-support.md` |
| Extra data | `client/extra-data.md` |

**(b) Low-level API reference (`c=$(getstream docs chat/ios-swift)`):**

| Want to ... | Page in `$c` (`chat/ios`) |
|---|---|
| Introduction / init and users | `_index.md` / `init-and-users.md` |
| Tokens and authentication | `tokens-and-authentication.md` |
| Query / create channels, pagination | `query-channels.md`, `creating-channels.md`, `channel-pagination.md` |
| Channel types and features | `channel-features.md` |
| Send messages | `send-message.md` |
| Threads and replies | `threads.md` |
| Reactions | `send-reaction.md` |
| Typing indicators | `typing-indicators.md` |
| Read and delivery status / unread counts | `message-delivery-and-read-status.md`, `unread.md` |
| Events | `event-object.md` |
| Message search / query members | `search.md`, `query-members.md` |
| Permissions and policies | `chat-permission-policies.md` |
| Polls / slow mode | `polls-api.md`, `slow-mode.md` |
| **Livestream and live-shopping best practices** | `livestream-best-practices.md` |
| **Marketplace app best practices** | `marketplace-best-practices.md` |
| Best practices overview | `best-practices.md` |

For anything else in this tree, check `$c/INDEX.md`.

### Chat - cross-cutting (`d=$(getstream docs chat-sdk/ios)`)

| Want to ... | Page in `$d` |
|---|---|
| Push notifications | `client/push-notifications.md` |
| Moderation | `guides/moderation.md` |
| Logging | `basics/logs.md` |
| Go-live checklist | `guides/go-live-checklist.md` |
| Add video calls to chat | `guides/video-integration.md` |
| Location sharing | `guides/location-sharing.md` |
| AI assistants and agents (LLM chat, streaming, tools, voice agents) | see "AI assistants and agents (Stream Agents)" below |
| Migrate 4.x -> 5.x | `guides/migrating-from-4-to-5.md` |

### AI assistants and agents (Stream Agents - `a=$(getstream docs agents/swift)`)

Every AI feature is built on Stream Agents with the Agents SDK's SwiftUI views (`StreamAgentsUI`, `StreamAgentsVoice`); the Chat SDK's AI components (`StreamChatAI`) are not used. Run [`stream-agents.md`](stream-agents.md) (or the `stream-agents` skill) for build / integrate work. Use the single-SDK filtered archive `a=$(getstream docs agents/swift)` (every page <= 25 KB):

| Want to ... | Page in `$a` (`agents/swift`) |
|---|---|
| Swift SDK hub (SPM install, auth, core snippet) | `$a/swift.md` |
| Full Swift Agents page index | `$a/INDEX.md` |
| End-to-end start (agent folder, tools, `AgentSessionView`, `VoiceView`) | `$a/quickstart.md` |
| Drop-in chat UI (`AgentSessionView`) & voice UI (`VoiceView`) | `$a/ui.md`, `$a/voice-ui.md` |
| Theming (`AIAppearance`) & component factory overrides | `$a/theming-and-customization.md` |
| State layer (`AgentSessionState`, `VoiceState`) & models | `$a/state.md`, `$a/state-models.md`, `$a/state-integration.md` |
| Sessions (create, voice, history, fork) | `$a/sessions.md`, `$a/voice-sessions.md`, `$a/session-history-and-forking.md` |
| Client-side tools on the phone (`AgentTool`) & approvals | `$a/tool-calling-and-dispatch.md` |
| Generative UI (`AIUIHost`, `StreamAgentsA2UI`, `StreamAgentsOpenUI`) | `$a/generative-ui.md` |

### Chat - best practices and limits (`c=$(getstream docs chat/ios-swift)`)

Read before building or scaling a vertical (see [`RULES.md`](RULES.md) "Mindful API usage"):

| Topic | Page in `$c` |
|---|---|
| Best practices overview | `best-practices.md` |
| Livestream and live-shopping (disable read/typing/connect events, etc.) | `livestream-best-practices.md` |
| Marketplace apps | `marketplace-best-practices.md` |
| Query channels budget | `api-budget.md` |
| Rate limits / fair usage | `rate-limits.md`, `fair-usage-limits.md` |
| Slow mode and throttling | `slow-mode.md` |

### Chat - permissions and roles (`c=$(getstream docs chat/ios-swift)`)

Pick the channel type per vertical, then tune policies (see [`RULES.md`](RULES.md) "Permissions"):

| Want to ... | Page in `$c` |
|---|---|
| Channel types and their defaults (messaging / livestream / team / gaming / ai) | `channel-features.md` |
| Permission policies, roles, scopes (how to grant/revoke) | `chat-permission-policies.md` |
| Full permission/action reference | `permissions-reference.md` |
| Guest + anonymous users (livestream viewers, pre-auth) | `authless-users.md` |
| Multi-tenant / teams isolation | `multi-tenant-chat.md` |

---

## Push notifications (Chat push + Video VoIP / CallKit)

For setup, follow [`push.md`](push.md) (automates Stream CLI provider creation + client wiring):

| Want to ... | Page (`d=chat-sdk/ios`, `c=chat/ios`, `v=video/ios`) |
|---|---|
| Chat push: permission, register device, NSE | `$d/client/push-notifications.md` |
| Chat push providers / multi-bundle (config) | `$c/push-providers-and-multi-bundle.md` |
| Chat push overview / register devices | `$c/push-introduction.md`, `$c/push-devices.md` |
| Chat push templates / testing | `$c/push-template.md`, `$c/push-test.md` |
| Video VoIP push for incoming calls | `$v/advanced/incoming-calls/push-notifications.md` |
| Video CallKit integration (ringing) | `$v/advanced/incoming-calls/callkit-integration.md` |
| Video ringing overview | `$v/advanced/incoming-calls/ringing.md`, `$v/advanced/incoming-calls/overview.md` |

---

## Video (`v=$(getstream docs video/ios)`)

**Start here:** `$v/basics/installation.md`, `$v/basics/quickstart.md`, `$v/guides/client-auth.md`, `$v/_index.md`.

### Video - core

| Want to ... | Page in `$v` (`video/ios`) |
|---|---|
| Join / create a call | `guides/joining-creating-calls.md` |
| Call and participant state | `guides/call-and-participant-state.md` |
| Calling state machine | `guides/call-state.md` |
| Camera and microphone | `guides/camera-and-microphone.md` |
| Query calls / members | `guides/querying-calls.md` / `guides/querying-call-members.md` |
| Configure call types | `guides/configuring-call-types.md` |
| Reactions / custom events / events | `guides/reactions.md` / `guides/custom-events.md` / `guides/events.md` |
| Permissions and moderation | `guides/permissions-and-moderation.md` |
| Noise cancellation | `guides/noise-cancellation.md` |

### Video - UI components

| Want to ... | Page in `$v` (`video/ios`) |
|---|---|
| UI overview | `ui-components/overview.md` |
| SwiftUI vs UIKit | `ui-components/swiftui-vs-uikit.md` |
| Customizing views (ViewFactory) | `ui-components/customizing-views.md` |
| UIKit customizations | `ui-components/uikit-customizations.md` |
| CallViewModel | `ui-components/view-model.md` |
| Theme | `ui-components/video-theme.md` |
| CallContainer / CallControls | `ui-components/call/call-container.md` / `ui-components/call/call-controls.md` |
| Active / incoming / outgoing call view | `ui-components/call/active-call.md` / `ui-components/call/incoming-call.md` / `ui-components/call/outgoing-call.md` |
| Participants / local video | `ui-components/participants/call-participants.md` / `ui-components/participants/local-video.md` |
| UI cookbook: lobby, pinning, layout, etc. | check `$v/INDEX.md` under `ui-cookbook/` |

### Video - livestream / streaming

| Want to ... | Page in `$v` (`video/ios`) |
|---|---|
| Streaming overview | `streaming/overview.md` |
| Livestreaming guide | `guides/livestreaming.md` |
| Backstage (go live / stop live) | `streaming/backstage.md` |
| WebRTC viewer | `streaming/webrtc.md` |
| HLS viewer | `streaming/hls.md` |
| RTMP ingress / broadcasts | `streaming/rtmp.md` / `streaming/rtmp-broadcasts.md` |
| Mobile livestreaming (broadcast from device) | `streaming/mobile-livestreaming.md` |
| Watch a livestream (player UI) | `ui-cookbook/livestream-player.md` |

### Video - advanced

| Want to ... | Page in `$v` (`video/ios`) |
|---|---|
| Ringing | `advanced/incoming-calls/ringing.md` |
| CallKit integration | `advanced/incoming-calls/callkit-integration.md` |
| VoIP push for incoming calls | `advanced/incoming-calls/push-notifications.md` |
| Screen sharing | `advanced/screensharing.md` |
| Picture-in-picture | `advanced/picture-in-picture.md` |
| Add chat to a call | `advanced/chat-integration.md` |
| Deeplinking | `advanced/deeplinking.md` |
| Troubleshooting calls | `advanced/troubleshooting-calls.md` |
| Video / audio filters | `advanced/apply-video-filters.md` |
| Background modes | `advanced/background-modes.md` |
| Closed captions (voice agent calls use `VoiceView`: [`stream-agents.md`](stream-agents.md)) | `ui-cookbook/closed-captions.md` |
| Transcriptions (the transcript files of a call) | `ui-cookbook/transcriptions.md` |

---

## Feeds (`f=$(getstream docs activity-feeds/ios)`)

> Feeds has **no pre-built UI** - the SDK exposes state (feeds, activities, reactions, comments, follows); you build the views. Always read the relevant state page before assuming an API.

**Start here:** `$f/installation.md`, `$f/_index.md`, `$f/tokens-and-authentication.md`, `$f/state.md`.

| Want to ... | Page in `$f` (`activity-feeds/ios`) |
|---|---|
| Feeds (create, read, query) | `feeds.md` |
| Feed groups (user, timeline, notification) | `feed-groups.md` |
| Activities (post, read, update) | `activities.md` |
| Reactions | `reactions.md` |
| Comments | `comments.md` |
| Follow / unfollow | `follows.md` |
| Notification feed | `notification_feeds.md` |
| For-you feed | `for_you_feed.md` |
| Feed views | `feed-views.md` |
| Bookmarks | `bookmarks.md` |
| Polls | `polls.md` |
| Stories | `stories.md` |
| Push notifications | `push-notifications.md` |
| File uploads | `file_uploads.md` |
| Moderation | `moderation.md` |
| Migrate v2 -> v3 | `v2_to_v3_migration.md` |

---

## Combined Chat + Video

This breaks builds via name collisions - read the pitfall in [`RULES.md`](RULES.md) first (file isolation). Then route per product above. The integration narratives:

- Chat side (`chat-sdk/ios`): `$d/guides/video-integration.md`
- Video side (`video/ios`): `$v/advanced/chat-integration.md`

---

## When the docs fall short: source code + example apps

For a specific UI customization or feature the docs do not cover - an exact `ViewFactory` method signature, a protocol's full surface, an undocumented option, or how a flow is really wired - read the **SDK source** and the **demo/example apps**. The source is the final source of truth.

| SDK | Repo (github.com/GetStream/...) | Source | Demo / example apps |
|---|---|---|---|
| Chat low-level + UIKit | `stream-chat-swift` | `Sources/` (StreamChat, StreamChatUI) | `DemoApp`, `DemoAppPush`, `StreamChatSample`, `Examples` |
| Chat SwiftUI | `stream-chat-swiftui` | `Sources/` | `DemoAppSwiftUI` |
| Video (SwiftUI + UIKit) | `stream-video-swift` | `Sources/` | `DemoApp` (SwiftUI), `DemoAppUIKit` |
| Feeds | `stream-feeds-swift` | `Sources/` (StreamFeeds) | `DemoApp` |
| Stream Agents Swift SDK | `stream-agents-swift` (products `StreamAgentsUI`, `StreamAgentsVoice`, `StreamAgentsA2UI`, `StreamAgentsOpenUI`) | `Sources/` (StreamAgentsCore, StreamAgentsUI, StreamAgentsVoice, StreamAgentsA2UI, StreamAgentsOpenUI) | `DemoApp` (`DemoApp/SwiftAssistant`; read for patterns; build on the hosted router) |

How to search (prefer the version-accurate local checkout - no network, matches what the project compiles):

1. **Local SwiftPM checkout** - the exact source for the project's pinned version:

   ```bash
   # List candidates WITH their actual tag - a sibling project's DerivedData can
   # hold a DIFFERENT version of the same package, so never blindly take head -1.
   for d in $(find ~/Library/Developer/Xcode/DerivedData /tmp -type d -path "*checkouts/stream-*-sw*" 2>/dev/null); do
     echo "$(git -C "$d" describe --tags 2>/dev/null)  ->  $d"
   done
   # Pick the one whose tag == the version in Package.resolved, then grep it:
   grep -rn "func makeMessageListModifier" <matching-checkout>/Sources
   ```

   (For `swift build` projects the checkout is under `.build/checkouts/`.) **Cross-check the tag against `Package.resolved` before reading - the API differs across majors/minors (Options-based slots, the `Styles` protocol, `chatBackground*` tokens, and the `StreamChatCommonUI` Appearance only exist on recent versions). The checkout the build actually compiles (this project's own DerivedData or your `-derivedDataPath`) is authoritative; if source you read contradicts the live docs about a symbol's existence, you are probably on the wrong version.**

2. **GitHub** - for the demo/example apps (not included in the SPM checkout) and when no local checkout exists. Browse `Sources/` for the API and the demo folder for real usage; read raw files from `raw.githubusercontent.com/GetStream/<repo>/<tag>/...`.

Match the version the project pins (`Package.resolved`). Do not present source-derived APIs as if documented - say where you found them.
