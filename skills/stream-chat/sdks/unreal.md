# Stream Chat - Unreal Engine (C++ / Blueprint)

**Docs lead:** Read the start pages first, write the code from them, then verify what they do not show in ONE search:

```bash
cat "$(getstream docs chat/unreal _index.md)"           # requirements, plugin install, client, channels, messages
cat "$(getstream docs chat/unreal init-and-users.md)"   # connect a user, tokens, disconnect
getstream docs search chat/unreal "<A> <B> <C>" --limit 6
```

## Non-Negotiable Unreal Pitfalls

1. **Scope, beta & engine versions:** Unreal has **Chat only** (no Video or Feeds SDK). The plugin is **beta** (`IsBetaVersion: true`) and supports **UE 5.7 and 5.8** (5.2-5.6 have no release). Always state beta status and any unsupported/undocumented feature honestly instead of guessing.
2. **Never translate JS/Unity/REST into C++ or scrape GitHub over HTTP:** Some `chat/unreal` pages carry JS snippets for concepts. **Every Unreal C++ class, `UPROPERTY`, delegate, method, and header you write MUST be verified verbatim in `chat/unreal` docs (or installed plugin headers)** - never invent C++ symbols and never fetch GitHub over HTTP when `getstream docs chat/unreal` is available. Core plugin headers are `"StreamChatClientComponent.h"`, `"Channel/ChatChannel.h"`, `"Channel/ChannelProperties.h"`, `"Channel/Message.h"`, and `"User/User.h"`.
3. **Headline trap (`ApiKey` BEFORE `BeginPlay`):** `UStreamChatClientComponent` captures `ApiKey` for REST in `BeginPlay()` and for WebSocket in `ConnectUser()`. Setting `Client->ApiKey` *after* `Super::BeginPlay()` connects the WebSocket fine, then fails every REST call with HTTP 401 (`api_key=`). Set `ApiKey` in one of three places (`_index.md`):
   - In the owning actor's constructor (`Client->ApiKey = ...`), OR
   - **Above `Super::BeginPlay()`** (required if read from a `Config` `UPROPERTY`), OR
   - In `DefaultEngine.ini` under `[/Script/StreamChat.StreamChatClientComponent]`.
4. **Client lifetime & teardown:** Attach `UStreamChatClientComponent` to a client-side local player actor (e.g. `AHUD`), **never** a replicated actor. One client per game instance; always call `Client->DisconnectUser()` in `EndPlay()` so PIE sessions do not leak connections (`init-and-users.md`).
5. **Async callbacks (`TWeakObjectPtr` mandatory):** Every `TFunction` callback already runs on the game thread (no `AsyncTask` hop needed). Always capture `TWeakObjectPtr<AMyHud>` (never raw `this`) and check `if (!WeakThis.IsValid()) return;` at the top of every callback (including nested callbacks).
6. **Build.cs modules & UMG widgets:** Add only `"StreamChat"` to `PrivateDependencyModuleNames` (plus `"StreamChatUi"` and `"UMG"` if using shipped `WBP_*` widgets; call `Setup` on widgets before `AddToViewport`). Never ship `UStreamChatClientComponent::DevToken()` or `STREAM_API_SECRET`.
