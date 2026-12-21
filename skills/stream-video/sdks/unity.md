# Stream Video - Unity (C#)

**Docs lead:** Read the start pages first, write the code from them, then verify what they do not show in ONE search:

```bash
cat "$(getstream docs video/unity basics/installation.md)"   # git URL, manifest.json entry, dependencies
cat "$(getstream docs video/unity basics/quickstart.md)"     # client, calls, camera and microphone, participant tracks (17 KB)
getstream docs search video/unity "<A> <B> <C>" --limit 6
```

## Non-Negotiable Unity Video Pitfalls

1. **Install (UPM git URL):** The package id is `io.getstream.video` (never `com.getstream.video`). Add it to `Packages/manifest.json` with the git URL and version pin that `basics/installation.md` shows, and remove `com.unity.webrtc` (the SDK embeds its own WebRTC).
2. **Hard platform limits (state up front):**
   - **NO WebGL, UWP, Mono, iOS simulator, Intel Mac or Linux** (full list: `guides/limits.md`).
   - **Every player build is `IL2CPP`; Android is ARM64-only** (no 32-bit ARMv7).
   - **Video is auto-subscribed for 5 participants only;** beyond that, enable it per participant (`guides/video-optimization.md`).
3. **Headline rule (one persistent client):** Creating the default client spawns a hidden persistent runner object that drives WebRTC. Create the client **exactly once per app run**, from a persistent singleton that survives scene loads; never in a reloadable scene or an Editor script (`guides/client-lifecycle.md`).
4. **Silent failure trap (track binding):** Joining a call without binding video and audio tracks succeeds silently with a black screen and no audio! The track-added event does not replay tracks that already exist: when you bind a participant, walk its existing tracks first, then subscribe (`basics/quickstart.md --section "Handling participant tracks"`).
5. **Teardown:** Leave the active call BEFORE disconnecting and disposing the client, or remote peers see a frozen tile (`guides/client-lifecycle.md`).
6. **Auth and API traps:**
   - Video's credentials type is a different type from Chat's of the same name. For token refresh, pass a token provider when connecting (`guides/client-auth.md`). Never ship developer tokens or the API secret.
   - Getting a call that does not exist: handle both an empty result and an API exception (`guides/errors.md`). In a behaviour, check that the object still exists after every await.
   - Neither SDK ships UI prefabs - build call UI with UGUI or UI Toolkit.
