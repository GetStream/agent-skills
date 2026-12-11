# Stream Chat - Unity Quick Reference

Stateful, headless C# client SDK (`StreamChat.Core`) for Unity (mobile, desktop, console, XR, WebGL).

## Install & Setup

Distributed as a `.unitypackage` on GitHub Releases (`GetStream/stream-chat-unity`, v5.x; Unity 6 requires >= v5.4.0). No UPM package or Asset Store listing:

```bash
# Resolve latest tag and download the .unitypackage, then Assets > Import Package > Custom Package
gh release view --repo GetStream/stream-chat-unity --json tagName,assets --jq '{tag: .tagName, assets: [.assets[].name]}'
gh release download <tag> --repo GetStream/stream-chat-unity --pattern "*.unitypackage" --dir /tmp
```

Setup checklist:
- **Newtonsoft.Json conflict**: the SDK vendors `com.unity.nuget.newtonsoft-json@3.0.2` under `Assets/Plugins/StreamChat/Libs/Serialization/`. If your project already has Newtonsoft, delete **one** copy (keep one that supports IL2CPP).
- **Keep `Assets/Plugins/StreamChat/link.xml` in `Assets/`**: removing or moving it breaks IL2CPP builds at runtime via managed stripping.
- **Custom `.asmdef` files**: plain scripts in `Assembly-CSharp` see `StreamChat.Core` automatically, but any custom `.asmdef` must add `"StreamChat.Core"` to `"references"`.
- **TextMeshPro**: required only for `SampleProject/`; delete `SampleProject/` if unused.

## Client Init & Connect User

`StreamChatClient.CreateDefaultClient()` spawns a hidden `DontDestroyOnLoad` runner `GameObject` (`Stream Chat Client Runner`). Create it **once** on a persistent singleton manager, and always `await DisconnectUserAsync()` **before** `Dispose()`:

```csharp
using System;
using System.Threading.Tasks;
using StreamChat.Core;
using StreamChat.Core.Configs;
using StreamChat.Core.Exceptions;
using StreamChat.Libs.Auth;
using UnityEngine;

public sealed class ChatManager : MonoBehaviour
{
    public static ChatManager Instance { get; private set; }
    public IStreamChatClient Client { get; private set; }
    [SerializeField] private string _apiKey;

    private void Awake()
    {
        if (Instance != null) { Destroy(gameObject); return; } // prevent duplicate clients on scene reload
        Instance = this;
        DontDestroyOnLoad(gameObject);
        Client = StreamChatClient.CreateDefaultClient(new StreamClientConfig { LogLevel = StreamLogLevel.FailureOnly });
    }

    public async Task ConnectAsync(string userId, ITokenProvider tokenProvider)
    {
        try {
            var me = await Client.ConnectUserAsync(_apiKey, StreamChatClient.SanitizeUserId(userId), tokenProvider);
            if (this == null) return; // guard destroyed MonoBehaviour after await
            Debug.Log($"Connected as {me.User.Name} ({me.UserId})");
        } catch (StreamApiException e) { Debug.LogError($"Connect failed [{e.Code}/{e.StatusCode}]: {e.ErrorMessage}"); }
    }

    private async void OnDestroy()
    {
        if (Instance == this) Instance = null;
        if (Client == null) return;
        try { await Client.DisconnectUserAsync(); } // Dispose() alone does NOT disconnect!
        catch (Exception e) { Debug.LogWarning(e.Message); }
        finally { Client.Dispose(); Client = null; }
    }
}
```

Implement `ITokenProvider` (`Task<string> GetTokenAsync(string userId)`) calling your authenticated backend. Never ship your API secret in `Assets/` or use `CreateDeveloperAuthToken` in production.

## Core Client Wiring (Headless Stateful Models)

Unity Chat ships **no prebuilt UI components** (only an optional UGUI `SampleProject`). Bind UGUI or UI Toolkit views directly to the SDK's stateful models (`IStreamChannel.Messages`, `IStreamChannel.Members`) and C# events, and **unsubscribe in `OnDestroy`**:

```csharp
public sealed class ChannelView : MonoBehaviour
{
    private IStreamChannel _channel;
    public void Bind(IStreamChannel channel) {
        Unbind(); _channel = channel;
        foreach (var msg in _channel.Messages) RenderMessage(msg);
        _channel.MessageReceived += OnMessageReceived;
        _channel.UserStartedTyping += OnUserStartedTyping;
    }
    private void OnMessageReceived(IStreamChannel ch, IStreamMessage msg) => RenderMessage(msg);
    private void OnUserStartedTyping(IStreamChannel ch, IStreamUser user) => ShowTyping(user.Name);
    private void Unbind() {
        if (_channel == null) return;
        _channel.MessageReceived -= OnMessageReceived;
        _channel.UserStartedTyping -= OnUserStartedTyping;
        _channel = null;
    }
    private void OnDestroy() => Unbind();
}
```

## Channels, Messages & Events

```csharp
using StreamChat.Core.QueryBuilders.Filters;
using StreamChat.Core.QueryBuilders.Filters.Channels;
using StreamChat.Core.QueryBuilders.Sort;
using StreamChat.Core.Requests;
using StreamChat.Core.StatefulModels;

// Get or create by ID & query user's channels (limit max 30; both auto-watch)
var channel = await client.GetOrCreateChannelWithIdAsync(ChannelType.Messaging, "general");
var filters = new IFieldFilterRule[] { ChannelFilter.Members.In(client.LocalUserData.UserId) };
var sort = ChannelSort.OrderByDescending(ChannelSortFieldName.LastMessageAt);
var channels = await client.QueryChannelsAsync(filters, sort, limit: 30, offset: 0);

// Send message with attachment, mentions, custom data, then paginate & react
var sent = await channel.SendNewMessageAsync(new StreamSendMessageRequest
{
    Text = "@Josh Check this out!",
    Attachments = new List<StreamAttachmentRequest> { new() { Type = "image", AssetUrl = "https://example.com/a.png" } },
    MentionedUsers = new List<IStreamUser> { josh },
    CustomData = new StreamCustomDataRequest { { "priority", "high" } },
});
await channel.LoadOlderMessagesAsync();
await sent.SendReactionAsync("like");
```

## Common Pitfalls

- **Duplicate clients on scene reload**: `CreateDefaultClient()` survives scene loads via `DontDestroyOnLoad`. Always guard with a persistent singleton; toggle **Tools > Stream > Toggle STREAM_DEBUG_ENABLED** to verify only one runner exists in the Hierarchy.
- **`Dispose()` does not disconnect**: always `await Client.DisconnectUserAsync()` before `Client.Dispose()` or the user stays online until server timeout.
- **Unwatched channels & Edit mode**: channels from `SearchMessagesAsync(WatchResultChannels = false)` are not watched -- call `await channel.WatchAsync()` or events never fire. The runner only ticks in Play mode (`Application.isPlaying`).
- **C# vs Unity doc snippets**: never copy `label="C#"` snippets from Stream docs (those are the `.NET` server SDK requiring an API secret); use `label="Unity"` only.
- **No guest/anonymous users & no Feeds SDK**: Unity Chat requires real user tokens (plan MAU for spectators), and no Stream Feeds Unity SDK exists.
- **AI assistants / bots**: build AI features with Stream Agents via backend/REST rather than hacking Chat channels; never embed LLM keys in Unity builds.

## Deeper Docs

```bash
d=$(getstream docs chat/unity)          # Unity C# Chat SDK docs, filters, events, lifecycle
```
