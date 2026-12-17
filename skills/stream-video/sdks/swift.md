# Stream Video - Swift / iOS

**Docs lead:** Always fetch and search `getstream docs video/ios` before writing code:

```bash
d=$(getstream docs video/ios)
getstream docs search video/ios "<symbol or topic>" --limit 6
```

## Non-Negotiable Swift / iOS Video Pitfalls

1. **Client & ViewModel ownership:** Initialize `StreamVideo` once at app launch (`AppDelegate` / app root). Own `CallViewModel` as a `@StateObject` on the root call view and read `callViewModel.call?.state` directly - do not introduce `VideoCallBridge` or `CallManager` wrapper layers (only a thin file-isolation holder is acceptable when combining Chat + Video in one app).
2. **Prebuilt UI & permissions:** Use `StreamVideoSwiftUI` views (`CallContainer(viewFactory: DefaultViewFactory.shared, viewModel: callViewModel)` - takes no trailing content closure; compose siblings in a `ZStack`, `CallView`, `ParticipantsView`) by default. Add `NSCameraUsageDescription` and `NSMicrophoneUsageDescription` to `Info.plist`.
3. **CallKit + PushKit VoIP ringing:**
   - Register VoIP push via PushKit (`PKPushRegistry`) and pass credentials/device token to Stream Video's push coordinator (verify exact `PushNotificationConfig` / `VoIPPushManager` API in `$d`).
   - Apple requires **every** incoming VoIP push to report a new incoming call to `CXProvider.reportNewIncomingCall` synchronously - failing to report causes iOS to terminate the app and stop delivering future VoIP pushes.
   - Configure APNs push provider via CLI (`getstream api UpsertPushProvider`) after confirming the target app with `getstream status`.
   - Handle CallKit audio session activation/deactivation callbacks (`provider(_:didActivate:)` / `didDeactivate`) through the SDK's `CallKitManager` rather than configuring `AVAudioSession` manually in parallel.
4. **Teardown & account switch:** Leave active calls (`call.leave()` or `call.end()` for hosts) on exit and await `StreamVideo.logOut()` before signing in another user.
5. **Pre-launch review:** See [`../reviews/swift.md`](../reviews/swift.md) and [`../reviews/two-person.md`](../reviews/two-person.md).
