# Stream Unity - non-negotiable rules + Unity pitfalls

Every rule below is stated once. Read it before writing code. The docs cover *how* to call each API; this file covers what the docs do not say and what fails silently.

---

## Scope and honesty

- **Chat and Video only.** No Stream Feeds SDK exists for Unity. Do not route to `/activity-feeds/docs/...` and do not invent a Unity feeds API.
- **Two SDKs, not one.** Separate repos, packages, assemblies, clients, and `AuthCredentials` types. `StreamChat.Libs.Auth.AuthCredentials` and `StreamVideo.Libs.Auth.AuthCredentials` are different types - never pass one where the other is expected, and never claim connecting one client connects the other. They share only the API key and the user id.
- **The Video SDK is pre-1.0** (0.11.0). Say so when the user pins a version or plans an upgrade: minor versions can change the surface, and there is no migration guide - the `CHANGELOG.md` is it.
- **Say no before writing code.** Run the feature gate in [`SKILL.md`](SKILL.md) Gate 3 first. Emitting `channel.ArchiveAsync(...)` or `call.StartScreenShareAsync(...)` and letting the compiler explain that they do not exist is the failure mode this rule prevents.
- **Never paste a `label="C#"` docs snippet into game code.** On the Chat pages that label means the **.NET server-side SDK**: it constructs `new StreamClient(apiKey, apiSecret)` and needs the secret. Only `label="Unity"` blocks are client code. See [`SKILL.md`](SKILL.md) "the fence label".
- **Neither SDK ships UI components.** Both ship a sample project. Do not tell the user to "add the channel list prefab" - there isn't one. Run [`ui.md`](ui.md).

## Secrets and auth

- The client holds only the **API key** and a **user token**. The API **secret** never goes into a scene, a `ScriptableObject`, `ProjectSettings`, a `Resources` folder, a built player, or chat - it stays server-side / in the CLI. A Unity build is trivially unpackable; treat anything shipped in `Assets/` as public.
- Token model: backend-issued token via an `ITokenProvider` in production; a CLI token (`getstream token <user_id>`, optionally `--ttl <duration>`) for local/demo; a static pasted token only when the user insists.
- **A hardcoded token must carry a comment saying why it is wrong for production**: it ships to every device, cannot be rotated or revoked, and defeats token refresh (the SDK has nothing to call when it expires).
- `StreamChatClient.CreateDeveloperAuthToken(userId)` and `StreamVideoClient.CreateDeveloperAuthToken(userId)` are **development only** - they require the app to have auth checks disabled, which means any client can impersonate any user. Never ship them, and never enable dev tokens on an app that has real users.
- **Only Chat has a production token-refresh hook.** `IStreamChatClient.ConnectUserAsync(apiKey, userId, ITokenProvider)` lets the SDK re-fetch on connect, reconnect, and expiry. `IStreamVideoClient.ConnectUserAsync` takes `AuthCredentials` only - a Video token that expires mid-session ends the session, so mint Video tokens with a TTL that outlives the longest expected call and reconnect with fresh credentials.
- Never invent or fabricate credentials. Reference them through a `ScriptableObject` config or `[SerializeField]` fields, never as literals scattered across scripts.
- User ids may contain only `a-z`, `0-9`, `@`, `_`, and `-`. Both SDKs ship `SanitizeUserId(...)` - use it on anything derived from a display name, Steam id, or platform account.

## THE headline rule: the client outlives the scene

`CreateDefaultClient()` on either SDK spawns a hidden `GameObject` (named `Stream Chat Client Runner` / `Stream Client Runner`, flagged `HideFlags.HideAndDontSave`) that carries a `MonoBehaviour` whose `Awake` calls **`DontDestroyOnLoad(gameObject)`**. That runner drives the client's per-frame `Update()` - and for Video also the required `WebRTC.Update()` coroutine.

Two consequences, and both bite:

1. **The client survives every scene load.** Create it in `Awake`/`Start` of an object that exists in a scene you reload, and each reload opens **another** client and **another** WebSocket. The user shows up multiple times, events fire N times, and MAU is billed for a connection you forgot. There is no automatic de-duplication.
2. **You cannot see the runner in the Hierarchy** to notice, because it is hidden - unless you enable the debug flag (below).

