# Stream Flutter - docs routing map

Prefer local single-SDK docs via the `getstream` CLI - faster, zero web fetches, and already filtered to Flutter/Dart:

| Product | CLI doc id (preferred) | Fast symbol search |
|---|---|---|
| Chat - Flutter SDK (`stream_chat_flutter` UI + `stream_chat_flutter_core`) | `getstream docs chat-sdk/flutter` | `getstream docs search chat-sdk/flutter "<symbol>" --limit 6` |
| Chat - low-level client API reference (`stream_chat`) | `getstream docs chat/flutter-dart` | `getstream docs search chat/flutter-dart "<symbol>" --limit 6` |
| Video (`stream_video_flutter`) | `getstream docs video/flutter` | `getstream docs search video/flutter "<symbol>" --limit 6` |
| Feeds (`stream_feeds`) | `getstream docs activity-feeds/flutter` | `getstream docs search activity-feeds/flutter "<symbol>" --limit 6` |
| Stream Agents (`stream_agents_ui`, `stream_agents_voice`) | `getstream docs agents/flutter` | `getstream docs search agents/flutter "<symbol>" --limit 6` |

Run `d=$(getstream docs <id>)` once per product and read `$d/<path>` below (`$d/INDEX.md` if unlisted). Read at most 3 pages per request and cite what you used. (Web fallback only if CLI is unavailable: `https://getstream.io/docs/llms.txt`.)

Chat has **two doc trees**: the Flutter SDK (`chat-sdk/flutter` - widgets, core controllers, guides) and the low-level client reference (`chat/flutter` - the full client capability surface: channels, messages, members, permissions).

---

## Chat

**First decide the layer** (see "pick the UI strategy" in [`SKILL.md`](SKILL.md)):

- Standard-messenger vertical (social, marketplace, workplace, support, DMs) -> **pre-built UI** (`stream_chat_flutter`); reference design -> [`design-matching.md`](design-matching.md).
- Livestream / overlay / bespoke surface -> **custom UI on `stream_chat_flutter_core`** -> run [`custom-ui.md`](custom-ui.md).

**Version:** these docs (and this skill) target **v10**. If the project pins 9.x or earlier, see [`setup.md`](setup.md) "Version prerequisite" and route the upgrade through `guides/migration-guide-10-0.md` in `chat-sdk/flutter`.

### Setup and app shell (`d=$(getstream docs chat-sdk/flutter)` / `c=$(getstream docs chat/flutter-dart)`)

| Want to ... | Page in `$d` (`chat-sdk/flutter`) or `$c` (`chat/flutter`) |
|---|---|
| Overview | `$d/_index.md` |
| Install packages | `$d/basics/installation.md` |
| Getting started, pre-built UI (+ platform requirements) | `$d/stream-chat-flutter/introduction.md` |
| Getting started, core / custom UI | `$d/stream-chat-flutter-core/introduction.md`, `$d/stream-chat-flutter-core/setup.md` |
| Client init, connect / disconnect users | `$c/init-and-users.md` |
| Tokens and auth | `$c/tokens-and-authentication.md`, `$d/guides/token-generation-with-firebase.md` |
| Guest / anonymous users | `$c/authless-users.md` |
| Chat in only part of the widget tree, lazy connect, logout | `$d/guides/initialize-stream-chat-widget-tree.md` |
| `StreamChatCore` / reconnect recovery | `$d/stream-chat-flutter-core/stream-chat-core.md` |
| Theming (`StreamTheme`, `StreamColorScheme`, `StreamChatThemeData`) | `$d/stream-chat-flutter/stream-chat-and-theming.md` |
| Component factory (`StreamComponentBuilders`, `streamChatComponentBuilders`, `StreamComponentFactory`) | `$d/stream-chat-flutter/customizing-widgets.md` |
| Localization | `$d/guides/localization.md` |
| Logging | `$d/basics/logging.md` |
| v9 -> v10 migration | `$d/guides/migration-guide-10-0.md` |

