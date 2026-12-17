# Stream Video - React Native & Expo

**Docs lead:** Fetch and search `video/react-native` (start at `$d/INDEX.md` and `$d/setup/installation.md`) before writing code:

```bash
d=$(getstream docs video/react-native)
getstream docs search video/react-native "<symbol>" --limit 6
```

## Non-Negotiable React Native / Expo Video Pitfalls

1. **Native dev build required (never Expo Go):** `@stream-io/video-react-native-sdk` requires native WebRTC modules (`@stream-io/react-native-webrtc`, `react-native-incall-manager`, `@notifee/react-native`). Use Expo config plugins + `npx expo prebuild` / development build, never Expo Go.
2. **Singleton client (`getOrCreateInstance`):** Always initialize via `StreamVideoClient.getOrCreateInstance({ apiKey, user, tokenProvider })` once at app root - never `new StreamVideoClient(...)` inside a screen or `disconnectUser()` on child unmount. In TypeScript, when passing `token` or `tokenProvider`, type `user` as `{ id: string; name?: string; image?: string; type?: 'authenticated' }` (not the un-narrowed `User` union, because `GuestUser` forbids `token`/`tokenProvider`).
3. **Incoming calls & ringing:** Register push/VoIP listeners at the headless entry point (`index.js`, outside React components) so killed-state ringing works on both iOS (CallKit / PushKit) and Android (FCM + CallKeep/Notifee). See `$d/incoming-calls/` in `video/react-native`.
4. **Prebuilt UI & large calls:** Use `CallContent`, `SpeakerLayout`/`PaginatedGridLayout`, and `CallControls`; count large audiences with `useParticipantCount()` (never `useParticipants().length`, truncated at 250); use `blockUser()` + member removal instead of `kickUser()` alone; never poll `listRecordings()`.
5. **Permissions & verification:** Declare iOS `NSCameraUsageDescription` / `NSMicrophoneUsageDescription` and Android `CAMERA` / `RECORD_AUDIO` / foreground service permissions before first native build. For simulator verification traps, read `stream` -> `simulator-verification.md`.
