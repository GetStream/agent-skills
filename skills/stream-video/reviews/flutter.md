# Video Integration Review - Flutter (Dart)

Check alongside [`procedure.md`](procedure.md):

- **Singleton & account switch:** Flag `StreamVideo(...)` constructed inside `build()` or reconstructed on login without `await StreamVideo.reset(disconnect: true)` (throws duplicate singleton exception).
- **Call ownership across routes:** Flag `Call` created inside `build()`, missing `call.leave()` when swiping between livestream feeds (WebRTC decoder/audio leak), or calling `dispose()` on an active call when navigating to PiP.
- **Ringing push (killed-app state):** Confirm `@pragma('vm:entry-point')` top-level FCM background handler is registered for Android and CallKit integration is wired for iOS (`stream_video_push_notification`).
- **Concurrency & disposal:** Flag `compute()` / `Isolate.spawn()` wrapping Stream calls, uncancelled stream subscriptions in `State.dispose()`, and polling loops replacing `PartialCallStateBuilder` / call streams.