### Channel list and channels

| Want to ... | Page in `$d` (`chat-sdk/flutter`) or `$c` (`chat/flutter`) |
|---|---|
| Channel list widget / item / `itemBuilder` | `$d/stream-chat-flutter/channel-list/stream-channel-list-view.md` |
| Channel list header | `$d/stream-chat-flutter/channel-list/stream-channel-list-header.md` |
| Channel list controller (filter, sort, `doInitialLoad`) | `$d/stream-chat-flutter-core/stream-channel-list-controller.md` |
| Channel list event handling | `$d/stream-chat-flutter-core/stream-channel-list-event-handler.md` |
| Filter syntax | `$d/guides/understanding-filters.md` |
| Custom channel list | `$d/cookbook/custom-channel-list.md` |
| Create channels | `$d/cookbook/creating-channels.md`, `$c/creating-channels.md` |
| Query channels / pagination | `$c/query-channels.md`, `$c/channel-pagination.md` |
| Archive / pin / mute / hide channels | `$c/archiving-channels.md`, `$c/pinning-channels.md`, `$c/muting-channels.md`, `$c/hiding-channels.md` |
| Add / remove members, query members | `$c/channel-members.md`, `$c/query-members.md` |

### Channel screen and messages

| Want to ... | Page in `$d` (`chat-sdk/flutter`) or `$c` (`chat/flutter`) |
|---|---|
| Ready-made channel / thread screens (`StreamChannelPage`, `StreamThreadPage`) | `$d/stream-chat-flutter/channel.md`, plus `lib/src/pages/` in the pinned `stream_chat_flutter` source |
| `StreamChannel` scope | `$d/stream-chat-flutter/channel.md` |
| Channel header | `$d/stream-chat-flutter/stream-channel-header.md` |
| Message list (`config:` / `builders:`, threads) | `$d/stream-chat-flutter/message-list/stream-message-list-view.md` |
| Message item / custom message UI | `$d/stream-chat-flutter/message-list/stream-message-item.md`, `$d/cookbook/custom-message-list.md` |
| Message actions | `$d/stream-chat-flutter/custom-widgets/customize-message-actions.md` |
| Inline replies | `$d/stream-chat-flutter/message-list/inline-replies.md` |
| Thread list / threads API | `$d/stream-chat-flutter/stream-thread-list-view.md`, `$c/threads.md` |
| Typing / read indicators | `$d/stream-chat-flutter/message-list/typing-indicators.md`, `$d/stream-chat-flutter/message-list/read-indicators.md` |
| Reactions (UI / API) | `$d/stream-chat-flutter/reactions.md`, `$c/send-reaction.md` |
| Avatars | `$d/stream-chat-flutter/avatars.md` |
| Custom message list state (core) | `$d/stream-chat-flutter-core/message-list-core.md` |
| Send / edit / delete messages | `$c/send-message.md` |
| Pinned messages | `$c/pinned-messages.md` |
| Unread counts | `$c/unread.md` |
| Delivered / read status | `$c/message-delivery-and-read-status.md` |
| Slow mode | `$c/slow-mode.md` |

### Composer and rich content

| Want to ... | Page in `$d` (`chat-sdk/flutter`) or `$c` (`chat/flutter`) |
|---|---|
| Message composer | `$d/stream-chat-flutter/message-composer/stream-message-composer.md` |
| Composer controller (core) | `$d/stream-chat-flutter-core/stream-message-composer-controller.md` |
| Attachments / system picker | `$d/stream-chat-flutter/message-composer/attachments.md`, `$d/stream-chat-flutter/message-composer/system-attachments-picker.md` |
| File uploads (API) | `$c/file-uploads.md` |
| Mentions / autocomplete triggers | `$d/stream-chat-flutter/message-composer/mentions.md`, `$d/stream-chat-flutter/custom-widgets/autocomplete-triggers.md` |
| Voice recording | `$d/stream-chat-flutter/stream-voice-recording.md` |
| Polls (UI / API) | `$d/stream-chat-flutter/polls.md`, `$c/polls-api.md` |
| Drafts | `$d/stream-chat-flutter/drafts.md` |
| Location sharing | `$d/guides/location-sharing.md` |
| Extra data on models | `$d/client/extra-data.md` |

