# Stream Video - Flutter Quick Reference

Cross-platform Flutter calling, CallKit/FCM ringing, and livestreaming with `stream_video_flutter` (v1).

## Install & Setup

```bash
flutter pub add stream_video_flutter
# Optional: flutter pub add stream_video_push_notification stream_video_screen_sharing
```

Native platform setup:
- **iOS**: set `IPHONEOS_DEPLOYMENT_TARGET = 15.0` (or `>= 14.0` for `stream_video_flutter` / `stream_video_push_notification`; `15.0` if pairing with Firebase) in `ios/Runner.xcodeproj/project.pbxproj` (and `ios/Podfile` if present). Add `NSCameraUsageDescription`, `NSMicrophoneUsageDescription`, and `UIBackgroundModes` (`audio`, `voip`, `remote-notification`, `processing`) to `Info.plist`.
- **Android**: set `minSdk = maxOf(24, flutter.minSdkVersion)` in `android/app/build.gradle.kts`, declare `CAMERA`, `RECORD_AUDIO`, `MODIFY_AUDIO_SETTINGS`, `ACCESS_NETWORK_STATE` (plus `BLUETOOTH_CONNECT`) in `AndroidManifest.xml`, and request camera/mic runtime permissions (e.g. via `permission_handler`) before joining.

## Client Init & Auth

Construct `StreamVideo(...)` once at app startup (after `WidgetsFlutterBinding.ensureInitialized()`). It registers a singleton accessible via `StreamVideo.instance`.

```dart
import 'package:stream_video_flutter/stream_video_flutter.dart';

Future<void> initVideo(String apiKey, String userId) async {
  StreamVideo(
    apiKey,
    user: User.regular(userId: userId, name: 'Alice'),
    tokenLoader: (id) async => await fetchTokenFromServer(id), // auto-refreshes on expiry
    options: const StreamVideoOptions(
      muteVideoWhenInBackground: true, // set false if PiP is configured
    ),
  );
}

// Account switch / logout: MUST reset before constructing a new StreamVideo(...)
await StreamVideo.reset(disconnect: true);
```

Guest users: `User.guest(userId: ..., name: ...)` (read `StreamVideo.instance.currentUser.id` after `connect()` because the server assigns a generated id). Anonymous viewers need a `call_cids`-scoped token and cannot open a WebSocket.

## Creating & Joining Calls

Call types: `StreamCallType.defaultType()`, `StreamCallType.liveStream()`, `StreamCallType.audioRoom()`, `StreamCallType.custom('...')`.

```dart
final call = StreamVideo.instance.makeCall(
  callType: StreamCallType.defaultType(),
  id: 'call-123',
);

// join() always sends create: true and returns Result (does not throw)
final result = await call.join(
  connectOptions: CallConnectOptions(
    camera: TrackOption.enabled(),
    microphone: TrackOption.enabled(),
  ),
);
if (result.isFailure) {
  debugPrint('Join failed: ${result.getErrorOrNull()?.message}');
}

await call.leave(); // local exit (call in dispose() as a safety net)
// await call.end(); // terminates for everyone (requires permission)
```

## Call UI & Media Controls

Use `StreamCallContainer` for a full drop-in call screen (incoming, outgoing, and active call with AppBar, participants, and controls), or `StreamCallContent` + `StreamCallControls` inside a custom scaffold.

```dart
class CallScreen extends StatelessWidget {
  const CallScreen({super.key, required this.call});
  final Call call;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: StreamCallContainer(call: call),
    );
  }
}
```

Media controls live directly on `Call` (there are no `call.camera` / `call.microphone` objects), and state is a `StateEmitter`:

```dart
await call.setCameraEnabled(enabled: !call.state.value.localParticipant!.isVideoEnabled);
await call.setMicrophoneEnabled(enabled: !call.state.value.localParticipant!.isAudioEnabled);
await call.flipCamera();
await call.setScreenShareEnabled(enabled: true); // needs CallPermission.screenshare

// Reactive state: call.state.value (snapshot), call.state.asStream(), or PartialCallStateBuilder
// Remote participants are call.state.value.otherParticipants; render with StreamVideoRenderer(videoTrackType: SfuTrackType.video)
```

## Ringing / Livestream Basics

```dart
// Outgoing ring (fresh UUID per ring; never ring yourself)
final ringCall = StreamVideo.instance.makeCall(callType: StreamCallType.defaultType(), id: Uuid().v4());
await ringCall.getOrCreate(memberIds: ['alice', 'bob'], ringing: true, video: true);
// Listen in foreground: StreamVideo.instance.state.incomingCall.listen((c) => ...);
// Cancel/decline: await call.reject(reason: CallRejectReason.decline()); // reject also leaves

// Livestream host & viewer
final live = StreamVideo.instance.makeCall(callType: StreamCallType.liveStream(), id: 'live-1');
await live.getOrCreate(members: [MemberRequest(userId: myId, role: 'host')]);
await live.join();
await live.goLive(); // check live status via call.state.value.isBackstage and endedAt
// Viewer drop-in: LivestreamPlayer(call: live)
```

## Common Pitfalls

- **Re-constructing `StreamVideo(...)` throws**: call `await StreamVideo.reset(disconnect: true)` before creating a new client on user switch.
- **Ignoring `Result` from `join()` / `getOrCreate()`**: they return `Result` instead of throwing; always check `isFailure` / `fold`.
- **`CallConnectOptions` defaults omit tracks**: any omitted field defaults to disabled; pass both `camera: TrackOption.enabled()` and `microphone: TrackOption.enabled()` explicitly (never `const CallConnectOptions(...)`).
- **`LivestreamPlayer` pops the route on end**: its default `onCallDisconnected` pops navigation when the host ends the stream; pass a custom `onCallDisconnected` to keep ended UI/recordings visible.
- **No `call.camera` / `call.microphone` or `remoteParticipants`**: use `call.setCameraEnabled(...)`, `call.setMicrophoneEnabled(...)`, and `call.state.value.otherParticipants`.
- **Chat + Video name collision**: both packages export `User`; alias imports (`as chat`, `as video`).

## Deeper Docs

```bash
d=$(getstream docs video/flutter)
cat "$d/INDEX.md"
```
