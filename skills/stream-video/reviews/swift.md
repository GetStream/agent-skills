# Video Integration Review - Swift / iOS

Check alongside [`procedure.md`](procedure.md):

- **Lifecycle & ownership:** Flag `StreamVideo` or `CallViewModel` constructed inside SwiftUI `View.body` or computed properties, or unnecessary `VideoCallBridge`/`CallManager` wrappers.
- **CallKit & PushKit compliance:** Flag any VoIP push handler (`PKPushRegistry`) that can return without synchronously calling `CXProvider.reportNewIncomingCall` (iOS terminates the app and suppresses future VoIP pushes). Flag manual `AVAudioSession` configuration fighting `CallKitManager`.
- **Permissions & Info.plist:** Confirm `NSCameraUsageDescription`, `NSMicrophoneUsageDescription`, and `UIBackgroundModes` (`voip`, `audio`) are present.
- **Auto-leave & logout:** Verify 1:1 calls end/leave cleanly when the peer disconnects (avoiding orphaned active sessions) and `logOut()` completes before switching accounts.
- **Swift 6 concurrency:** Flag `@unchecked Sendable` or `nonisolated(unsafe)` hacks hiding data races across call callbacks.
