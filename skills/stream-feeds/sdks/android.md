# Stream Activity Feeds v3 - Android (Kotlin / Jetpack Compose)

**Docs lead:** Read the start pages first, write the code from them, then verify what they do not show in ONE search:

```bash
cat "$(getstream docs activity-feeds/android installation.md)"   # repository, artifact, package map
cat "$(getstream docs activity-feeds/android _index.md)"         # quick start: client, feeds, activities
getstream docs search activity-feeds/android "<A> <B> <C>" --limit 6
```

Follows: `getstream docs activity-feeds/android follows.md --section "Follow"` (read by section rather than whole).

## Non-Negotiable Android Feeds v3 Pitfalls

1. **Stream Maven repository, artifacts & Kotlin packages:** Add `maven("https://stream-io-repo.com")` (Maven Central lags; never use `search.maven.org`). Depend on `io.getstream:stream-feeds-android-client`. Exact Kotlin packages live in `installation.md --section "Where each class lives"` (there is NO `io.getstream.feeds.android.core.*`): `FeedsClient` (`client.api`), `Feed` (`client.api.state`), `FeedAddActivityRequest`/`User`/`ActivityData` (`client.api.model`), `ActivityAddCommentRequest` (`client.api.model.request`), `AddReactionRequest`/`FollowRequest` (`network.models`), `StreamApiKey`/`StreamToken`/`StreamUserId` (`core.api.model.value`, built with `.fromString(...)`), and `StreamTokenProvider` (`core.api.authentication`). SDK calls return standard `kotlin.Result`. Use `gradle/libs.versions.toml` when present.
2. **One `FeedsClient` per user (NOT a process singleton):** Unlike Chat (`ChatClient.instance()`) and Video (`StreamVideo.instance()`), `FeedsClient` bakes `User` and `tokenProvider` into construction, has **no `instance()` accessor**, and has **no `connectUser` identity swap**. Hold the `FeedsClient` reference yourself (`Application`, Hilt `@Singleton`, or Koin `single`). To switch users, call `disconnect()` and construct a new `FeedsClient`.
3. **Headless SDK (no prebuilt UI):** Build clean Jetpack Compose screens (post composer, activity list cards, comments sheet, profile with Follow/Unfollow button, notifications) collecting SDK `StateFlow`s with `collectAsStateWithLifecycle()` inside a `ViewModel` - never construct feed queries or clients inside a `@Composable` or `remember { ... }`.
4. **Social timeline invariants:**
   - Unconditionally self-follow `user:<me>` from `timeline:<me>` on connect so users see their own posts in their home timeline.
   - Provide a visible Follow / Unfollow control and execute follow operations through the timeline feed instance so state flows update immediately. Compare follow `source`/`target` as `FeedId`, never raw `String` (`state.md`).
   - Use the built-in feed groups (`user`, `timeline`, `notification`, `foryou`, `story`) - do not recreate them.
   - Use the real Comments API (`addComment`, `comments.md`) rather than storing comments as reactions.
5. **Auth:** Use backend-issued JWTs via `StreamTokenProvider` (or `getstream token <user_id>` for local demos). Never embed `STREAM_API_SECRET`.