**Rule: create the client exactly once per application run, from an object that is itself persistent.** The two correct shapes:

```csharp
// 1. A single persistent manager - the common case.
public sealed class ChatManager : MonoBehaviour
{
    public static ChatManager Instance { get; private set; }
    public IStreamChatClient Client { get; private set; }

    private void Awake()
    {
        if (Instance != null)        // a reloaded scene brought a second copy
        {
            Destroy(gameObject);     // destroy the duplicate BEFORE it creates a client
            return;
        }

        Instance = this;
        DontDestroyOnLoad(gameObject);
        Client = StreamChatClient.CreateDefaultClient();
    }
}
```

```csharp
// 2. A RuntimeInitializeOnLoadMethod / bootstrap scene that is never reloaded.
//    Same rule: one CreateDefaultClient() call for the whole process.
```

Never call `CreateDefaultClient()` in a method that can run twice - not in a UI script's `Start`, not in a button handler, not in `OnEnable`, and never per channel or per call.

## Teardown: disconnect, then dispose - `Dispose()` does not disconnect

`IStreamChatClient.Dispose()` tears down the socket plumbing and destroys the runner, but it **does not disconnect the user** (the SDK source still carries `//StreamTodo: disconnect current user` at that line). Dispose alone leaves the user's presence to time out server-side.

```csharp
private async void OnDestroy()   // or on sign-out
{
    if (_client != null)
    {
        await _client.DisconnectUserAsync();   // presence goes offline now, not on a timeout
        _client.Dispose();
    }
}
```

For Video: `await _client.DisconnectAsync()` then `Dispose()`, and **leave the active call first** - `await client.ActiveCall.LeaveAsync()` - or other participants keep seeing a frozen tile until the server reaps the session.

