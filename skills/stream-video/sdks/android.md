# Stream Video - Android (Kotlin / Jetpack Compose)

**Docs lead:** Read the start pages first, write the code from them, then verify what they do not show in ONE search:

```bash
cat "$(getstream docs video/android basics/installation.md)"   # repository, artifacts, permissions
cat "$(getstream docs video/android basics/quickstart.md)"     # client builder, join a call
getstream docs search video/android "<A> <B> <C>" --limit 6
```

## Non-Negotiable Android Video Pitfalls

1. **Stream Maven repository & artifacts:** Add `maven("https://stream-io-repo.com")` as `basics/installation.md` shows (Maven Central lags; never use `search.maven.org`). Depend on `io.getstream:stream-video-android-ui-compose` (pulls in core). Use `gradle/libs.versions.toml` when present.
2. **One `StreamVideo` client per process:** Build via `StreamVideoBuilder(context = applicationContext, ...).build()` once in `Application.onCreate()` (or Hilt/Koin singleton) and read via `StreamVideo.instance()`. Never build it in a `@Composable`, `remember { ... }`, or an `Activity`. To switch users, log out, call `StreamVideo.removeClient()`, and rebuild (`guides/client-auth.md`).
3. **Runtime permissions before joining:** Request `CAMERA` and `RECORD_AUDIO` at runtime before joining a call, or use `LaunchCallPermissions` (`basics/quickstart.md`).
4. **Call & UI ownership:** Hold `Call` in a `ViewModel` or owned scope, never inside a `@Composable` or `remember`. Collect SDK `StateFlow`s with `collectAsStateWithLifecycle()`. Render with `VideoTheme` + `CallContent` (`ui-components/call/call-content.md`).
5. **Auth & push:** Use backend-issued JWTs via `TokenProvider` (never `STREAM_API_SECRET` or dev tokens in production). For FCM ringing push, pin `io.getstream:stream-android-push-firebase` to the exact push-library version Video pulls in (`advanced/incoming-calls/push-providers/firebase.md`).
6. **Imports, `Result` & ringing:** Copy imports from the docs sample (core types and `User` live in different packages). `create()`, `join()`, and `accept()` return `Result` (not exceptions) - handle `onSuccess` / `onError`. Ring by creating a fresh call ID with `memberIds` and `ring = true`; observe `client.state.ringingCall` (`advanced/incoming-calls/ringing.md`).
