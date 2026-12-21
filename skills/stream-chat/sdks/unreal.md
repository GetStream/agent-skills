# Stream Chat - Unreal Engine (C++ / Blueprint)

**Docs lead:** Read the start pages first, write the code from them, then verify what they do not show in ONE search:

```bash
cat "$(getstream docs chat/unreal _index.md)"           # requirements, plugin install, client, channels, messages (18 KB)
cat "$(getstream docs chat/unreal init-and-users.md)"   # connect a user, tokens, disconnect
getstream docs search chat/unreal "<A> <B> <C>" --limit 6
```

## Non-Negotiable Unreal Pitfalls

1. **Scope, beta and engine versions:** Unreal has **Chat only** (no Video or Feeds SDK). The plugin is **beta** and supports **UE 5.7 and 5.8** (5.2-5.6 have no release). Always state beta status and any unsupported or undocumented feature honestly instead of guessing.
2. **Never translate JS/Unity/REST into C++ or scrape GitHub over HTTP:** Some `chat/unreal` pages carry JS snippets for concepts. **Every Unreal C++ class, property, delegate, method and header you write MUST be verified verbatim in the `chat/unreal` docs (or the installed plugin's headers)** - never invent C++ symbols and never fetch GitHub over HTTP when the docs are available.
3. **Headline trap (API key BEFORE play begins):** The client component reads its API key for REST when play begins and for the WebSocket when the user connects. A key set after the parent class's begin-play call connects the WebSocket fine, then fails every REST call with HTTP 401. Set the key in one of the three places the start page gives: the owning actor's constructor, above the parent's begin-play call (required when it is read from config), or the engine's default config file (`_index.md`).
4. **Client lifetime and teardown:** Attach the client component to a client-side local player actor such as the HUD, **never** to a replicated actor. One client per game instance; always disconnect the user when play ends so play-in-editor sessions do not leak connections (`init-and-users.md`).
5. **Async callbacks (weak pointers mandatory):** Every callback already runs on the game thread (no hop needed). Always capture a weak pointer to the owning object (never the raw object) and check that it is still valid at the top of every callback, nested ones included.
6. **Build modules and UMG widgets:** Add only the plugin's module to the game module's private dependencies (plus its UI module and UMG when you use the shipped widgets; set a widget up before adding it to the viewport). Never ship development tokens or `STREAM_API_SECRET`.