`async void OnDestroy` is the one place `async void` is acceptable in this pack (Unity's message signature is `void`); wrap the body in try/catch so a failed disconnect during shutdown cannot throw into the engine.

## The runner does not run in Edit mode

If `Application.isPlaying` is false, the runner logs a warning, `DestroyImmediate`s itself, and **the client never ticks** - no events, no reconnect, nothing completes. So:

- **Never create a client from an editor script, an `[InitializeOnLoad]` hook, `OnValidate`, or a custom inspector.** If the user genuinely needs chat in an editor tool, they must call `IStreamChatClientEventsListener.Update()` and `Destroy()` themselves every editor tick.
- The same applies to tests that are not run in Play mode.

## Async in Unity: `await` continues on the main thread, and exceptions vanish

Both SDKs are `async Task`-based and their awaits resume on Unity's main thread, so touching `GameObject`s after an `await` is safe. Two rules still apply:

- **Never `async void` except for Unity message methods** (`Start`, `OnDestroy`, a button callback). An unobserved exception in an `async void` is swallowed - the call silently does nothing and no error appears. Return `Task` from your own methods and `await` them.
- **Always try/catch around Stream calls, and inspect `StreamApiException`.** Connect and join failures are normal (bad token, no permission, channel type missing, call not found), and the API throws rather than returning null. Use the `StreamApiExceptionExtensions.Is*` helpers to branch instead of string-matching messages.
- **Guard object lifetime after an await.** The `MonoBehaviour` you started from may have been destroyed while the request was in flight. Check `this == null` (Unity's fake-null works for destroyed objects) or a `_isDestroyed` flag before assigning to a UI field.

```csharp
private async Task ConnectAsync()
{
    try
    {
        var localUserData = await _client.ConnectUserAsync(_apiKey, _userId, _userToken);
        if (this == null) { return; }             // destroyed while connecting
        _label.text = $"Connected as {localUserData.User.Name}";
    }
    catch (StreamApiException e)
    {
        Debug.LogError($"Stream connect failed: {e.Message}");
    }
}
```

`GetCallAsync` is a specific trap: **the Video docs say it "will return null if the call was not found", and it does not.** The implementation awaits the coordinator API, which throws `StreamApiException` on a 404. `StreamCallNotFoundException` is declared in the SDK but never thrown anywhere. Handle not-found in `catch`, not with a null check.

## Video: you must bind tracks, or there is no audio and no video

This is the single most common Video integration failure, and it fails **silently** - the call connects, participants appear, `ParticipantCount` is right, and the screen is black.

Incoming media arrives as tracks that you attach to Unity components yourself:

```csharp
private void OnParticipantTrackAdded(IStreamVideoCallParticipant participant, IStreamTrack track)
{
    switch (track)
    {
        case StreamAudioTrack audioTrack:
            audioTrack.SetAudioSourceTarget(_audioSource);   // no call = no sound
            break;
        case StreamVideoTrack videoTrack:
            videoTrack.SetRenderTarget(_rawImage);           // no call = black tile
            break;
    }
}
```

- **Subscribe to `participant.TrackAdded` and bind there.** It fires for tracks published before you joined too.
- **Do not also iterate `participant.GetTracks()`** to bind - you would handle every track twice.
- **`TrackAdded` can fire more than once for the same participant.** A reconnect hands you new track instances. Update the existing binding; do not assume one-shot.
- **The local participant has no tracks.** Your own camera is never received from the server. Self-preview comes from `client.VideoDeviceManager.GetSelectedDeviceWebCamTexture()` assigned to `RawImage.texture`, and it changes when the selected device changes - re-read it in `SelectedDeviceChanged`. See [`ui.md`](ui.md).

## Video: incoming video is capped at 5 participants by default

The SDK auto-subscribes video for up to **5** participants; audio is auto-subscribed with no limit. Past 5, video is simply not requested and those tiles stay black with no error.

- Call `participant.SetIncomingVideoEnabled(true/false)` from your own visibility logic - on join and whenever a tile scrolls in or out of view.
- Call `participant.UpdateRequestedVideoResolution(new VideoResolution(w, h))` to match the rendered size. The default request is 1080p; asking for 1080p to fill a 240x135 thumbnail burns bandwidth that the server then takes back from the streams the user is actually watching.
- Lower the fleet-wide default with `StreamClientConfig.Video.DefaultParticipantVideoResolution` for larger calls.

Enabling video for every participant regardless of visibility is not a harmless default - the server downgrades resolution, framerate, or pauses video for **everyone** when total demand exceeds the link.

## Video: `MuteSelf` is a server round-trip, and it is fire-and-forget

`IStreamCall.MuteSelf(bool audio, bool video, bool screenShare)` returns `void` but internally calls `MuteUsersAsync` **without awaiting it** - failures are unobserved and there is nothing to await for UI feedback. It also throws if the local participant is not yet in `Participants`.

- To toggle the local user's own mic/camera, use the device managers: `client.AudioDeviceManager.SetEnabled(false)` / `client.VideoDeviceManager.SetEnabled(false)`. That stops capture locally, immediately, with no round-trip.
- Use `MuteUsersAsync(...)` directly (and await it) when you genuinely mean the server-side mute of *other* users, which needs the `MuteUsers` capability.

## Device info structs are never null - and `CameraDeviceInfo.IsValid` is not public

`MicrophoneDeviceInfo` and `CameraDeviceInfo` are `readonly struct`s, so `SelectedDevice` is never `null`; with nothing selected you get `default`.

- `MicrophoneDeviceInfo.IsValid` is **public** - use it.
- **`CameraDeviceInfo.IsValid` is `internal`**, despite the docs telling you to check it. From game code check `string.IsNullOrEmpty(device.Name)` or compare against `default(CameraDeviceInfo)` instead.
- `EnumerateDevices()` can return an empty sequence (no webcam, permission denied, headless CI). Never `.First()` it unguarded; `TryFindFirstWorkingDeviceAsync()` exists for exactly this.
---

## Reference Modules (Load Only What You Need)

| Module | Covers | Size |
|---|---|---:|
| [`references/RULES-chat-query-once-then-let-the-web.md`](references/RULES-chat-query-once-then-let-the-web.md) | Chat: query once, then let the WebSocket do the work; Mindful API usage (both SDKs); No wrapper or bridge abstractions | 12.1 KB |
