# Stream Chat - Unity (C#)

**Docs lead:** Read the start page first, write the code from it, then verify what it does not show in ONE search:

```bash
getstream docs chat/unity _index.md --lang unity   # install, client, connect, channels, messages, events, errors
getstream docs search chat/unity "<A> <B> <C>" --limit 6
```

## Non-Negotiable Unity Pitfalls

1. **Code fence trap (Unity tabs ONLY):** `chat/unity` pages hold multi-language tabs in which the C# tab is the **.NET server SDK**. Read **ONLY the code blocks labelled Unity** (`--lang unity`) and never paste server SDK code or secrets into Unity client scripts.
2. **Scope and UI:** Unity has separate Chat and Video SDKs, each with its own credentials type of the same name. Neither SDK ships UI prefabs - build chat UI with UGUI or UI Toolkit. No Feeds SDK exists for Unity. Chat installs as a `.unitypackage` import (start page, "Getting started"): it has no UPM package id, so never look one up on GitHub or add a Stream entry to `Packages/manifest.json`.
3. **Headline rule (one persistent client):** Creating the default client spawns a hidden persistent runner object. Create the client **exactly once per app run**, from a persistent singleton manager that survives scene loads. Never create it in a reloadable scene, a button handler or an Editor script (outside play mode the runner is destroyed and never ticks).
4. **Teardown (disposing does NOT disconnect):** Always disconnect the user BEFORE disposing the client, on destroy and on sign-out, inside a try/catch (`connection-lifecycle.md`).
5. **Auth and user IDs:** Connect with a token provider for production token refresh; never ship developer tokens or hardcoded production tokens. User IDs allow only `a-z`, `0-9`, `@`, `_`, `-`: use the SDK's sanitizer (`tokens-and-authentication.md`).
6. **Async and lifetime safety:** An await resumes on Unity's main thread. Keep async-void methods to Unity lifecycle callbacks, catch the SDK's API exception around Stream calls (`rate-limits.md`), and check that the behaviour still exists after every await.
7. **Queries and platforms:** Query channels once with pagination, then rely on WebSocket events instead of polling. Watch for IL2CPP managed stripping (`link.xml`), duplicate JSON library assemblies, and the WebGL constraints documented in the `chat/unity` docs.
