# Stream Chat - Android (Kotlin / Compose / XML)

**Docs lead:** Always verify signatures, Composables, and plugin setup in `getstream docs chat-sdk/android` before writing code:

```bash
d=$(getstream docs chat-sdk/android)
getstream docs search chat-sdk/android "<symbol or topic>" --limit 6
```

## Non-Negotiable Android Pitfalls

1. **Stream Maven repository & version lookup:** Stream Android artifacts publish to `maven("https://stream-io-repo.com")` (Maven Central lags; never use `search.maven.org`). Check `https://stream-io-repo.com/io/getstream/<artifact>/maven-metadata.xml` or GitHub releases if pinning a version.
2. **Artifacts & target major (v7+):**
   - Compose: `io.getstream:stream-chat-android-compose` (+ `-offline` / `-state` as shown in `$d`).
   - XML / Views: `io.getstream:stream-chat-android-ui-components`.
   - Preserve the project's UI framework (never convert XML <-> Compose unasked) and use `gradle/libs.versions.toml` when present.
3. **One `ChatClient` per process:** Build `ChatClient.Builder(apiKey, applicationContext).withPlugins(...).build()` **once** in `Application.onCreate()` (or Hilt `@Singleton` / Koin `single`). It registers process-wide `ChatClient.instance()`. Never build `ChatClient` inside a `@Composable`, `remember { ... }`, or `Activity.onCreate()`.
4. **ViewModels & Flow collection:** Obtain Stream ViewModels via `viewModels { factory }` or `hiltViewModel()` - never `remember { ... }`. Collect SDK `Flow`s with `collectAsStateWithLifecycle()` (Compose) or `repeatOnLifecycle(Lifecycle.State.STARTED)` (Views).
5. **Auth:** Use backend-issued tokens via `TokenProvider` (or `getstream token <user_id>` for local demos). Never ship `ChatClient.devToken()` or `STREAM_API_SECRET`.
6. **UI & Design Matching:** Use prebuilt v7 Composables (`ChatTheme`, `ChannelsScreen`, `ChannelScreen` - renamed from v6 `MessagesScreen`). Read `$d/basics/installation.md`, `$d/compose/channel-components/channels-screen.md`, and `$d/compose/message-components/channel-screen.md` directly instead of browsing `$d`. For pixel-exact design matching, read [`../design-matching/android.md`](../design-matching/android.md) (two axes only: `StreamDesign.Colors`/`Typography` vs `ChatComponentFactory` slots; bubble colors are derived from `brand` `ColorScale`).
7. **Combined Chat + Video:** Chat and Video Android modules do not collide - build both clients once in `Application.onCreate()` with the same API key and user JWT.
