# Video Integration Review - Flutter (Dart)

Check alongside [`procedure.md`](procedure.md). The current API for each point is in `video/flutter`: `basics/quickstart.md`, `guides/client-auth.md` and `advanced/incoming-calls/android-firebase-integration.md`.

- **Singleton and account switch:** Flag a client constructed inside a build method, or constructed again on login without resetting the existing one first (it throws on a duplicate singleton).
- **Call ownership across routes:** Flag a call object created inside a build method, a call not left when swiping between livestream feeds (WebRTC decoder and audio leak), and an active call disposed when navigating to Picture-in-Picture.
- **Ringing push (killed-app state):** Confirm the top-level FCM background handler is registered as an entry point for Android and CallKit is wired for iOS (`stream_video_push_notification`).
- **Concurrency and disposal:** Flag Stream calls wrapped in isolates, stream subscriptions not cancelled on dispose, and polling loops in place of the SDK's call state builders and call streams.
