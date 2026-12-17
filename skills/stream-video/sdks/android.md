# Stream Video - Android (Kotlin / Jetpack Compose)

**Docs lead:** Always fetch and search `getstream docs video/android` before writing code:

```bash
d=$(getstream docs video/android)
getstream docs search video/android "<symbol or topic>" --limit 6
```

## Non-Negotiable Android Video Pitfalls

1. **Stream Maven repository & artifacts:** Add `maven("https://stream-io-repo.com")` (Maven Central lags; never use `search.maven.org`). Use `io.getstream:stream-video-android-ui-compose` (pulls `-core` transitively). Use `gradle/libs.versions.toml` if the project already has one.
2. **One `StreamVideo` per process:** Build `StreamVideoBuilder(context = applicationContext, apiKey = ..., user = ..., token = ...).build()` **once** in `Application.onCreate()` (or Hilt `@Singleton` / Koin `single`). Access via `StreamVideo.instance()`. Never build inside a `@Composable`, `remember { ... }`, or `Activity.onCreate()`. To switch users: `logOut()`, `StreamVideo.removeClient()`, then rebuild.
3. **Runtime permissions before `join()`:** Request `Manifest.permission.CAMERA` and `Manifest.permission.RECORD_AUDIO` at runtime before calling `call.join(...)` (or use the SDK's `LaunchCallPermissions` helper documented in `$d`).
4. **Call & UI ownership:** Hold the `Call` object (`StreamVideo.instance().call(type, id)`) in a `ViewModel` / owned scope, not inside a `@Composable` or `remember { ... }`. Collect `Flow`s with `collectAsStateWithLifecycle()`. Render with prebuilt `VideoTheme` and `CallContent` - read `$d/basics/installation.md`, `$d/basics/quickstart.md`, and `$d/ui-components/call/call-content.md` directly.
5. **Auth & Push:** Use backend-issued JWTs via `TokenProvider` (never `STREAM_API_SECRET` or dev tokens in prod). For FCM ringing push, pin `io.getstream:stream-android-push-firebase` to the exact `stream-android-push` version pulled transitively by Video.
