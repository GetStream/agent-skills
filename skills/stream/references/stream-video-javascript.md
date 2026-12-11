# Stream Video - JavaScript Quick Reference

Framework-agnostic browser SDK (`@stream-io/video-client`, v1 latest; v2 is beta) with RxJS observables and DOM media binding.

## Install & Setup

```bash
npm install @stream-io/video-client
```

No CSS or UI components ship with this package; you manage DOM `<video>` / `<audio>` elements directly (or use `@stream-io/video-react-sdk` for React UI).

## Client Init & Auth

Use `StreamVideoClient.getOrCreateInstance()` (or `new StreamVideoClient()`) with a server-minted `token` or `tokenProvider` (auto-refreshes on expiry).

```ts
import { StreamVideoClient, User } from "@stream-io/video-client";

const user: User = { id: "sara", name: "Sara" };
const tokenProvider = async () => {
  const res = await fetch("/api/token");
  if (!res.ok) throw new Error(`Token failed: ${res.status}`);
  return (await res.json()).token;
};

const client = StreamVideoClient.getOrCreateInstance({
  apiKey: "your-api-key",
  user,
  tokenProvider,
  options: { rejectCallWhenBusy: false },
});

// Manual connect alternative:
// const client = new StreamVideoClient({ apiKey });
// await client.connectUser(user, token);

// Cleanup on sign-out:
await client.disconnectUser();
```

Guest: `{ id: "guest-1", type: "guest" }` (no token). Anonymous: `{ type: "anonymous" }` (optional call-scoped `call_cids` token; no WebSocket events).

## Creating & Joining Calls

Call types: `default`, `livestream`, `audio_room`, `audio_call`, `agent`.

```ts
const call = client.call("default", "my-call-id");

// Optional: set initial camera/mic state before joining
await call.camera.enable();
await call.microphone.enable();

await call.join({ create: true });

// Load/watch without joining:
// await call.get();        // existing call
// await call.getOrCreate({ data: { members: [{ user_id: "sara" }] } });

// Leave (local only) vs End (terminates for all, needs permission):
await call.leave();
// await call.endCall();
```

## Call UI & Media Controls

Subscribe to RxJS streams on `call.state` (`participants$`, `callingState$`, `session$`) and bind DOM elements via `bindVideoElement`, `bindAudioElement`, and `trackElementVisibility`.

```ts
const container = document.getElementById("participants")!;
call.setViewport(container); // enables visibility-based bandwidth optimization

const sub = call.state.participants$.subscribe((participants) => {
  for (const p of participants) {
    // Video: create <video>, append to container, then track + bind
    const unbindVideo = call.bindVideoElement(videoEl, p.sessionId, "videoTrack");
    const untrack = call.trackElementVisibility(videoEl, p.sessionId, "videoTrack");

    // Audio: skip local participant to prevent echo
    if (!p.isLocalParticipant) {
      const unbindAudio = call.bindAudioElement(audioEl, p.sessionId);
    }
    // Store unbindVideo / untrack / unbindAudio keyed by p.sessionId and call them when p leaves
  }
});
```

Camera, mic, and screen share controls:

```ts
await call.camera.toggle();          // or .enable() / .disable()
await call.microphone.toggle();      // or .enable() / .disable()
await call.screenShare.toggle();     // desktop browsers only; needs screenshare capability

call.microphone.state.status$.subscribe((s) => console.log("mic:", s)); // "enabled" | "disabled"
call.camera.state.status$.subscribe((s) => console.log("cam:", s));
```

## Ringing / Livestream Basics

```ts
// Ringing (fresh UUID per ring; include caller in members)
const ringCall = client.call("default", crypto.randomUUID());
await ringCall.getOrCreate({
  ring: true, video: true,
  data: { members: [{ user_id: "myself" }, { user_id: "friend" }] },
});
// Watch incoming/outgoing rings:
client.state.calls$.subscribe((calls) => {
  const incoming = calls.filter((c) => !c.isCreatedByMe && c.state.callingState === CallingState.RINGING);
});
// Accept: await call.join(); Reject/Cancel: await call.leave({ reject: true, reason: "decline" });

// Livestream backstage -> live
const live = client.call("livestream", "stream-1");
await live.getOrCreate({
  data: { settings_override: { backstage: { enabled: true, join_ahead_time_seconds: 300 } } },
});
await live.join();
await live.goLive(); // opens stream to viewers
```

## Common Pitfalls

- **Echo from binding local audio**: never call `call.bindAudioElement()` for `participant.isLocalParticipant === true`.
- **Leaked media bindings and subscriptions**: always invoke the returned `unbind` / `untrack` functions when a participant leaves and `.unsubscribe()` RxJS subscriptions on teardown.
- **Missing `call.setViewport(container)`**: without setting the viewport and calling `trackElementVisibility`, off-screen video tracks keep consuming bandwidth.
- **Unhandled `tokenProvider` rejections**: the SDK retries expired tokens, not failures in your own fetch; add retry/backoff inside `tokenProvider`.
- **Screen share constraints**: call `screenShare.setSettings()` / `setDefaultConstraints()` before `screenShare.enable()`; screen share is desktop-browser only.
- **Keying DOM elements by `userId`**: always key by `participant.sessionId` so multi-device joins do not collide.

## Deeper Docs

```bash
d=$(getstream docs video/javascript) # v1 latest (use video/javascript/v2 for v2 beta)
cat "$d/INDEX.md"
```
