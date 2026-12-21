# Stream Video - React Native & Expo

**Docs lead:** Read the start pages first, write the code from them, then verify what they do not show in ONE search:

```bash
cat "$(getstream docs video/react-native setup/installation/expo.md)"   # packages, config plugin (bare RN: setup/installation/react-native.md)
cat "$(getstream docs video/react-native basics/quickstart.md)"         # client, call, rendering, UI components
getstream docs search video/react-native "<A> <B> <C>" --limit 6
```

## Non-Negotiable React Native / Expo Video Pitfalls

1. **Native dev build required (never Expo Go):** `@stream-io/video-react-native-sdk` requires native WebRTC modules. Install every peer listed on the installation page, add its config plugin, and run a development build (`npx expo prebuild`), never Expo Go.
2. **One client at app root:** Create the client once with `StreamVideoClient.getOrCreateInstance(...)` - never `new StreamVideoClient(...)` inside a screen, and never `disconnectUser()` when a child unmounts. In TypeScript, type a signed-in user as `Extract<User, { type?: "authenticated" }>` (or narrow `user.type`) and pass `token` or `tokenProvider` as a definite value (`guides/client-auth.md`).
3. **Incoming calls & ringing:** Register push/VoIP listeners at the headless entry point (`index.js`, outside React components) so a killed app still rings on iOS and Android (`advanced/incoming-calls/overview.md`, `advanced/incoming-calls/ringing-setup/expo.md`, or `react-native.md` for bare RN).
4. **Prebuilt UI & large calls:** Use `CallContent` / layouts / `CallControls` (`ui-components/call/call-content.md`). Count a large audience with `useParticipantCount()`, never `participants.length` (capped at 250; `guides/call-and-participant-state.md`). Call `blockUser()` + remove member instead of kick alone (`guides/permissions-and-moderation.md`). Never poll for recordings (`advanced/recording.md`).
5. **Permissions & verification:** Declare iOS `NSCameraUsageDescription` / `NSMicrophoneUsageDescription` and Android `CAMERA` / `RECORD_AUDIO` / foreground-service permissions before the first native build (`guides/native-permissions.md`). For simulator verification traps, read `stream` -> `simulator-verification.md`.
