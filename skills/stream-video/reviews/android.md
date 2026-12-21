# Video Integration Review - Android (Kotlin / Compose)

Check alongside [`procedure.md`](procedure.md). The current API for each point is in `video/android`: `basics/quickstart.md`, `guides/client-auth.md` and `advanced/incoming-calls/push-providers/firebase.md`.

- **Client and call ownership:** Flag a client built inside a composable, remembered state or an activity (it belongs in the application class or a dependency-injection singleton). Flag a call object created inside a composable instead of a view model.
- **Runtime permissions:** Flag a join that runs before the camera and audio permissions are requested at runtime.
- **Push version mismatch:** Flag `io.getstream:stream-android-push-firebase` pinned to a different version than the push library Video pulls in (runtime crashes, dropped ringing pushes), and a missing Stream Maven repository (`stream-io-repo.com`).
- **Ringing and foreground service:** Confirm the foreground service permissions and types (camera, microphone, phone call) and the Telecom and notification setup in `AndroidManifest.xml` for background calls.
- **Logout and teardown:** Verify the call is left on exit, and that the user is logged out and the client removed before switching users.
