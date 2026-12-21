# Stream Activity Feeds v3 - Android (Kotlin / Jetpack Compose)

**Docs lead:** Read the start pages first, write the code from them, then verify what they do not show in ONE search:

```bash
cat "$(getstream docs activity-feeds/android installation.md)"   # repository, artifact
cat "$(getstream docs activity-feeds/android _index.md)"         # quick start: client, feeds, activities (14 KB)
getstream docs search activity-feeds/android "<A> <B> <C>" --limit 6
```

Follows: `getstream docs activity-feeds/android follows.md --section "Follow"` (the page is 31 KB; never read it whole).

## Non-Negotiable Android Feeds v3 Pitfalls

1. **Stream Maven repository, artifact and imports:** Add the Stream Maven repository (`stream-io-repo.com`); Maven Central lags, so never use `search.maven.org`. Depend on `io.getstream:stream-feeds-android-client`, with a version from `installation.md`, never one from memory. Imports come from several packages (client API, state, models, requests, network models, and the core library's value types): take each class's package from `installation.md --section "Where each class lives"` and never guess a package path. The core value types for the API key, token and user id are built from strings through factory functions, not constructors. SDK calls return the standard Kotlin result type. Use `gradle/libs.versions.toml` when present.
2. **One client per user (NOT a process singleton):** Unlike Chat and Video, the Feeds client takes its user and token provider at construction: it has **no process-wide instance accessor** and **no way to swap the connected user**. Hold the reference yourself (the application class, a Hilt or Koin singleton). To switch users, disconnect and construct a new client.
3. **Headless SDK (no prebuilt UI):** Build clean Jetpack Compose screens (post composer, activity list cards, comments sheet, profile with Follow/Unfollow button, notifications) that collect the SDK's state flows with lifecycle awareness in a view model - never construct feed queries or clients in a composable or in remembered state.
4. **Social timeline invariants:**
   - Unconditionally self-follow `user:<me>` from `timeline:<me>` on connect so users see their own posts in their home timeline.
   - Provide a visible Follow / Unfollow control and run follow operations through the timeline feed instance so state flows update immediately. A follow's source and target feed are feed id values: compare them with a feed id, never with a string (`state.md`).
   - Use the built-in feed groups (`user`, `timeline`, `notification`, `foryou`, `story`) - do not recreate them.
   - Use the real comments API rather than storing comments as reactions (`comments.md`).
5. **Auth:** Use backend-issued JWTs through a token provider (or `getstream token <user_id>` for local demos). Never embed `STREAM_API_SECRET`.
