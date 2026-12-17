# Video Integration Review - Android (Kotlin / Compose)

Check alongside [`procedure.md`](procedure.md):

- **Client & Call ownership:** Flag `StreamVideoBuilder(...).build()` inside `@Composable`, `remember {}`, or `Activity.onCreate()` (must live in `Application.onCreate()` / Hilt `@Singleton`). Flag `streamVideo.call(...)` created inside a `@Composable` instead of a ViewModel.
- **Runtime permissions:** Flag `call.join(...)` called before requesting `Manifest.permission.CAMERA` and `Manifest.permission.RECORD_AUDIO` at runtime.
- **Push version mismatch:** Flag `io.getstream:stream-android-push-firebase` pinned to a different version than the transitive `stream-android-push` pulled by Video (causes runtime crashes / dropped ringing pushes), or missing `maven("https://stream-io-repo.com")`.
- **Ringing & foreground service:** Confirm foreground service permissions/types (`camera`, `microphone`, `phoneCall`) and Telecom/notification setup in `AndroidManifest.xml` for background calls.
- **Logout & teardown:** Verify `call.leave()` on exit and `logOut()` + `StreamVideo.removeClient()` before switching users.