### Users, search and lists

| Want to ... | Page in `$d` (`chat-sdk/flutter`) or `$c` (`chat/flutter`) |
|---|---|
| Member list / grid | `$d/stream-chat-flutter/member-list/stream-member-list-view.md`, `$d/stream-chat-flutter/member-list/stream-member-grid-view.md` |
| User list / grid | `$d/stream-chat-flutter/user-list/stream-user-list-view.md`, `$d/stream-chat-flutter/user-list/stream-user-grid-view.md` |
| User / member controllers | `$d/stream-chat-flutter-core/stream-user-list-controller.md`, `$d/stream-chat-flutter-core/stream-member-list-controller.md` |
| Message search (UI / controller / API) | `$d/stream-chat-flutter/message-list/stream-message-search-list-view.md`, `$d/stream-chat-flutter-core/stream-message-search-list-controller.md`, `$c/search.md` |
| Paging helpers | `$d/stream-chat-flutter-core/paged-value-listenable-builder.md`, `$d/stream-chat-flutter-core/lazy-load-scroll-view.md` |
| User presence | `$c/presence-format.md` |

### Production

| Want to ... | Page in `$d` (`chat-sdk/flutter`) or `$c` (`chat/flutter`) |
|---|---|
| Push notifications (run [`push.md`](push.md)) | `$d/guides/push-notifications.md` |
| Offline / local persistence | `$d/basics/offline-support.md`, `$c/flutter-offline.md` |
| Permissions / channel types | `$c/permissions-reference.md`, `$c/channel-features.md` |
| Moderation | `$d/guides/moderation.md` |
| Go-live checklist / best practices | `$d/guides/go-live-checklist.md`, `$c/best-practices.md` |
| Rate limits / query budget | `$c/rate-limits.md`, `$c/api-budget.md` |
| Livestream chat | `$d/guides/adding-chat-to-video-livestreams.md`, `$d/guides/livestream-best-practices.md` |
| Custom CDN / E2E encryption / Sentry | `$d/client/custom-cdn.md`, `$d/guides/message-encryption.md`, `$d/guides/error-reporting-with-sentry.md` |

### AI assistants and agents (Stream Agents - `a=$(getstream docs agents/flutter)`)

Every AI feature is built on Stream Agents with the Agents SDK's Flutter widgets (`stream_agents_ui`, `stream_agents_voice`); the Chat SDK's AI components (`AIConversationView`) are not used. Run [`stream-agents.md`](stream-agents.md) (or the `stream-agents` skill) for build / integrate work. Use the single-SDK filtered archive `a=$(getstream docs agents/flutter)` (every page <= 25 KB):

| Want to ... | Page in `$a` (`agents/flutter`) |
|---|---|
| Flutter SDK hub (install, auth, core snippet) | `$a/flutter.md` |
| Full Flutter Agents page index | `$a/INDEX.md` |
| End-to-end start (agent folder, tools, chat UI, voice UI) | `$a/quickstart.md` |
| Chat UI (`AgentSessionView`) & voice UI (`VoiceView`) | `$a/ui.md`, `$a/voice-ui.md` |
| Theming (`AITheme`, `VoiceTheme`) & slot builders | `$a/theming-and-customization.md` |
| State (`AgentSessionController`, `VoiceState`) & models | `$a/state.md`, `$a/state-models.md`, `$a/state-integration.md` |
| Client-side tools on the device & approvals | `$a/tool-calling-and-dispatch.md` |
| Generative UI (`AIUIHost`, A2UI / OpenUI renderers) | `$a/generative-ui.md` |

