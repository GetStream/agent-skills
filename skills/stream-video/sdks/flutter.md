# Stream Video - Flutter (Dart)

**Docs lead:** Read the start pages first, write the code from them, then verify what they do not show in ONE search:

```bash
cat "$(getstream docs video/flutter basics/installation.md)"   # package, permissions, VoIP calling
cat "$(getstream docs video/flutter basics/quickstart.md)"     # client setup, call UI, reading a result
getstream docs search video/flutter "<A> <B> <C>" --limit 6
```

## Non-Negotiable Flutter Video Pitfalls

1. **Singleton lifecycle:** `StreamVideo` is a global singleton - reading `StreamVideo.instance` before initialization throws, and constructing a second instance throws. Initialize once in `main()` before `runApp()` with `tokenLoader` for refreshable JWTs. On logout or account switch, call `await StreamVideo.reset(disconnect: true)` before creating a new client (`video/flutter guides/client-auth.md --section "Logging out"`).
2. **Prebuilt UI & reactive builders:** Use `StreamCallContainer`, `StreamCallControls`, and `StreamVideoBuilder` directly (`ui-components-overview.md`), not manual subscriptions or wrapper classes. Never construct a `Call` inside `build()`. Most `Call` methods return `Result<T>` (not exceptions) - handle success/failure as `basics/quickstart.md` shows.
3. **Livestream & multi-screen call patterns:**
   - For scrollable livestream feeds (TikTok/swipe style), call `leave()` on the previous call before joining the next to avoid WebRTC decoder exhaustion and leaked audio tracks.
   - For Picture-in-Picture or navigating while in a call, keep the `Call` above the `Navigator` route so popping a screen does not dispose the active call.
   - Chat alongside Video shares the same API key and user JWT; initialize both clients once at startup.
4. **Ringing push (CallKit / FCM / ConnectionService):**
   - Configure `stream_video_push_notification` (`advanced/incoming-calls/overview.md`, `android-firebase-integration.md`, `callkit-integration.md`).
   - Annotate the top-level FCM background handler with `@pragma('vm:entry-point')` so a killed app still rings on Android and iOS CallKit reports incoming calls reliably.
   - Create push providers via `getstream api UpsertPushProvider` only after confirming the linked app (`getstream status`).
5. **Pre-launch review:** See [`../reviews/flutter.md`](../reviews/flutter.md) and [`../reviews/livestream.md`](../reviews/livestream.md).
