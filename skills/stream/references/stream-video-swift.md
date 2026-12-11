# Stream Video - Swift (iOS) Quick Reference

Native iOS video calling, CallKit ringing, and livestreaming with `stream-video-swift` (SwiftUI & UIKit, v1).

## Install & Setup

Install via Swift Package Manager (XCFrameworks/CocoaPods were dropped in 1.50.0):

```swift
// Package.swift (or Xcode -> File -> Add Package Dependencies)
.package(url: "https://github.com/GetStream/stream-video-swift.git", from: "1.50.0")
```

Link `StreamVideo` plus `StreamVideoSwiftUI` (and `StreamVideoUIKit` if using UIKit).

Required `Info.plist` keys (missing keys cause an immediate crash on first capture):
- `NSCameraUsageDescription` (`Privacy - Camera Usage Description`)
- `NSMicrophoneUsageDescription` (`Privacy - Microphone Usage Description`)
- For VoIP / CallKit background ringing: enable Background Modes (`Voice over IP`, `Remote notifications`, `Background processing`, `Audio, AirPlay, and Picture in Picture`).

## Client Init & Auth

Initialize `StreamVideo` (and `StreamVideoUI` for SwiftUI) once at app launch and store them in `@State` (in `App`) or on `AppDelegate`. Never create them in a SwiftUI `body`.

```swift
import SwiftUI
import StreamVideo
import StreamVideoSwiftUI

@main
struct MyApp: App {
    @State var streamVideo: StreamVideo
    @State var streamVideoUI: StreamVideoUI

    init() {
        let user = User(id: "alice", name: "Alice", imageURL: nil)
        let video = StreamVideo(
            apiKey: Config.apiKey,
            user: user,
            token: UserToken(rawValue: Config.initialToken),
            tokenProvider: { result in
                Task {
                    do { result(.success(UserToken(rawValue: try await fetchToken()))) }
                    catch { result(.failure(error)) }
                }
            }
        )
        _streamVideo = State(wrappedValue: video)
        _streamVideoUI = State(wrappedValue: StreamVideoUI(streamVideo: video))
    }

    var body: some Scene { WindowGroup { ContentView() } }
}
```

Explicit connect/disconnect (wait for disconnect before switching accounts): `try await streamVideo.connect()` and `await streamVideo.disconnect()`. Guest/anonymous users: `user: .guest("guest")` or `user: .anonymous`.

## Creating & Joining Calls

Call types: `"default"`, `"livestream"`, `"audio_room"`, `"audio_call"`, `"agent"`.

```swift
// Low-level Call API
let call = streamVideo.call(callType: "default", callId: "call-123")
try await call.join(create: true) // or try await call.create() then call.join()
call.leave()                      // local exit (sync)
// try await call.end()           // terminates call for everyone (needs permission)

// SwiftUI CallViewModel API
callViewModel.startCall(callType: "default", callId: "call-123", members: [])
callViewModel.joinCall(callType: "default", callId: "call-123")
callViewModel.hangUp()            // prefer hangUp() over call.leave() when using CallViewModel
```

## Call UI & Media Controls

Attach `CallModifier` to your root view with a single `@StateObject var callViewModel = CallViewModel()`; it automatically presents incoming, outgoing, and active `CallView` screens.

```swift
struct ContentView: View {
    @StateObject var callViewModel = CallViewModel()

    var body: some View {
        Button("Join") { callViewModel.joinCall(callType: "default", callId: "call-123") }
            .modifier(CallModifier(viewModel: callViewModel))
            .alert("Call Error", isPresented: $callViewModel.errorAlertShown) {
                Button("OK", role: .cancel) {}
            } message: { Text(callViewModel.error?.localizedDescription ?? "") }
    }
}
```

Media & state access:
- Via `CallViewModel`: `toggleCameraEnabled()`, `toggleMicrophoneEnabled()`, `toggleCameraPosition()`, `callParticipants`, `callSettings`, `callViewModel.call?.state`.
- Via `Call`: `try await call.camera.enable()` / `.disable()` / `.flip()`, `try await call.microphone.toggle()`, `try await call.speaker.toggleSpeakerPhone()`.
- Custom UI: swap slots via `ViewFactory` (`makeCallView`, `makeCallControlsView`, `makeVideoParticipantsView`), or render tracks directly with `VideoCallParticipantView` / `VideoRendererView`.

## Ringing / Livestream Basics

```swift
// Ringing (fresh UUID per ring; CallKit + PushKit handles background VoIP pushes)
let ringCall = streamVideo.call(callType: "default", callId: UUID().uuidString)
try await ringCall.create(members: [Member(userId: "alice"), Member(userId: "bob")], ring: true)
// Or join first, then ring: callViewModel.joinAndRingCall(callType: "default", callId: id, members: members, video: true)

// Livestream host & viewer
let live = streamVideo.call(callType: "livestream", callId: "live-1")
try await live.join(create: true)
try await live.goLive()          // end backstage; stopLive() returns to backstage
// Viewer drop-in (WebRTC or HLS): LivestreamPlayer(type: "livestream", id: "live-1", enableHLSPlayback: true)
```

## Common Pitfalls

- **Chat + Video name collisions**: `User`, `Token`/`UserToken`, `ViewFactory`, and `@Injected` collide across `StreamChatSwiftUI` and `StreamVideoSwiftUI`; never import both SDKs in the same Swift file (isolate in `ChatService.swift` and `VideoService.swift`).
- **`StreamVideoUI` must exist before views render**: missing `StreamVideoUI` or storing it in a plain `let` inside `App` (instead of `@State`) causes `fatalError` or re-initialization on redraw.
- **Missing `import StreamVideo`**: importing only `StreamVideoSwiftUI` fails to resolve `User`, `UserToken`, `Call`, and `CallParticipant`.
- **Reading `CallState.shared`**: always observe `callViewModel.call?.state` (or `call.state`), never a global singleton, and own `CallViewModel` once as `@StateObject`.
- **VoIP/CallKit testing & APNs mismatch**: PushKit/CallKit only works on real devices; `apn_development` on the Stream push provider must match debug (`true`) vs TestFlight/App Store (`false`).

## Deeper Docs

```bash
d=$(getstream docs video/ios)
cat "$d/INDEX.md"
```
