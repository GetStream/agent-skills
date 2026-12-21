# Stream Chat - Unity (C#)

**Docs lead:** Read the start page first, write the code from them, then verify what they do not show in ONE search:

```bash
getstream docs chat/unity _index.md --lang unity   # install, client, connect, channels, messages, events, errors
getstream docs search chat/unity "<A> <B> <C>" --limit 6
```

## Non-Negotiable Unity Pitfalls

1. **Code fence trap (`--lang unity` ONLY):** `chat/unity` pages hold multi-language tabs where the C# tab is the **.NET server SDK**. Read **ONLY the Unity code blocks** (`--lang unity`) and never paste server SDK code or secrets into Unity client scripts.
2. **Scope & UI:** Unity has separate Chat and Video SDKs with distinct `AuthCredentials` types (`StreamChat.Libs.Auth.AuthCredentials` != `StreamVideo.Libs.Auth.AuthCredentials`). Neither SDK ships UI prefabs - build chat UI with UGUI or UI Toolkit. No Feeds SDK exists for Unity. Chat installs as a `.unitypackage` import (`_index.md`, "Getting started"): it has no UPM package ID, so never add a Stream Chat entry to `Packages/manifest.json`.
3. **Headline rule (`DontDestroyOnLoad` runner):** `StreamChatClient.CreateDefaultClient()` spawns a hidden persistent `GameObject` (`Stream Chat Client Runner`). Call it **exactly once per app run** from a `DontDestroyOnLoad` singleton manager. Never call it in a reloadable scene's `Start`, a button handler, or an Editor script (`Application.isPlaying == false` destroys the runner and ticks never run).
4. **Teardown (`Dispose()` does NOT disconnect):** Always `await _client.DisconnectUserAsync()` BEFORE `_client.Dispose()` inside `OnDestroy()` / sign-out, wrapped in `try/catch` (`connection-lifecycle.md`).
5. **Auth & user IDs:** Connect with `ITokenProvider` for production token refresh; never ship `CreateDeveloperAuthToken` or hardcoded production tokens. User IDs allow only `a-z`, `0-9`, `@`, `_`, `-` - use `SanitizeUserId(...)` (`tokens-and-authentication.md`).
6. **Async & lifetime safety:** `await` resumes on Unity's main thread. Avoid `async void` outside Unity lifecycle callbacks, catch `StreamApiException` (`rate-limits.md`), and check `if (this == null) return;` after every `await` in `MonoBehaviour` methods.
7. **Queries & platforms:** Query channels once with pagination (`QueryChannelsAsync`), then rely on WebSocket events (`MessageReceived`, etc.) instead of polling. Watch for IL2CPP managed stripping (`link.xml`), `Newtonsoft.Json` duplicate assembly conflicts, and WebGL constraints in `chat/unity`.
