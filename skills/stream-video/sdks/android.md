# Stream Video - Android (Kotlin / Jetpack Compose)

**Docs lead:** Read the start pages first, write the code from them, then verify what they do not show in ONE search:

```bash
cat "$(getstream docs video/android basics/installation.md)"   # repository, artifacts, permissions
cat "$(getstream docs video/android basics/quickstart.md)"     # client builder, join a call
getstream docs search video/android "<A> <B> <C>" --limit 6
```

## Non-Negotiable Android Video Pitfalls

1. **Stream Maven repository and artifacts:** Add the Stream Maven repository (`stream-io-repo.com`) as the installation page shows; Maven Central lags, so never look versions up at `search.maven.org`. Depend on `io.getstream:stream-video-android-ui-compose` (it pulls in the core artifact). Use `gradle/libs.versions.toml` if the project already has one.
2. **One client per process:** Build the client once, in the application class (or a Hilt or Koin singleton), with the application context, and read it back through the SDK's instance accessor. Never build it in a composable, in remembered state or in an activity. To switch users, log out, remove the client and build it again: `guides/client-auth.md`.
3. **Runtime permissions before joining:** Request the camera and audio permissions at runtime before joining a call, or use the SDK's permission launcher (`basics/quickstart.md`).
4. **Call and UI ownership:** Hold the call object in a view model or another owned scope, never in a composable or remembered state. Collect the SDK's flows with lifecycle awareness. Render with the prebuilt theme and call content (`ui-components/call/call-content.md`).
5. **Auth and push:** Use backend-issued JWTs through a token provider (never the API secret or dev tokens in production). For FCM ringing push, pin `io.getstream:stream-android-push-firebase` to the exact version of the push library that Video pulls in (`advanced/incoming-calls/push-providers/firebase.md`).
6. **Imports, results and ringing:** Copy imports from the page's sample: the core types and the user model live in different packages. Creating, joining and accepting a call return a result, not an exception: branch on success and failure. Ring by creating a call with its members and the ring flag on a new call ID; the client's state holds the ringing call (`advanced/incoming-calls/ringing.md`).
