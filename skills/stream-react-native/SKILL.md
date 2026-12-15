---
name: stream-react-native
description: "Build, integrate, audit, or upgrade Stream Chat, Video, and Feeds in React Native CLI and Expo / Expo Router apps, and answer RN / Expo how-to questions about them. Scaffold a new app, add Stream to an existing project, review an integration, upgrade an SDK major, or migrate from Sendbird (@sendbird/chat, @sendbird/uikit-react-native). Covers channel lists, messages, MessageComposer, threads, the attachment picker, audio messages, offline support, push notifications, video calls, CallContent and ParticipantView, ringing, livestreams, audio rooms, StreamFeeds activity / timeline / notification feeds, comments, reactions, follows, and theming or matching a design, with stream-chat-react-native, stream-chat-expo, @stream-io/video-react-native-sdk, and @stream-io/feeds-react-native-sdk. For AI assistants and voice agents on Stream Agents, use stream-agents skill directly (which pairs with this skill's stream-agents.md). React Native and Expo only - web React uses stream-react."
license: See LICENSE in repository root
metadata:
  author: GetStream
---

# Stream React Native

## Docs (CLI First - Zero Web Fetches)

Don't write Stream SDK code from memory. Read local single-SDK docs via `getstream docs`:

```bash
d=$(getstream docs chat-sdk/react-native)
cat "$d/INDEX.md"
getstream docs search chat-sdk/react-native "ChannelList" --limit 6   # when supported
```

- **Client & UI:** `chat-sdk/react-native` (UI), `chat/react-native` (low-level client/filters/permissions), `video/react-native`, `activity-feeds/react-native`, `agents/react-native`.
- **Node.js backend:** `chat/node`, `activity-feeds/node`, `moderation/node`, `agents/typescript`.
- **Version pinning:** Chat majors differ deeply - pin the installed major and pass `chat-sdk/react-native/v<major>` (follow `chat-versions.md`). Video versions too (`video/react-native/v<major>` when not Latest).
- **Stream Agents:** Jump straight to `stream-agents` skill + `stream-agents.md` (`d=$(getstream docs agents/react-native)`).
- A how-to question needs no setup: answer from the pinned major's docs and state the major.

## Setup

Start with `getstream init` and `getstream env --target expo` (writes `EXPO_PUBLIC_STREAM_API_KEY` to `.env` - move next to `package.json` if the app lives in a subfolder; restart Metro with `--clear` after edits). Bare RN CLI puts the public API key in app config, never the secret.

Default for new apps: Expo (`npx create-expo-app@latest`, Expo Router). In existing apps, detect and keep the lane (Expo vs RN CLI, Router vs React Navigation, package manager).

Install SDKs (use `npx expo install` on Expo; never bump an existing Stream major):
- **Chat:** `stream-chat` + ONE wrapper (`stream-chat-expo` on Expo OR `stream-chat-react-native` on RN CLI, never both; see `chat-versions.md`)
- **Video:** `@stream-io/video-react-native-sdk`
- **Feeds:** `@stream-io/feeds-react-native-sdk`
- **Stream Agents:** `@stream-io/stream-agents` + `@stream-io/stream-agents-react-native` (`stream-agents.md`)
- **Server-side:** `@stream-io/node-sdk`

For app-wide `getstream api` writes, Development call-type creation, Video `UpdateApp` `video_primary_use_case`, and Video call-membership/permission rules, follow stream skill's `cli-shared-rules.md`.

## Auth & Client Lifecycle

- **Tokens:** Mint server-side from your authenticated session (never trust a client-supplied `user_id`; never ship `STREAM_API_SECRET` in bundle, `app.json`, or native config). Without a backend in dev, mint test user tokens with `getstream token <user_id>` into a `__DEV__`-gated gitignored module (never disable auth checks).
- **Login first:** Start with a login screen; don't auto-connect or seed demo content on boot.
- **Mount once at app root:** `GestureHandlerRootView` > `SafeAreaProvider` > Stream providers (`OverlayProvider` above navigator) > navigator. Pass IDs (`channel.cid`, call id) in navigation params, never SDK instances.
- **Cleanup:** Never call `disconnectUser()` in a screen unmount (kills shared client). Call screen cleanup is guarded `call.leave()`. Channel screens need no `stopWatching()` on unmount (channel list still needs events).
- **Client hooks:** Chat: `useCreateChatClient()`; Feeds: `useCreateFeedsClient()`; Video: `StreamVideoClient.getOrCreateInstance()` in root `useEffect` (never `new StreamVideoClient()`).
- **Land on list/lobby/feed:** Request camera/mic permission only on explicit Join / Go Live.

Read [`building-pitfalls.md`](building-pitfalls.md) before writing custom overrides, native Expo/Reanimated config, keyboard/picker insets, offline Chat, Feeds, Video ringing, or Moderation rules.

## Workflows & Routing

- **Verify on device/simulator:** Type-check (never piped), build native (`expo-dev-client`, never Expo Go), drive real taps/long-presses/send with 2 users following [`simulator-verification.md`](simulator-verification.md).
- **Audit / review:** Read-only against docs + `advanced/integration-best-practices.md` + stream skill's `integration-review.md`.
- **Upgrade SDK major:** Follow `chat-versions.md` (one major per pass) + native prerequisite order (`pod install` / `npx expo prebuild --clean`). Feeds v2 -> v3 uses `stream-feeds-migration`.
- **Match a reference design:** Explicit screenshot/Figma -> [`design-matching.md`](design-matching.md) (see stream skill's `cli-shared-rules.md` for named-app cues).
- **Migrate from Sendbird:** Code -> [`sendbird-migration.md`](sendbird-migration.md); data -> stream skill's `sendbird-data-migration.md`.
- **AI assistants & voice agents:** Always Stream Agents (`stream-agents` skill + [`stream-agents.md`](stream-agents.md)); never `stream-chat-react-native/ai-components` or client LLM keys.
- **Moderation:** Follow stream skill's `cli-shared-rules.md` & `moderation.md`.

## Complementary Skills

If installed, `vercel-react-native-skills` and `expo/skills` help with general RN/Expo performance and EAS; this skill wins on Stream client lifecycle, `WithComponents` overrides, and development-build requirements.
