# Stream Video - React Native Quick Reference

Mobile video calling, ringing, and livestreaming with `@stream-io/video-react-native-sdk` (v1 latest; v2 is beta).

## Install & Setup

Native WebRTC code is required: Expo apps must use a development build (`expo-dev-client`), never Expo Go. Android requires `minSdkVersion >= 24`.

```bash
# Expo
npx expo install @stream-io/video-react-native-sdk @stream-io/react-native-webrtc \
  @config-plugins/react-native-webrtc react-native-svg \
  @react-native-community/netinfo expo-build-properties

# Bare React Native CLI
yarn add @stream-io/video-react-native-sdk @stream-io/react-native-webrtc \
  react-native-svg @react-native-community/netinfo && npx pod-install
```

Expo `app.json` plugins (run `npx expo prebuild --clean` after editing):

```json
{
  "expo": {
    "plugins": [
      "@stream-io/video-react-native-sdk",
      ["@config-plugins/react-native-webrtc", {
        "cameraPermission": "$(PRODUCT_NAME) needs camera access for video calls",
        "microphonePermission": "$(PRODUCT_NAME) needs mic access for calls"
      }],
      ["expo-build-properties", { "android": { "minSdkVersion": 24 } }]
    ]
  }
}
```

Bare RN CLI: add `NSCameraUsageDescription` + `NSMicrophoneUsageDescription` in `Info.plist`, camera/audio/network/Bluetooth permissions in `AndroidManifest.xml`, and Java 8 `compileOptions` in `android/app/build.gradle`. Wrap your app root in `<GestureHandlerRootView>` and `<SafeAreaProvider>`.

## Client Init & Auth

Always use `StreamVideoClient.getOrCreateInstance()` once at the app root (above the navigator). Never call `new StreamVideoClient()` - a second instance breaks push and ringing.

```tsx
import { useEffect, useState } from "react";
import { StreamVideo, StreamVideoClient, User } from "@stream-io/video-react-native-sdk";

export function VideoRoot({ apiKey, user, children }: {
  apiKey: string; user: User; children: React.ReactNode;
}) {
  const [client, setClient] = useState<StreamVideoClient>();

  useEffect(() => {
    const tokenProvider = async () => fetchTokenFromServer(user.id);
    const c = StreamVideoClient.getOrCreateInstance({ apiKey, user, tokenProvider });
    setClient(c);
    return () => {
      c.disconnectUser().catch(console.error);
      setClient(undefined);
    };
  }, [apiKey, user.id]);

  if (!client) return null;
  return <StreamVideo client={client}>{children}</StreamVideo>;
}
```

## Creating & Joining Calls

Call types: `default`, `livestream`, `audio_room`, `audio_call`, `agent`. Pass `{ reuseInstance: true }` on destination call screens so ringing/deep-linked calls are not duplicated.

```tsx
const call = client.call("default", callId, { reuseInstance: true });
await call.join({ create: true });

// Guard cleanup leave because default hang-up already leaves (a second leave() throws)
if (call.state.callingState !== CallingState.LEFT) {
  await call.leave();
}
// Terminate for everyone (requires permission): await call.endCall();
```

## Call UI & Media Controls

Use `CallContent` for full active-call UI (`layout="grid"` or `"spotlight"`), `Lobby` for pre-join, and `ParticipantView` / `CallParticipantsList` for custom layouts.

```tsx
import {
  CallContent, CallingState, StreamCall, useCallStateHooks,
} from "@stream-io/video-react-native-sdk";

export function CallScreen({ call, onExit }: { call: Call; onExit: () => void }) {
  return (
    <StreamCall call={call}>
      <CallContent onHangupCallHandler={onExit} />
    </StreamCall>
  );
}

// Custom controls via useCallStateHooks():
const { useCameraState, useMicrophoneState, useParticipants, useCallCallingState } = useCallStateHooks();
const { camera, isMute: camOff } = useCameraState();
const { microphone, isMute: micOff } = useMicrophoneState();
// Toggle: await camera.toggle(); await microphone.toggle();
// Screen share: <ScreenShareToggleButton screenShareOptions={{ type: "broadcast", includeAudio: true }} />
```

## Ringing / Livestream Basics

```tsx
// Outgoing ring (fresh UUID per ring; include caller in members)
const call = client.call("default", crypto.randomUUID());
await call.getOrCreate({
  ring: true, video: true,
  data: { members: [{ user_id: myId }, { user_id: calleeId }] },
});

// Mount once at app root inside <StreamVideo> to handle incoming/outgoing rings:
const ringingCall = useCalls().find((c) => c.ringing);
// Render: <StreamCall call={ringingCall}><RingingCallContent /></StreamCall>
// Cancel/reject: await call.leave({ reject: true, reason: "decline" }); // or "cancel"

// Livestream: <LivestreamPlayer callType="livestream" callId={callId} /> (or HostLivestream / ViewerLivestream)
// Host go live: await call.goLive();
```

## Common Pitfalls

- **Real device testing**: iOS Simulators cannot capture audio or video; test calls and VoIP/CallKit pushes on physical devices.
- **Double `call.leave()` throws**: the built-in hang-up button already leaves; guard cleanup with `callingState !== CallingState.LEFT` and only navigate inside `onHangupCallHandler`.
- **Remounting `CallContent`**: avoid remounting `CallContent` mid-call, which can cause occasional audio loss.
- **Safe area double-padding**: pass insets via theme (`variants.insets` from `useSafeAreaInsets()`) rather than wrapping `CallContent` in `SafeAreaView`.
- **Background ringing mismatch**: `StreamVideoRN.setPushConfig`'s `createStreamVideoClient` must use the exact same options as your foreground client; iOS ringing uses VoIP/CallKit, Android uses FCM + Telecom.
- **Audio routing**: handled automatically on join/leave; do not call `callManager.start/stop` for regular calls.

## Deeper Docs

```bash
d=$(getstream docs video/react-native) # v1 latest (use video/react-native/v2 for v2 beta)
cat "$d/INDEX.md"
```