---

## Video (`v=$(getstream docs video/flutter)`)

`stream_video_flutter` covers calls, audio rooms and livestreaming. Read the Video pitfalls in [`RULES.md`](RULES.md) first - several are build-breakers the docs do not mention. Patterns with no docs page (livestream feed pager, floating call over a broadcast, shared call state, Chat + Video glue) are in [`video-patterns.md`](video-patterns.md).

### Setup and calls

| Want to ... | Page in `$v` (`video/flutter`) |
|---|---|
| Overview / packages | `$v/_index.md` |
| Install packages + platform permissions | `$v/basics/installation.md` |
| First call in minutes | `$v/basics/quickstart.md` |
| Client init, tokens, guest / anonymous users | `$v/guides/client-auth.md` |
| Create / join calls, members, backstage join-ahead | `$v/guides/joining-and-creating-calls.md` |
| Read call and participant state | `$v/guides/call-and-participant-state.md` |
| Call types and settings | `$v/guides/configuring-call-types.md` |
| Camera control | `$v/guides/camera-and-microphone/camera.md` |
| Mic, audio output, audio policies | `$v/guides/camera-and-microphone/microphone-and-audio.md` |
| Initial camera / mic state on join | `$v/guides/camera-and-microphone/initial-call-configuration.md` |
| High-fidelity / music audio | `$v/guides/camera-and-microphone/high-fidelity-audio.md` |
| Noise cancellation | `$v/guides/noise-cancellation.md` |
| Query calls / members | `$v/guides/querying-calls.md`, `$v/guides/querying-call-members.md` |
| Roles, permissions, request-to-speak, moderation | `$v/guides/permissions-and-moderation.md`, `$v/ui-cookbook/permission-requests.md`, `$v/ui-cookbook/call-moderation.md` |
| Call events / custom events | `$v/guides/call-events.md` |
| Custom call data | `$v/advanced/custom-data.md` |
| End-to-end encryption | `$v/guides/end-to-end-encryption.md` |
| Participant sorting | `$v/guides/sorting-api.md` |
| Closed captions / transcription (voice agent calls use `VoiceView`: [`stream-agents.md`](stream-agents.md)) | `$v/guides/closed-captions.md`, `$v/ui-cookbook/transcriptions.md` |
| Reactions | `$v/guides/reactions.md`, `$v/ui-cookbook/reactions.md` |

### Call UI

| Want to ... | Page in `$v` (`video/flutter`) |
|---|---|
| Pre-built call screen | `$v/call-container.md`, `$v/call-content.md`, `$v/ui-components-overview.md` |
| Render a participant's video | `$v/video-render.md` |
| Participant layouts / tiles / list | `$v/call-participants.md`, `$v/ui-cookbook/participant-label.md`, `$v/ui-cookbook/participant-list.md` |
| Custom call controls | `$v/ui-cookbook/replacing-call-controls.md` |
| Pre-join lobby | `$v/ui-cookbook/call-lobby.md` |
| Theming | `$v/video-theme.md` |
| Picture-in-picture | `$v/advanced/picture-in-picture.md`, `$v/ui-cookbook/in-app-picture-in-picture.md` |
| Screen sharing | `$v/guides/screensharing.md` |

### Livestream, audio rooms, combined products

| Want to ... | Page in `$v` (`video/flutter`) |
|---|---|
| Livestream: guide / host screen / watch | `$v/guides/livestreaming.md`, `$v/ui-cookbook/hosting-a-livestream.md`, `$v/ui-cookbook/watching-a-livestream.md` |
| HLS / RTMP broadcasting | `$v/advanced/broadcasting.md` |
| Recording | `$v/advanced/recording.md` |
| Audio rooms (+ chat) | `$v/ui-cookbook/audio-room-with-chat.md` (use v10 `StreamMessageComposer` for Chat half) |
| Chat app with video calls (use v10 Chat APIs in [`video-patterns.md`](video-patterns.md) section 5) | `$v/ui-cookbook/chat-with-video.md` |
| Multiple simultaneous calls | `$v/advanced/multiple-simultaneous-calls-support.md`, `$v/ui-cookbook/multicall.md` |

