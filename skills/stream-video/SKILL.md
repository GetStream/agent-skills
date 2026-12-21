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

Read your platform guide (table below) and the start pages it names, write the code from them, then verify what they do not show in ONE search. `<id>` is ALWAYS the first positional argument:

```bash
cat "$(getstream docs <id> <page>)"                              # a start page, whole
getstream docs <id> <page> --section "<heading>" --lang <lang>   # sections (repeat --section), one language
getstream docs search <id> "<A> <B> <C>" --limit 6               # several symbols, one call
getstream docs <id> --outline                                    # start pages, then the page list
```

Read whole only the start pages named for your SDK. Never browse the docs cache directory, read whole multi-language files, or fetch `getstream.io` over HTTP when the CLI is available.

### Client SDKs

| Platform | Package | CLI Doc ID | Deep Guide (read ONLY for your SDK) |
|---|---|---|---|
| **React (Web)** | `@stream-io/video-react-sdk` | `video/react` | [`sdks/react.md`](sdks/react.md) |
| **React Native / Expo** | `@stream-io/video-react-native-sdk` | `video/react-native` | [`sdks/react-native.md`](sdks/react-native.md) |
| **Swift / iOS** | `GetStream/stream-video-swift` (SPM) | `video/ios` | [`sdks/swift.md`](sdks/swift.md) |
| **Kotlin / Android** | `io.getstream:stream-video-android-ui-compose` | `video/android` | [`sdks/android.md`](sdks/android.md) |
| **Flutter** | `stream_video_flutter` | `video/flutter` | [`sdks/flutter.md`](sdks/flutter.md) |
| **Unity (C#)** | `io.getstream.video` (UPM git URL) | `video/unity` | [`sdks/unity.md`](sdks/unity.md) |
| **Unreal** | *No Unreal Video SDK exists* | - | State honestly that Stream has no Unreal Video SDK (Chat only) |

### Server API (All 7 Languages)

- **CLI Doc ID:** `video/api` - read the start page first, `getstream docs video/api _index.md --lang <node|python|go|java|ruby|php|csharp>` (install, client, tokens, create a call, members; 11-14 KB), then by section: `getstream docs video/api calls.md --section "<heading>" --lang <lang>`. For server init & JWT minting, read `stream` -> `backend-sdks.md`. Report doc gaps with `getstream docs --feedback "<what was wrong or missing>"`.

## 2. Non-Negotiable Rules

1. **One client per app session; read your platform guide first:** Create the Video client once at the app root and never disconnect it when a child screen unmounts. `sdks/<platform>.md` (table above) holds that SDK's start pages, singleton call, permissions, ringing and platform limits. They are not repeated here.
2. **Prebuilt UI & lobbies:** Use the SDK's preview component for a lobby (camera and microphone state carries into the call), its call layouts and call controls for the call, and its livestream player for viewers. Side-by-side chat is a Stream Chat channel, never Video custom events.
3. **Event-driven state (never poll):** Load a call once, then read live, ended and recording state from the SDK's reactive call state and call events. Count participants with the SDK's participant count, never the length of the participants list (it stops at 250). Raise hand is a permission request, not a reaction. Mute everyone with the server-side call. A kick alone lets a user rejoin: block the user and remove the member. On exit screens check blocked -> kicked -> ended in order.
4. **Access & call types:** Built-in `default` and `livestream` are open; private calls require a custom call type granting `join-call` only to call members. Prefer user JWTs over call tokens (a call token still joins after the member is removed). Confirm app-wide writes via `stream` -> `cli-shared-rules.md`; call-type edits do not apply retroactively to existing calls.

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
