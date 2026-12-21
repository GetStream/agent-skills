# Stream Video - React Native & Expo

**Docs lead:** Read the start pages first, write the code from them, then verify what they do not show in ONE search:

```bash
cat "$(getstream docs video/react-native setup/installation/expo.md)"   # packages, config plugin (bare RN: setup/installation/react-native.md)
cat "$(getstream docs video/react-native basics/quickstart.md)"         # client, call, rendering, UI components
getstream docs search video/react-native "<A> <B> <C>" --limit 6
```

## Non-Negotiable React Native / Expo Video Pitfalls

1. **Native dev build required (never Expo Go):** `@stream-io/video-react-native-sdk` needs native WebRTC modules. Install every package the installation page lists, add its config plugin and run a development build (`npx expo prebuild`), never Expo Go.
2. **One client at the app root:** Create the client once with the get-or-create factory the quick start shows - never with its constructor inside a screen, and never disconnect it when a child unmounts. In TypeScript, type a signed-in user as an authenticated user (the SDK's broad user type also covers guests, which take no token) and pass the token or the token provider as a definite value: `guides/client-auth.md`.
3. **Incoming calls and ringing:** Register push and VoIP listeners at the headless entry point (`index.js`, outside React components) so a killed app still rings on iOS and Android. Pages: `advanced/incoming-calls/overview.md`, then `advanced/incoming-calls/ringing-setup/expo.md` (bare RN: `react-native.md` in that folder).
4. **Prebuilt UI and large calls:** Use the SDK's call content, layouts and controls (`ui-components/call/call-content.md`). Count a large audience with the participant count hook, never the length of the participants list, which stops at 250 (`guides/call-and-participant-state.md`). Block a user and remove the member instead of a kick alone (`guides/permissions-and-moderation.md`). Never poll for recordings (`advanced/recording.md`).
5. **Permissions and verification:** Declare the iOS camera and microphone usage descriptions and the Android camera, audio and foreground service permissions before the first native build (`guides/native-permissions.md`). For simulator verification traps, read `stream` -> `simulator-verification.md`.
