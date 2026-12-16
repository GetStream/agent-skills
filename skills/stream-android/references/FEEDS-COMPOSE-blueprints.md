# Feeds Compose - Screen Blueprints

Load only the section you are implementing. For setup, client initialization, auth, and gotchas, see [FEEDS-COMPOSE.md](FEEDS-COMPOSE.md).

Per [`RULES.md`](../RULES.md) -> *Blueprints are mandatory, on every turn*: any Stream Feeds screen, Composable, navigation handler, deep-link route, or UI customization must be preceded by reading the matching section below - including on follow-up turns inside an existing session.

> **Stream Feeds has no pre-built UI components.** Every screen here is custom Compose driven by `FeedState` / `ActivityState` `StateFlow`s. There is no drop-in `FeedScreen` and no Stream-supplied theme - render against your project's existing Compose theme (typically `MaterialTheme`).

> **DI shape.** `FeedsClient` is not in the DI graph - it only exists after `connect()` succeeds, so `@Inject FeedsClient` has nothing to bind to. Inject `FeedsSessionManager` as a singleton (Hilt `@Singleton`, Koin `single`); for child VMs that need the `FeedsClient`, pass it from the `is FeedsSession.Connected` branch via this file's `companion object factory(client)` pattern, Hilt `@AssistedInject` keyed on `client`, or Koin `parametersOf(client)`. See the [Root Navigation Blueprint](#root-navigation-blueprint) for the call-site code.

---

## Request -> Blueprint section