### Ringing and push (run [`push.md`](push.md))

| Want to ... | Page in `$v` (`video/flutter`) |
|---|---|
| Ringing overview (outgoing, `ring()`, auto-drop) | `$v/advanced/incoming-calls/overview.md`, `$v/advanced/incoming-calls/ringing.md` |
| Push providers + push manager config | `$v/advanced/incoming-calls/providers-configuration.md` |
| Regular push, missed calls, device registration | `$v/advanced/incoming-calls/push-notifications.md` |
| iOS CallKit / VoIP | `$v/advanced/incoming-calls/callkit-integration.md` |
| Android FCM ringing + Telecom | `$v/advanced/incoming-calls/android-firebase-integration.md` |
| Incoming / outgoing call UI and customization | `$v/ui-cookbook/incoming-call.md`, `$v/outgoing-call.md`, `$v/advanced/incoming-calls/customization.md` |

### Production

| Want to ... | Page in `$v` (`video/flutter`) |
|---|---|
| Video filters / compositing | `$v/advanced/apply-video-filters.md`, `$v/ui-cookbook/video-compositing.md` |
| Background behavior / audio interruptions | `$v/advanced/background-modes.md`, `$v/advanced/handling-system-audio-interruptions.md` |
| Per-call preferences (timeouts, ringing drop) | `$v/advanced/call-preferences.md` |
| Session timers / call duration | `$v/ui-cookbook/session-timers.md`, `$v/ui-cookbook/call-duration.md` |
| Network drops / low bandwidth / quality | `$v/ui-cookbook/network-disruption.md`, `$v/ui-cookbook/low-bandwidth.md`, `$v/ui-cookbook/manual-video-quality-selection.md`, `$v/ui-cookbook/network-quality-indicator.md` |
| Call rating / stats | `$v/ui-cookbook/call-quality-rating.md`, `$v/guides/call-statistics.md` |
| Deep links (join via link) | `$v/advanced/deeplinking.md` |
| Troubleshooting | `$v/advanced/troubleshooting.md` |
| Upgrade from v0.x | `$v/migration-guides/1.0.0.md` |

---

## Feeds (`f=$(getstream docs activity-feeds/flutter)`)

`stream_feeds` (v3, plural) has **no pre-built UI**: the SDK gives you state objects, and you build the widgets (Twitter-style by default - see [`RULES.md`](RULES.md) "Feeds"). The deprecated `stream_feed` / `stream_feed_flutter_core` packages are a different API - never route to their docs.

Start with: `$f/_index.md`, `$f/installation.md`, `$f/state.md`, `$f/error-handling.md`.

| Want to ... | Page in `$f` (`activity-feeds/flutter`) |
|---|---|
| Built-in feed groups (user / timeline / notification / foryou / story / stories), get-or-create a feed | `$f/feeds.md` |
| Post / update / partial-update / delete activities | `$f/activities.md` |
| Query activities across feeds | `$f/query-activities.md` |
| Watch state in widgets (`StateNotifierBuilder`, `queryMore*`, dispose) | `$f/state.md` |
| Real-time events | `$f/events.md` |
| Likes / reactions | `$f/reactions.md` |
| Comments (threaded) | `$f/comments.md` |
| Bookmarks | `$f/bookmarks.md` |
| Follow / unfollow, batch follows | `$f/follows.md` |
| Notification feed (bell, seen / read) | `$f/notification-feeds.md` |
| Stories | `$f/stories.md` |
| Image / file uploads in a post | `$f/file-uploads.md` |
| @mentions / URL previews | `$f/user-mentions.md`, `$f/url-previews.md` |
| Pins / polls | `$f/pins.md`, `$f/polls.md` |
| Feed members / visibility | `$f/feed-members.md`, `$f/feed-and-activity-visibility.md` |
| Search feeds | `$f/search-for-feeds.md` |
| Aggregation / activity selectors (for-you) | `$f/aggregation.md`, `$f/activity-selectors.md` |
| Moderation | `$f/moderation.md` |
| Push notifications | `$f/push-notifications.md` |
| Best practices, performance, rate limits | `$f/best-practices.md`, `$f/performance.md`, `$f/rate-limits.md` |
| Version changes | `$f/roadmap-and-changelog.md` |

