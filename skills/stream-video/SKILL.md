---
name: stream-video
description: "Build, customize, review, and debug Stream Video & Audio calling, livestreams, audio rooms, screen sharing, recordings, transcriptions, and CallKit/VoIP ringing across all 6 Client SDKs (React, React Native, Swift/iOS, Kotlin/Android, Flutter, Unity) and all 7 Server SDKs (video/api). Includes read-only pre-launch livestream, two-person call, and platform integration reviews."
license: See LICENSE in repository root
metadata:
  author: GetStream
---

# Stream Video & Audio

**Official documentation is the source of truth.** Never guess Stream Video classes, hooks, call settings, or server payload fields from memory. Verify against `getstream docs` first.

## 1. Quickstart & Docs Lookup

`<id>` is ALWAYS the first positional argument; `search` is case-insensitive and auto-caches `<id>`. Never fetch `getstream.io` over HTTP when the CLI is available. Use `--outline`, `--section`, and `--lang` to avoid reading whole multi-language files:

```bash
getstream docs <id> --outline
getstream docs <id> <page> --section "<heading>" --lang <lang>
getstream docs search <id> "<symbol or topic>" --limit 6
```

### Client SDKs

| Platform | Package | CLI Doc ID | Deep Guide (read ONLY for your SDK) |
|---|---|---|---|
| **React (Web)** | `@stream-io/video-react-sdk` | `video/react` | [`sdks/react.md`](sdks/react.md) |
| **React Native / Expo** | `@stream-io/video-react-native-sdk` | `video/react-native` | [`sdks/react-native.md`](sdks/react-native.md) |
| **Swift / iOS** | `StreamVideo` + `StreamVideoSwiftUI` | `video/ios` | [`sdks/swift.md`](sdks/swift.md) |
| **Kotlin / Android** | `io.getstream:stream-video-android-ui-compose` | `video/android` | [`sdks/android.md`](sdks/android.md) |
| **Flutter** | `stream_video_flutter` | `video/flutter` | [`sdks/flutter.md`](sdks/flutter.md) |
| **Unity (C#)** | `com.getstream.video` (UPM git URL, pre-1.0) | `video/unity` | [`sdks/unity.md`](sdks/unity.md) |
| **Unreal** | *No Unreal Video SDK exists* | - | State honestly that Stream has no Unreal Video SDK (Chat only) |

### Server API (All 7 Languages)

- **CLI Doc ID:** `video/api` - filter to your language with `getstream docs video/api calls.md --lang <node|python|go|java|ruby|php|csharp>` (cuts 59 KB down to ~7 KB) instead of reading the full multi-language page. For server init & JWT minting, read `stream` -> `backend-sdks.md`. Report doc gaps with `getstream docs --feedback "<what was wrong or missing>"`.

## 2. Non-Negotiable Rules

1. **One client per app session (platform singletons):**
   - **React / RN:** Use `StreamVideoClient.getOrCreateInstance({ apiKey, user, tokenProvider })` - never `new StreamVideoClient(...)` (leaks connections in StrictMode). Never disconnect on child screen unmount.
   - **Swift / iOS:** Initialize `StreamVideo` once at app root; own `CallViewModel` as `@StateObject`; report every incoming VoIP push synchronously to CallKit (`sdks/swift.md`).
   - **Android:** Add `maven("https://stream-io-repo.com")`; build `StreamVideoBuilder(...).build()` once in `Application.onCreate()`; request `CAMERA` & `RECORD_AUDIO` runtime permissions before `call.join(...)` (`sdks/android.md`).
   - **Flutter:** Initialize `StreamVideo(...)` once before `runApp`; call `await StreamVideo.reset(disconnect: true)` before recreating on account switch (`sdks/flutter.md`).
   - **Unity:** `StreamVideoClient.CreateDefaultClient()` once on a persistent singleton; bind `ParticipantView` tracks or video/audio stay silent; leave active call -> disconnect -> dispose in `OnDestroy()`. **Platform limits:** NO WebGL or UWP; Android is ARM64-only (`IL2CPP`) (`sdks/unity.md`).
2. **Prebuilt UI & lobbies:** Use `VideoPreview` for lobbies (media state carries into `join()`), `SpeakerLayout`/`PaginatedGridLayout` + `CallControls` for calls, and `LivestreamPlayer` for livestream viewers. Side-by-side chat is a Stream Chat channel, never Video custom events.
3. **Event-driven state (never poll):** Load once with `call.get()`, then use reactive state (`useIsCallLive()`, `useCallEndedAt()`, `call.recording_ready`). Use `useParticipantCount()` (never `useParticipants().length`, truncated at 250). Raise hand is a permission request (`useRequestPermission()`), not a reaction. Use `muteAllUsers('audio')` server-side; use `blockUser()` + remove member instead of `kickUser()` alone; on exit screens check blocked -> kicked -> ended in order.
4. **Access & call types:** Built-in `default` and `livestream` are open; private calls require a custom call type granting `join-call` only to `call_member`. Prefer user JWTs over call tokens (`call_cids` survives member removal). Confirm app-wide writes via `stream` -> `cli-shared-rules.md`; call-type edits do not apply retroactively to existing calls.

## 3. CLI & Debugging

```bash
getstream status                                                  # verify linked app before app-wide writes
getstream api GetCallType --name default --jq '.grants'           # inspect call-type role grants
getstream api ListPermissions                                     # server permission names
getstream ingress rtmp|srt|whip                                   # test livestream ingest endpoints
getstream webhook --port 3000 --path /webhooks/stream             # forward signed call/recording webhooks
```

## 4. Specialized Workflows

Load ONLY when asked to review an existing Video integration (strictly read-only - do not edit files):

- **Review procedure & report format:** [`reviews/procedure.md`](reviews/procedure.md)
- **Call-pattern checklists:** [`reviews/livestream.md`](reviews/livestream.md), [`reviews/two-person.md`](reviews/two-person.md)
- **Platform checklists:** [React / RN](reviews/react.md), [Swift / iOS](reviews/swift.md), [Android](reviews/android.md), [Flutter](reviews/flutter.md)
