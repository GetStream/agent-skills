# Stream Activity Feeds v3 - Android (Kotlin / Jetpack Compose)

**Docs lead:** Always fetch and search `getstream docs activity-feeds/android` before writing code:

```bash
d=$(getstream docs activity-feeds/android)
getstream docs search activity-feeds/android "<symbol or topic>" --limit 6
```

Start with `$d/_index.md`, `$d/installation.md`, and `$d/follows.md` directly rather than chaining searches.

## Non-Negotiable Android Feeds v3 Pitfalls

1. **Stream Maven repository & artifacts:** Add `maven("https://stream-io-repo.com")` (Maven Central lags; never use `search.maven.org`). Depend on `io.getstream:stream-feeds-android-client`. Exact Kotlin packages (there is NO `io.getstream.feeds.android.core.*`): `io.getstream.feeds.android.client.api.FeedsClient`, `io.getstream.feeds.android.client.api.state.Feed`, `io.getstream.feeds.android.client.api.model.*` (`FeedAddActivityRequest`, `User`, `ActivityData`), `io.getstream.feeds.android.client.api.model.request.*` (`ActivityAddCommentRequest`), `io.getstream.feeds.android.network.models.*` (`AddReactionRequest`, `FollowRequest`, `FollowBatchRequest`), `io.getstream.android.core.api.model.value.{StreamApiKey, StreamToken, StreamUserId}` (use `.fromString(...)`, private constructors), and `io.getstream.android.core.api.authentication.StreamTokenProvider` (SDK calls return standard `kotlin.Result`). Use `gradle/libs.versions.toml` when present.
2. **One `FeedsClient` per user (NOT a process singleton):** Unlike Chat (`ChatClient.instance()`) and Video (`StreamVideo.instance()`), `FeedsClient` bakes `User` and `tokenProvider` into construction, has **no `instance()` accessor**, and has **no `connectUser` identity swap**. Hold the `FeedsClient` reference yourself (`Application`, Hilt `@Singleton`, or Koin `single`). To switch users, call `disconnect()` and construct a new `FeedsClient`.
3. **Headless SDK (no prebuilt UI):** Build clean Jetpack Compose screens (post composer, activity list cards, comments sheet, profile with Follow/Unfollow button, notifications) collecting SDK `StateFlow`s with `collectAsStateWithLifecycle()` inside a `ViewModel` - never construct feed queries or clients inside a `@Composable` or `remember { ... }`.
4. **Social timeline invariants:**
   - Unconditionally self-follow `user:<me>` from `timeline:<me>` on connect so users see their own posts in their home timeline.
   - Provide a visible Follow / Unfollow control and execute follow operations through the timeline feed instance so state flows update immediately.
   - Use the built-in feed groups (`user`, `timeline`, `notification`, `foryou`, `story`) - do not recreate them.
   - Use the real Comments API (`addComment`) rather than storing comments as reactions.
5. **Auth:** Use backend-issued JWTs via `TokenProvider` (or `getstream token <user_id>` for local demos). Never embed `STREAM_API_SECRET`.
