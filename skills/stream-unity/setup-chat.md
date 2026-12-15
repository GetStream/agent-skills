# Stream Unity - Chat setup (integrate / new project)

Run once per session for Chat integrate or new-project requests after [`SKILL.md`](SKILL.md) Step 0's three gates pass. Obey [`RULES.md`](RULES.md) throughout. For Video setup, see [`setup-video.md`](setup-video.md).

---

## 1. Install - `.unitypackage` into `Assets/`

Distribution is **GitHub Releases only** (no UPM package, no Asset Store listing). Resolve the tag rather than guessing it:

```bash
gh release view --repo GetStream/stream-chat-unity --json tagName,assets \
  --jq '{tag: .tagName, assets: [.assets[].name]}'
# -> {"tag":"v5.7.0","assets":["Stream.Chat.Unity.SDK.5.7.0.unitypackage"]}

gh release download v5.7.0 --repo GetStream/stream-chat-unity \
  --pattern "*.unitypackage" --dir /tmp
```

**Ask the user to close the Unity Editor first** if open (batch-mode import cannot take the project lock):

```bash
UNITY="/Applications/Unity/Hub/Editor/6000.0.32f1/Unity.app/Contents/MacOS/Unity"   # match ProjectVersion.txt
"$UNITY" -batchmode -quit -logFile /tmp/unity-import.log \
  -projectPath "<absolute path to the Unity project>" \
  -importPackage /tmp/Stream.Chat.Unity.SDK.5.7.0.unitypackage
```

(Windows: `C:\Program Files\Unity\Hub\Editor\<version>\Editor\Unity.exe`. Linux: `~/Unity/Hub/Editor/<version>/Editor/Unity`.)

If the editor cannot be driven from the shell: **Assets > Import Package > Custom Package**, pick the `.unitypackage`, **Import** (leave everything checked).

Verify and resolve dependencies after import:

```bash
ls Assets/Plugins/StreamChat            # Core, Libs, EditorTools, SampleProject, Samples, Tests, link.xml
head -3 Assets/Plugins/StreamChat/Changelog.txt
grep -n "newtonsoft\|textmeshpro" Packages/manifest.json
```

- **Newtonsoft.Json:** the SDK vendors `com.unity.nuget.newtonsoft-json@3.0.2` under `Assets/Plugins/StreamChat/Libs/Serialization/`. If the project already has Newtonsoft, delete one copy (the vendored folder or the existing package/DLL); keep a copy that supports IL2CPP (the vendored copy does).
- **TextMeshPro** is needed only by `SampleProject`. Delete `Assets/Plugins/StreamChat/SampleProject/` if unwanted rather than adding TMP.
- **`Assets/Plugins/StreamChat/link.xml` must stay inside `Assets/`.** Moving or deleting it breaks IL2CPP builds at runtime with no editor warning ([`RULES.md`](RULES.md)).
- `Tests/` and `EditorTools/` are gated behind their own assembly definitions and compiler flags.

### Assembly definitions

`StreamChat.Core` is `autoReferenced: true` for plain `Assembly-CSharp` scripts. If user scripts live under a custom `.asmdef`, add `"StreamChat.Core"` to `"references"` (`StreamChat.Libs` is pulled automatically).

---

## 2. Credentials & Seeding

Collect API key, user token, and optional seed data in **one** message, then act:

> To wire this with real data I need: (1) fetch API key & mint a token via Stream CLI, or paste them? (2) token expiry (`1h`, `1d`, never)? (3) seed a channel so there is data on first launch?

```bash
getstream init                          # required once per project dir
getstream token sam --ttl 2h            # or omit --ttl for non-expiring dev token

# Seed users + a channel so QueryChannelsAsync is non-empty on first launch:
getstream api UpdateUsers --request '{"users":{"sam":{"id":"sam","name":"Sam"},"alice":{"id":"alice","name":"Alice"}}}'
getstream api GetOrCreateChannel --type messaging --id general \
  --request '{"data":{"created_by_id":"sam","members":[{"user_id":"sam"},{"user_id":"alice"}]}}'
getstream api SendMessage --type messaging --id general \
  --request '{"message":{"user_id":"alice","text":"Hey, welcome in."}}'
```

`getstream env` has **no Unity target** - store public credentials in a `ScriptableObject` (`Assets/Scripts/Stream/StreamCredentials.cs`, add `.asset` to `.gitignore` if it holds a real token). Anything in `Assets/` ships publicly: the API key is safe there; the API **secret** never is.

