# Stream Chat - Unity (C#)

**Docs lead:** Always fetch and search `getstream docs chat/unity` (start at `$d/INDEX.md` and search for `ConnectUserAsync` / `QueryChannelsAsync`) before writing code:

```bash
d=$(getstream docs chat/unity)
getstream docs search chat/unity "<symbol or topic>" --limit 6
```

## Non-Negotiable Unity Pitfalls

1. **Code fence trap (`label="Unity"` ONLY):** `chat/unity` markdown pages contain multi-language tabs where `label="C#"` is the **.NET server SDK** (`new StreamClient(apiKey, apiSecret)`). Read **ONLY `label="Unity"` code blocks** and never paste server SDK code or secrets into Unity client scripts.
2. **Scope & UI:** Unity has separate Chat (`com.getstream.chat`) and Video (`com.getstream.video`) SDKs with distinct `AuthCredentials` types (`StreamChat.Libs.Auth.AuthCredentials` != `StreamVideo.Libs.Auth.AuthCredentials`). Neither SDK ships UI prefabs - build chat UI with UGUI or UI Toolkit. No Feeds SDK exists for Unity.
3. **Headline rule (`DontDestroyOnLoad` runner):** `StreamChatClient.CreateDefaultClient()` spawns a hidden persistent `GameObject` (`Stream Chat Client Runner`). Call it **exactly once per app run** from a persistent singleton manager (`if (Instance != null) { Destroy(gameObject); return; } DontDestroyOnLoad(gameObject);`). Never call it in a reloadable scene's `Start`, button handler, or Editor script (`Application.isPlaying == false` destroys the runner and ticks never run).
4. **Teardown (`Dispose()` does NOT disconnect):** Always `await _client.DisconnectUserAsync()` BEFORE `_client.Dispose()` inside `OnDestroy()` / sign-out (wrapped in `try/catch`).
5. **Auth & user IDs:** Use `IStreamChatClient.ConnectUserAsync(apiKey, userId, ITokenProvider)` for production token refresh (never ship `CreateDeveloperAuthToken` or hardcoded prod tokens). User IDs allow only `a-z`, `0-9`, `@`, `_`, `-` - use `SanitizeUserId(...)`.
6. **Async & lifetime safety:** `await` resumes on Unity's main thread. Avoid `async void` outside Unity lifecycle callbacks, wrap Stream calls in `try/catch (StreamApiException)`, and check `if (this == null) return;` after every `await` in `MonoBehaviour` methods.
7. **Queries & platforms:** Query channels once with pagination (`QueryChannelsAsync`), then rely on WebSocket events (`MessageReceived`, etc.) instead of polling. Watch for IL2CPP managed stripping (`link.xml`), Newtonsoft.Json duplicate assembly conflicts, and WebGL constraints documented in `$d`.
