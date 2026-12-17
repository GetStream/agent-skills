# Stream Video - Unity (C#)

**Docs lead:** Always fetch and search `getstream docs video/unity` before writing code:

```bash
d=$(getstream docs video/unity)
getstream docs search video/unity "<symbol or topic>" --limit 6
```

## Non-Negotiable Unity Video Pitfalls

1. **Install & pre-1.0 status:** Install `com.getstream.video` via UPM git URL in `Packages/manifest.json` (confirm exact URL/version in `$d`). The Video Unity SDK is pre-1.0 - mention this when pinning/upgrading.
2. **Hard platform limits (state up front):**
   - **NO WebGL and NO UWP support** (native WebRTC binaries required).
   - **Android is ARM64-only (`IL2CPP`)** (no Mono / 32-bit ARMv7).
   - **5-participant video cap** in Unity scenes.
3. **Headline rule (`DontDestroyOnLoad` runner):** `StreamVideoClient.CreateDefaultClient()` (`StreamVideo.Core`) spawns a hidden persistent `GameObject` (`Stream Client Runner`) that drives `WebRTC.Update()`. Create it **exactly once per app run** from a persistent singleton (`if (Instance != null) { Destroy(gameObject); return; } DontDestroyOnLoad(gameObject);`). Never call it in reloadable scenes or Editor scripts.
4. **Silent failure trap (track binding):** Joining a call without binding video/audio tracks on `ParticipantView` succeeds silently with a black screen and no audio! Always wire track binding per `$d` (and handle mobile orientation + self-preview).
5. **Teardown (`OnDestroy`):** Leave any active call (`await _client.ActiveCall.LeaveAsync()`) BEFORE `await _client.DisconnectAsync()` and `_client.Dispose()` (otherwise remote peers see a frozen tile).
6. **Auth & API traps:**
   - `StreamVideo.Libs.Auth.AuthCredentials` is a different type from Chat's `AuthCredentials`. Video `ConnectUserAsync` has no automatic token-refresh hook - mint Video tokens with TTL longer than the longest expected call. Never ship `CreateDeveloperAuthToken` or `STREAM_API_SECRET`.
   - `GetCallAsync` throws `StreamApiException` on 404 (it does **not** return `null`) - handle not-found in `catch (StreamApiException)`. Check `if (this == null) return;` after `await` in `MonoBehaviour`s.
   - Neither SDK ships UI prefabs - build call UI with UGUI or UI Toolkit.
