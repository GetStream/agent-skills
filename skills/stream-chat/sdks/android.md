# Stream Chat - Android (Kotlin / Jetpack Compose & XML)

**Docs lead:** Read the start pages first, write the code from them, then verify what they do not show in ONE search:

```bash
cat "$(getstream docs chat-sdk/android basics/installation.md)"   # repository, artifacts, requirements
cat "$(getstream docs chat-sdk/android compose/overview.md)"      # connect a user, screens, view models (XML / Views: ui/overview.md)
getstream docs search chat-sdk/android "<A> <B> <C>" --limit 6
```

## Non-Negotiable Android Pitfalls

1. **Stream Maven repository & version pinning:** Stream Android artifacts publish to `maven("https://stream-io-repo.com")` (Maven Central lags; never use `search.maven.org`). Pin the version from `basics/installation.md`.
2. **Artifacts & target major (v7+):**
   - Compose: `io.getstream:stream-chat-android-compose` (offline support and state are built in; `basics/installation.md` lists every artifact).
   - XML / Views: `io.getstream:stream-chat-android-ui-components`.
   - Preserve the project's UI framework (never convert XML <-> Compose unasked) and use `gradle/libs.versions.toml` when present.
3. **One `ChatClient` per process:** Build `ChatClient.Builder(apiKey, applicationContext)...build()` once in `Application.onCreate()` (or Hilt `@Singleton` / Koin `single`); it registers process-wide `ChatClient.instance()`. Never build `ChatClient` in a `@Composable`, `remember { ... }`, or `Activity.onCreate()`. v7 dropped the v6 `.withPlugins(...)` setup - copy the builder from `compose/overview.md`.
4. **ViewModels & Flow collection:** Obtain Stream ViewModels via `viewModels { factory }` or `hiltViewModel()`, never `remember { ... }`. Collect SDK `Flow`s with `collectAsStateWithLifecycle()` (Compose) or `repeatOnLifecycle(Lifecycle.State.STARTED)` (Views).
5. **Auth:** Use backend-issued tokens via `TokenProvider` (or `getstream token <user_id>` for local demos). Never ship `ChatClient.devToken()` or `STREAM_API_SECRET`.
6. **UI & design matching:** Use prebuilt v7 Composables (`ChatTheme`, `ChannelsScreen`, `ChannelScreen` - renamed from v6 `MessagesScreen`; read `compose/channel-components/channels-screen.md` and `compose/message-components/channel-screen.md` `--section "Usage"`). For pixel-exact design matching, read [`../design-matching/android.md`](../design-matching/android.md).
7. **Combined Chat + Video:** Chat and Video Android modules do not collide - build both clients once in `Application.onCreate()` with the same API key and user JWT.
8. **Push devices:** `Device(token, pushProvider, providerName)` has no defaults - always pass the dashboard push configuration name (or `null`). `addDevice` and `deleteDevice` return an async `Call<Unit>` (`Result`) - `await()` or `enqueue()` them (`guides/push-notifications.md`).
