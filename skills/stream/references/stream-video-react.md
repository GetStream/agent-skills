# Stream Video - React Quick Reference

Web calling, audio rooms, and livestreaming with `@stream-io/video-react-sdk` (v1 latest; v2 is beta).

## Install & Setup

```bash
npm install @stream-io/video-react-sdk
```

Import the default stylesheet once at your app or call layout entry point (required for prebuilt UI components):

```tsx
import "@stream-io/video-react-sdk/dist/css/styles.css";
```

Next.js App Router: place `<StreamVideo>`, `<StreamCall>`, and all hooks inside `'use client'` modules.

## Client Init & Auth

Create one client per signed-in user at the app root using `StreamVideoClient.getOrCreateInstance()`. Mint tokens server-side and pass `tokenProvider` for automatic refresh.

```tsx
import { useEffect, useState } from "react";
import { StreamVideo, StreamVideoClient, User } from "@stream-io/video-react-sdk";

export function VideoProvider({ apiKey, user, children }: {
  apiKey: string; user: User; children: React.ReactNode;
}) {
  const [client, setClient] = useState<StreamVideoClient>();

  useEffect(() => {
    const tokenProvider = async () => {
      const res = await fetch("/api/token");
      return (await res.json()).token;
    };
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

Guest and anonymous users: `{ id: "guest-1", type: "guest" }` (no token) or `{ type: "anonymous" }` (optional call-scoped `call_cids` token; no WebSocket events).

## Creating & Joining Calls

Built-in call types: `default` (1:1 / group video), `livestream` (backstage + broadcast), `audio_room` (audio + speak permissions), `audio_call` (single-use ringing voice), `agent`.

```tsx
import { useEffect, useState } from "react";
import { Call, StreamCall, useStreamVideoClient } from "@stream-io/video-react-sdk";

const client = useStreamVideoClient();
const [call, setCall] = useState<Call>();

useEffect(() => {
  if (!client) return;
  const c = client.call("default", callId);
  c.join({ create: true }).catch(console.error);
  setCall(c);
  return () => {
    c.leave().catch(console.error);
    setCall(undefined);
  };
}, [client, callId]);
```

- Load without joining (e.g. lobby or waiting room): `await call.getOrCreate()` or `await call.get()`.
- Leave for yourself: `await call.leave()`. End for everyone (requires permission): `await call.endCall()`.

## Call UI & Media Controls

Wrap prebuilt UI in `<StreamCall>` and `<StreamTheme>`. Use `SpeakerLayout` or `PaginatedGridLayout` with `CallControls`, and `VideoPreview` in pre-join lobbies.

```tsx
import {
  CallControls, SpeakerLayout, StreamCall, StreamTheme, useCallStateHooks,
} from "@stream-io/video-react-sdk";

export function CallScreen({ call }: { call: Call }) {
  return (
    <StreamCall call={call}>
      <StreamTheme>
        <SpeakerLayout participantsBarPosition="right" />
        <CallControls />
      </StreamTheme>
    </StreamCall>
  );
}
```

Media controls & reactive state via `useCallStateHooks()`:

```tsx
const { useCameraState, useMicrophoneState, useScreenShareState, useParticipants, useParticipantCount } =
  useCallStateHooks();
const { camera, isMute: camOff } = useCameraState();
const { microphone, isMute: micOff } = useMicrophoneState();
const { screenShare } = useScreenShareState();
// Toggle: camera.toggle(), microphone.toggle(), screenShare.toggle()
// Custom tiles: participants.map((p) => <ParticipantView participant={p} key={p.sessionId} />)
```

## Ringing / Livestream Basics

```tsx
// Ringing (fresh UUID per ring; include caller in members)
const ringCall = client.call("default", crypto.randomUUID());
await ringCall.getOrCreate({
  ring: true, video: true,
  data: { members: [{ user_id: myId }, { user_id: calleeId }] },
});
// Watch via useCalls(); accept: await call.join(); reject: await call.leave({ reject: true, reason: "decline" });
// Livestream viewer: <LivestreamPlayer callType="livestream" callId={callId} />
// Host go-live: await call.goLive(); // read state via useIsCallLive() and useCallEndedAt()
```

## Common Pitfalls

- **Missing CSS import**: forgetting `@stream-io/video-react-sdk/dist/css/styles.css` leaves prebuilt layouts and controls unstyled.
- **Strict Mode double-init / inline `tokenProvider`**: use `StreamVideoClient.getOrCreateInstance()` at the app root, define `tokenProvider` inside the `useEffect`, and never guard an effect with a `useRef` flag (it skips the remount).
- **Disconnecting in a call screen**: call `call.leave()` on screen unmount; only call `client.disconnectUser()` at logout / root provider unmount.
- **Polling for live/ended state**: call `call.get()` once (which watches the call) and read `useIsCallLive()` / `useCallEndedAt()`.
- **Truncated participant counts**: `useParticipants()` caps at 250; use `useParticipantCount()` for totals and `sessionId` (not `userId`) as React keys.
- **Autoplay & permissions**: trigger `call.join()` from an explicit user click (lobby) so browser autoplay and camera/mic prompts succeed cleanly.

## Deeper Docs

```bash
d=$(getstream docs video/react) # v1 latest (use video/react/v2 for v2 beta)
cat "$d/INDEX.md"
```
