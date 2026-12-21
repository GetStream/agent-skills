# Stream Video - Swift / iOS

**Docs lead:** Read the start pages first, write the code from them, then verify what they do not show in ONE search:

```bash
cat "$(getstream docs video/ios basics/installation.md)"   # SPM package, permissions, push
cat "$(getstream docs video/ios basics/quickstart.md)"     # client setup, token provider, call view
getstream docs search video/ios "<A> <B> <C>" --limit 6
```

## Non-Negotiable Swift / iOS Video Pitfalls

1. **Client & `CallViewModel` ownership:** Create `StreamVideo` once at app launch. Keep `@StateObject var viewModel = CallViewModel()` on the root call view and read call state from it directly - add no extra bridge/manager layer between views and the SDK (a thin holder is fine when one app combines Chat and Video).
2. **Prebuilt UI & permissions:** Use SwiftUI call views by default. `CallContainer(viewFactory:viewModel:)` takes no trailing content closure - place sibling views beside it in a `ZStack`/`VStack` (`ui-components/call/call-container.md`). Add `NSCameraUsageDescription` and `NSMicrophoneUsageDescription` to `Info.plist` (`basics/installation.md --section "Permissions"`).
3. **CallKit + PushKit VoIP ringing:**
   - Let the SDK own PushKit and CallKit. Read `advanced/incoming-calls/callkit-integration.md --section "iOS app integration"` before writing a custom `PKPushRegistryDelegate`: it shows `CallKitAdapter`, push provider names in `PushNotificationsConfig`, and VoIP device token registration/removal.
   - Outgoing ring: call `call.create(members: ..., ring: true)` (`advanced/incoming-calls/ringing.md`).
   - Apple requires **every** incoming VoIP push to report a new incoming call to CallKit synchronously - failing to report causes iOS to terminate the app and stop delivering VoIP pushes.
   - Configure the APNs push provider via `getstream api UpsertPushProvider` after confirming the target app with `getstream status`.
   - Do not configure `AVAudioSession` manually alongside the SDK's CallKit handling (`advanced/audio-session-policies.md`).
4. **Teardown & account switch:** Leave the active call on exit (`endCall()` for hosts) and call `disconnect()` before signing in another user. A `TokenProvider` completes with `UserToken`, not a raw `String` (`guides/client-auth.md`).
5. **Pre-launch review:** See [`../reviews/swift.md`](../reviews/swift.md) and [`../reviews/two-person.md`](../reviews/two-person.md).