| User request signal | Section(s) to read |
|---|---|
| "set up Stream Feeds", "initialize FeedsClient", session lifecycle, `Application` class, manifest wiring | [Session Manager Blueprint](#session-manager-blueprint) - foundational, read first for any path that touches `FeedsClient` |
| "single demo user", "no login screen", "auto-connect on launch" | [Auto-Connect (Single Demo User) Blueprint](#auto-connect-single-demo-user-blueprint) - uses the Session Manager Blueprint |
| "login screen", "connect user", token wiring | [Login / Connect User Blueprint](#login--connect-user-blueprint) |
| "navigate between screens", "skip login if connected", root host | [Root Navigation Blueprint](#root-navigation-blueprint) |
| "timeline", "feed screen", main activity list, "for-you" / following feed | [Timeline (Activity List) Blueprint](#timeline-activity-list-blueprint) |
| "activity row", post layout, like/repost/bookmark/comment buttons | [Activity Row Blueprint](#activity-row-blueprint) |
| "create post", "create activity", composer, attachments, story toggle | [Activity Composer Blueprint](#activity-composer-blueprint) |
| "comments screen", threaded comments, replies, comment reactions | [Comments Sheet Blueprint](#comments-sheet-blueprint) |
| "profile", follow / unfollow, follow requests, follow suggestions, who-to-follow | [Profile / Follow Graph Blueprint](#profile--follow-graph-blueprint) |
| "notifications", notification feed, badge, mark-as-read | [Notifications Blueprint](#notifications-blueprint) |
| "stories strip", create story, story viewer | [Stories Strip Blueprint](#stories-strip-blueprint) |

If the request is something not covered, do not fabricate APIs - say the blueprint is not bundled and fall back per [`RULES.md`](../RULES.md).

---

## Session Manager Blueprint

This is the foundational blueprint - every path that touches `FeedsClient` (login, root nav, every screen ViewModel) reads from `manager.session`. Read this first.

`FeedsClient` is bound to one user for its lifetime - the `User` and `tokenProvider` are fixed at construction and cannot be swapped afterwards. So construction happens at login, not in `Application.onCreate()`. To switch users you `disconnect()` and replace the client.

Model the lifecycle as a sealed `FeedsSession` so the `Connected` variant carries the client - `when (session)` becomes exhaustive and the type system rules out "connected but null client". A singleton **`FeedsSessionManager`** owns the session state, the long-lived coroutine scope, and the connect/disconnect logic. ViewModels become thin: they translate view events into manager calls and observe `manager.session`. The manager owns its own scope (justified - that's the entity whose responsibility *is* long-lived async work). Provide it via `@Singleton` (Hilt) / `single { ... }` (Koin), or own it from `Application` for non-DI samples.

```kotlin
// Use FeedsSession and FeedsSessionManager from FEEDS-COMPOSE.md (single source of truth).
class App : Application() {
    val sessionManager: FeedsSessionManager by lazy {
        FeedsSessionManager(this, apiKey = "<api_key_from_step_A>")
    }
}
```

> Under Hilt, drop `App.sessionManager` and annotate the manager `@Singleton class FeedsSessionManager @Inject constructor(@ApplicationContext context: Context, @Named("streamApiKey") apiKey: String)`. ViewModels `@Inject` it directly. Under Koin, `single { FeedsSessionManager(androidContext(), getProperty("streamApiKey")) }`.

Register the application class in `AndroidManifest.xml`:

```xml
<application
    android:name=".App"
    android:label="@string/app_name">
    <!-- activities ... -->
</application>
```

For an expiring (backend-issued) token, replace the static `StreamToken.fromString(token)` inside `buildClient(...)` with a `StreamTokenProvider` that calls your auth service in `loadToken(userId)`. The SDK re-invokes `loadToken` on expiry - see [FEEDS-COMPOSE.md -> User Authentication](FEEDS-COMPOSE.md#user-authentication).

**Wiring:**
- The manager is the *only* writer of `_session`. ViewModels never set state directly - they call `manager.connect(...)` / `manager.disconnect()` and observe `manager.session`.
- `manager.session` starts `Disconnected`. Composables observe via `collectAsStateWithLifecycle()` and `when`-switch on the variant; the `Connected` branch destructures `client` from the state, so there is no nullable-client path to handle.
- Login transitions: `Disconnected` -> `Connecting` -> `Connected(client)` on success or `Failed(message)` on error.
- Logout: the manager `disconnect()`s the current client and flips state to `Disconnected` in a single launch on its own scope, so the operation completes even if the calling screen is gone.

---

## Auto-Connect (Single Demo User) Blueprint

Uses the [Session Manager Blueprint](#session-manager-blueprint). Skip `LoginScreen` and auto-connect a hardcoded user from `Application.onCreate()`. Compose then collects `manager.session` and renders `Connecting` / `Connected` / `Failed` directly - there's no `Login` route in the nav graph.

```kotlin
class App : Application() {
    val sessionManager: FeedsSessionManager by lazy {
        FeedsSessionManager(this, apiKey = "<api_key_from_step_A>")
    }

    override fun onCreate() {
        super.onCreate()
        sessionManager.connect(
            user = User(id = "demo-user", name = "Demo User"),
            token = "<static_dev_token>",
        )
    }
}
```

For real apps, issue tokens from your backend instead of hardcoding - see [FEEDS-COMPOSE.md -> User Authentication](FEEDS-COMPOSE.md#user-authentication).

---

## Login / Connect User Blueprint

`LoginScreen` is a stateless Composable. It takes `isConnecting`, `error`, and `onConnect` from above and renders the form - all the connect/disconnect logic lives in `RootViewModel` (see the [Root Navigation Blueprint](#root-navigation-blueprint)).

```kotlin
@Composable
fun LoginScreen(
    isConnecting: Boolean,
    error: String?,
    onConnect: (userId: String, displayName: String, token: String) -> Unit,
) {
    var userId by remember { mutableStateOf("") }
    var displayName by remember { mutableStateOf("") }

    Column(
        modifier = Modifier.fillMaxSize().padding(24.dp),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text("Stream Feeds", style = MaterialTheme.typography.headlineMedium)
        Spacer(Modifier.height(16.dp))
        OutlinedTextField(value = userId, onValueChange = { userId = it }, label = { Text("User ID") })
        Spacer(Modifier.height(8.dp))
        OutlinedTextField(value = displayName, onValueChange = { displayName = it }, label = { Text("Display name") })
        Spacer(Modifier.height(16.dp))
        Button(
            enabled = userId.isNotBlank() && !isConnecting,
            onClick = { onConnect(userId, displayName.ifBlank { userId }, "your_static_token_here") },
        ) {
            if (isConnecting) {
                CircularProgressIndicator(
                    modifier = Modifier.size(20.dp),
                    strokeWidth = 2.dp,
                    color = LocalContentColor.current,
                )
            } else {
                Text("Connect")
            }
        }
        error?.let {
            Spacer(Modifier.height(8.dp))
            Text(it, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall)
        }
    }
}
```

**Wiring:**
- The Composable is dumb - no `lifecycleScope`, no client construction, no `sessionManager` reference. `RootScreen` passes `viewModel::onLoginClicked` as `onConnect` and drives `isConnecting` from the `Connecting` variant (see the Root Navigation Blueprint).
- For a real app, source the user id from your auth store / DataStore in the ViewModel; treat the on-screen text fields as a dev-time stand-in.
- For an expiring token, swap the static `StreamToken.fromString(...)` inside `FeedsSessionManager.buildClient(...)` for a `StreamTokenProvider` that fetches from your backend.

---
---

## Reference Modules (Load Only What You Need)

| Module | Covers | Size |
|---|---|---:|
| [`FEEDS-COMPOSE-blueprints-root-navigation-blueprint.md`](FEEDS-COMPOSE-blueprints-root-navigation-blueprint.md) | Root Navigation Blueprint; Timeline (Activity List) Blueprint; Activity Row Blueprint | 18.0 KB |
| [`FEEDS-COMPOSE-blueprints-comments-sheet-blueprint.md`](FEEDS-COMPOSE-blueprints-comments-sheet-blueprint.md) | Comments Sheet Blueprint; Profile / Follow Graph Blueprint; Notifications Blueprint | 16.2 KB |
