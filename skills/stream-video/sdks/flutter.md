# Stream Video - Flutter (Dart)

**Docs lead:** Always fetch and search `getstream docs video/flutter` before writing code:

```bash
d=$(getstream docs video/flutter)
getstream docs search video/flutter "<symbol or topic>" --limit 6
```

## Non-Negotiable Flutter Video Pitfalls

1. **Singleton lifecycle (`StreamVideo.reset`):** `StreamVideo(...)` registers a global singleton (`StreamVideo.instance` throws before construction, and constructing a second instance throws). Initialize once before `runApp` with `tokenLoader` for refreshable JWTs. On logout or account switch, always call `await StreamVideo.reset(disconnect: true)` BEFORE creating a new `StreamVideo(...)`.
2. **Prebuilt UI & reactive builders:** Use `StreamCallContainer`, `StreamCallControls`, and `PartialCallStateBuilder` / `StreamBuilder` directly instead of manual `setState` subscription juggling or unnecessary wrapper classes. Never construct `Call` objects inside `build()`.
3. **Livestream & multi-screen call patterns:**
   - For scrollable livestream feeds (TikTok/swipe style), leave the previous call cleanly before joining the next to avoid WebRTC decoder exhaustion and leaked audio tracks.
   - For Picture-in-Picture or navigating while in a call, keep `Call` ownership above the navigator route so popping a screen does not prematurely dispose the active call.
   - Chat alongside Video shares the same API key and user JWT; initialize both clients once at startup.
4. **Ringing push (CallKit / FCM / ConnectionService):**
   - Configure `stream_video_push_notification` (check exact package version and background isolate handler setup in `$d`).
   - Register the top-level `@pragma('vm:entry-point')` FCM background handler so killed-app ringing works on Android and iOS CallKit reports incoming calls reliably.
   - Create push providers via `getstream api UpsertPushProvider` only after confirming the linked app (`getstream status`).
5. **Pre-launch review:** See [`../reviews/flutter.md`](../reviews/flutter.md) and [`../reviews/livestream.md`](../reviews/livestream.md).
