# Stream Video - Flutter (Dart)

**Docs lead:** Read the start pages first, write the code from them, then verify what they do not show in ONE search:

```bash
cat "$(getstream docs video/flutter basics/installation.md)"   # package, permissions, VoIP calling
cat "$(getstream docs video/flutter basics/quickstart.md)"     # client setup, call UI, reading a result
getstream docs search video/flutter "<A> <B> <C>" --limit 6
```

## Non-Negotiable Flutter Video Pitfalls

1. **Singleton lifecycle:** The client is a global singleton: reading it before it is constructed throws, and so does constructing a second one. Initialize it once before the app runs, with a token loader for refreshable JWTs. On logout or account switch, reset it before creating a new one: `getstream docs video/flutter guides/client-auth.md --section "Logging out"`.
2. **Prebuilt UI and reactive builders:** Use the SDK's call container, call controls and call state builders directly (`ui-components-overview.md`), not hand-kept subscriptions or wrapper classes. Never construct a call object in a build method. Most calls on a call object return a result, not an exception: the quick start shows how to read it.
3. **Livestream and multi-screen call patterns:**
   - For scrollable livestream feeds (TikTok/swipe style), leave the previous call cleanly before joining the next to avoid WebRTC decoder exhaustion and leaked audio tracks.
   - For Picture-in-Picture or navigating while in a call, keep the call object above the navigator route so popping a screen does not dispose the active call.
   - Chat alongside Video shares the same API key and user JWT; initialize both clients once at startup.
4. **Ringing push (CallKit / FCM / ConnectionService):**
   - Configure `stream_video_push_notification` (setup pages: `advanced/incoming-calls/overview.md`, then `android-firebase-integration.md` and `callkit-integration.md` in that folder).
   - Register the top-level FCM background handler as an entry point, as the Firebase page shows, so a killed app still rings on Android and iOS CallKit reports incoming calls reliably.
   - Create push providers via `getstream api UpsertPushProvider` only after confirming the linked app (`getstream status`).
5. **Pre-launch review:** See [`../reviews/flutter.md`](../reviews/flutter.md) and [`../reviews/livestream.md`](../reviews/livestream.md).