---

## Combined Chat + Video

Read the Chat + Video glue in [`video-patterns.md`](video-patterns.md) (aliased imports, one token, call id derived from the channel). Then route per product above. The integration narratives:

- Video side (`video/flutter`): `$v/ui-cookbook/chat-with-video.md`
- Chat side (`chat-sdk/flutter`): `$d/guides/adding-chat-to-video-livestreams.md`

---

## When the docs fall short: source code + example apps

For a specific customization or behavior the docs do not cover - an exact component-builder slot, a theme property, a default widget's `build()`, an undocumented option, or how a flow is really wired - read the **SDK source** and the **example apps**. The source is the final source of truth.

| SDK | Repo (github.com/GetStream/...) | Packages | Example apps |
|---|---|---|---|
| Chat | `stream-chat-flutter` | `packages/stream_chat`, `stream_chat_flutter_core`, `stream_chat_flutter`, `stream_chat_persistence`, `stream_chat_localizations` | `sample_app/`, each package's `example/` |
| Chat theming + base components | `stream-core-flutter` | `stream_core_flutter` (`StreamTheme`, `StreamComponentBuilders`, `StreamColorScheme`) | - |
| Video | `stream-video-flutter` | `packages/stream_video`, `stream_video_flutter`, `stream_video_push_notification`, `stream_video_filters` | `dogfooding/`, `packages/*/example/` |
| Feeds | `stream-feeds-flutter` | `packages/stream_feeds` | `sample_app/` |
| Stream Agents Dart SDK | `Agents` | `sdks/dart/stream_agents_core`, `sdks/dart/stream_agents_ui`, `sdks/dart/stream_agents_voice` | `examples/voice_agents/flutter_assistant` (read for patterns; build on the hosted router) |
| Generative UI renderers (used by Stream Agents' `uiBuilder`) | `stream-chat-flutter-ai` | `packages/stream_chat_flutter_ai` (`AIUIHost`), `packages/stream_chat_flutter_ai_a2ui`, `packages/stream_chat_flutter_ai_openui` | `packages/*/example/` |

How to search (prefer the version-accurate local checkout - no network, matches what the project compiles):

1. **Local pub cache** - the exact source for the project's pinned version:

   ```bash
   # The resolved versions:
   awk '/^  stream_/{n=$1} /^    version:/{if(n){print n,$2;n=""}}' pubspec.lock
   # The matching source (several versions can coexist - pick the one pubspec.lock names):
   ls -d "${PUB_CACHE:-$HOME/.pub-cache}"/hosted/pub.dev/stream_* 2>/dev/null
   # Grep for a slot or class inside the matching package directory:
   grep -rn "StreamComponentBuilders" "${PUB_CACHE:-$HOME/.pub-cache}"/hosted/pub.dev/stream_chat_flutter-*/lib
   ```

2. **GitHub** - for the example apps (not in pub.dev tarballs) and when no local pub cache exists. Read raw files from `raw.githubusercontent.com/GetStream/<repo>/<tag>/...`.

Match the version the project pins (`pubspec.lock`). Do not present source-derived APIs as if documented - say where you found them.