```csharp
using UnityEngine;

[CreateAssetMenu(fileName = "StreamCredentials", menuName = "Stream/Credentials")]
public sealed class StreamCredentials : ScriptableObject
{
    [Tooltip("Public API key from the Stream dashboard. Safe to ship.")]
    public string ApiKey;
    public string UserId;
    [Tooltip("DEMO ONLY. Production issues tokens from your backend via ITokenProvider.")]
    public string UserToken;
}
```

---

## 3. Wire the Chat Client

One persistent manager, one client, correct teardown across scene loads ([`RULES.md`](RULES.md)):

```csharp
using System;
using System.Threading.Tasks;
using StreamChat.Core;
using StreamChat.Core.Configs;
using StreamChat.Core.Exceptions;
using StreamChat.Core.QueryBuilders.Filters;
using StreamChat.Core.QueryBuilders.Filters.Channels;
using StreamChat.Core.QueryBuilders.Sort;
using StreamChat.Core.StatefulModels;
using UnityEngine;

public sealed class ChatManager : MonoBehaviour
{
    public static ChatManager Instance { get; private set; }

    public IStreamChatClient Client { get; private set; }
    public event Action<IStreamChannel> ChannelReady;

    [SerializeField] private StreamCredentials _credentials;

    private void Awake()
    {
        if (Instance != null)
        {
            Destroy(gameObject);
            return;
        }

        Instance = this;
        DontDestroyOnLoad(gameObject);

        Client = StreamChatClient.CreateDefaultClient(new StreamClientConfig
        {
            LogLevel = StreamLogLevel.FailureOnly,   // StreamLogLevel.Debug while developing
        });
    }

    private async void Start()
    {
        try
        {
            await ConnectAndLoadAsync();
        }
        catch (StreamApiException e)
        {
            Debug.LogError($"Stream Chat connect failed [{e.Code}/{e.StatusCode}]: {e.ErrorMessage}");
        }
    }

    private async Task ConnectAndLoadAsync()
    {
        var localUserData = await Client.ConnectUserAsync(
            _credentials.ApiKey,
            StreamChatClient.SanitizeUserId(_credentials.UserId),
            _credentials.UserToken);

        if (this == null) { return; }

        Debug.Log($"Connected as {localUserData.User.Name} ({localUserData.UserId})");

        // ONE query. Returned channels are watched via WebSocket - never poll or re-query per event.
        var filters = new IFieldFilterRule[]
        {
            ChannelFilter.Members.In(localUserData.UserId),
        };
        var sort = ChannelSort.OrderByDescending(ChannelSortFieldName.LastMessageAt);

        var channels = await Client.QueryChannelsAsync(filters, sort, limit: 30);
        if (this == null) { return; }

        foreach (var channel in channels)
        {
            Debug.Log($"{channel.Name ?? channel.Id}: {channel.Messages.Count} message(s)");
            ChannelReady?.Invoke(channel);   // hand to UI - see ui.md
        }
    }

    private async void OnDestroy()
    {
        if (Instance == this) { Instance = null; }
        if (Client == null) { return; }

        try
        {
            // Dispose() does NOT disconnect the user; without this the user lingers online.
            await Client.DisconnectUserAsync();
        }
        catch (Exception e)
        {
            Debug.LogWarning($"Stream Chat disconnect on shutdown: {e.Message}");
        }
        finally
        {
            Client.Dispose();
            Client = null;
        }
    }
}
```

Idempotent get-or-create from the client:

```csharp
var channel = await Client.GetOrCreateChannelWithIdAsync(ChannelType.Messaging, "general");
await channel.SendNewMessageAsync("Hello");
```

### Production auth (`ITokenProvider`)

Chat supports automatic refresh on connect, reconnect, and expiry:

```csharp
using System.Threading.Tasks;
using StreamChat.Libs.Auth;

public sealed class BackendTokenProvider : ITokenProvider
{
    public Task<string> GetTokenAsync(string userId)
    {
        // Call your authenticated backend endpoint and return the JWT it issues.
    }
}

await Client.ConnectUserAsync(apiKey, userId, new BackendTokenProvider());
```

---

## 4. UI & Verify

Build UGUI / UI Toolkit views using [`ui.md`](ui.md). Verify in Play mode (`Tools > Stream > Toggle STREAM_DEBUG_ENABLED`, `StreamLogLevel.Debug`):
- Console shows `Connected as <name>` and non-zero channels.
- Sending from Dashboard **Chat Explorer** fires `channel.MessageReceived` without re-querying.
- Exiting Play mode marks the user offline promptly (`DisconnectUserAsync` awaited).
- Exactly **one** `Stream Chat Client Runner` exists in the Hierarchy.

Check [`platforms.md`](platforms.md) before device/IL2CPP builds.
