# Stream Video - Unity (C#)

**Docs lead:** Read the start pages first, write the code from them, then verify what they do not show in ONE search:

```bash
cat "$(getstream docs video/unity basics/installation.md)"   # git URL, manifest.json entry, dependencies
cat "$(getstream docs video/unity basics/quickstart.md)"     # client, calls, camera/mic, participant tracks
getstream docs search video/unity "<A> <B> <C>" --limit 6
```

## Non-Negotiable Unity Video Pitfalls

1. **Install (UPM git URL):** The package ID is `io.getstream.video` (never `com.getstream.video`). Add it to `Packages/manifest.json` using the git URL and version pin in `basics/installation.md`, and remove `com.unity.webrtc` (the SDK embeds its own WebRTC).
2. **Hard platform limits (state up front):**
   - **NO WebGL, UWP, Mono, iOS Simulator, Intel Mac, or Linux** (`guides/limits.md`).
   - **Every player build is `IL2CPP`; Android is ARM64-only** (no 32-bit ARMv7).
   - **Video is auto-subscribed for 5 participants only;** beyond that, enable video per participant (`guides/video-optimization.md`).
3. **Headline rule (one persistent client):** `StreamVideoClient.CreateDefaultClient()` spawns a hidden `DontDestroyOnLoad` runner `GameObject` driving WebRTC. Create the client **exactly once per app run** from a `DontDestroyOnLoad` singleton; never in a reloadable scene or an Editor script (`guides/client-lifecycle.md`).
4. **Silent failure trap (track binding):** Joining a call without binding video and audio tracks succeeds silently with a black screen and no audio. `TrackAdded` does not replay tracks that already exist - when binding a participant, walk existing `Tracks` first, then subscribe (`basics/quickstart.md --section "Handling participant tracks"`).
5. **Teardown:** Call `LeaveAsync()` BEFORE disconnecting/disposing the client, or remote peers see a frozen tile (`guides/client-lifecycle.md`).
6. **Auth & API traps:**
   - Video's `AuthCredentials` is a different type from Chat's `AuthCredentials`. Pass a `TokenProvider` when connecting for token refresh (`guides/client-auth.md`). Never ship dev tokens or `STREAM_API_SECRET`.
   - Getting a nonexistent call: handle both null/empty result and API exceptions (`guides/errors.md`). In a `MonoBehaviour`, check `this != null` after every `await`.
   - Neither SDK ships UI prefabs - build call UI with UGUI or UI Toolkit.
