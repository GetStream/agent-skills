# Video Integration Review - Swift / iOS

Check alongside [`procedure.md`](procedure.md). The current API for each point is in `video/ios`: `basics/quickstart.md`, `advanced/incoming-calls/callkit-integration.md` and `guides/client-auth.md`.

- **Lifecycle and ownership:** Flag a video client or call view model constructed inside a SwiftUI view body or a computed property, and bridge or manager wrappers between the views and the SDK.
- **CallKit and PushKit compliance:** Flag any VoIP push handler that can return without synchronously reporting a new incoming call to CallKit (iOS terminates the app and suppresses future VoIP pushes). Flag manual audio session configuration that fights the SDK's CallKit handling.
- **Permissions and Info.plist:** Confirm the camera and microphone usage descriptions and the VoIP and audio background modes are present in `Info.plist`.
- **Auto-leave and logout:** Verify 1:1 calls end or are left cleanly when the peer disconnects (no orphaned active sessions) and the client is disconnected before switching accounts.
- **Swift 6 concurrency:** Flag unchecked-sendable and unsafe non-isolated annotations that hide data races across call callbacks.
