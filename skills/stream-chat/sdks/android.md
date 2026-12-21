# Stream Chat - Android (Kotlin / Jetpack Compose & XML)

**Docs lead:** Read the start pages first, write the code from them, then verify what they do not show in ONE search:

```bash
cat "$(getstream docs chat-sdk/android basics/installation.md)"   # repository, artifacts, requirements
cat "$(getstream docs chat-sdk/android compose/overview.md)"      # connect a user, screens, view models (XML / Views: ui/overview.md)
getstream docs search chat-sdk/android "<A> <B> <C>" --limit 6
```

## Non-Negotiable Android Pitfalls

1. **Stream Maven repository and version lookup:** Stream Android artifacts publish to the Stream Maven repository (`stream-io-repo.com`); Maven Central lags, so never use `search.maven.org`. Pin the version `basics/installation.md` gives; do not look it up.
2. **Artifacts and target major (v7+):**
   - Compose: `io.getstream:stream-chat-android-compose` (offline support and state are built in; `basics/installation.md` lists every artifact).
   - XML / Views: `io.getstream:stream-chat-android-ui-components`.
   - Preserve the project's UI framework (never convert XML <-> Compose unasked) and use `gradle/libs.versions.toml` when present.
3. **One client per process:** Build the chat client once, in the application class (or a Hilt or Koin singleton), with the application context; it registers a process-wide instance. Never build it in a composable, in remembered state or in an activity. v7 dropped the v6 plugin setup: copy the builder from `compose/overview.md`, not from memory.
4. **View models and flow collection:** Obtain the SDK's view models through a view model factory or dependency injection, never from remembered state. Collect the SDK's flows with lifecycle awareness, in Compose and in Views.
5. **Auth:** Use backend-issued tokens through a token provider (or `getstream token <user_id>` for local demos). Never ship development tokens or `STREAM_API_SECRET`.
6. **UI and design matching:** Use the prebuilt v7 theme and screens (the message screen was renamed in v7). Their pages are `compose/channel-components/channels-screen.md` and `compose/message-components/channel-screen.md` (read `--section "Usage"` of each). For pixel-exact design matching, read [`../design-matching/android.md`](../design-matching/android.md).
7. **Combined Chat + Video:** Chat and Video Android modules do not collide - build both clients once in the application class with the same API key and user JWT.
8. **Push devices:** A push device takes a token, a push provider and the provider's name, and none of them has a default: always pass the name of the push configuration in the dashboard (or null). Adding and deleting a device are asynchronous calls that return a result: await or enqueue them. Page: `guides/push-notifications.md`.
