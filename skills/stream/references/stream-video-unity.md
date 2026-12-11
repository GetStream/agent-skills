# Stream Video - Unity Quick Reference

C# / Unity WebRTC calling and audio rooms with `io.getstream.video` (pre-1.0 UPM package; no WebGL support).

## Install & Setup

Add the UPM git dependency in `Packages/manifest.json` pinned to a verified release tag (`git` must be on `PATH`; tag naming omits `v` on `0.11.0`):

```json
{
  "dependencies": {
    "io.getstream.video": "https://github.com/GetStream/stream-video-unity.git?path=/Packages/StreamVideo#0.11.0"
  }
}
```

- **Assembly definitions**: plain `Assets/` scripts resolve automatically; custom `.asmdef` files must reference `StreamVideo.Core`.
- **Do NOT install `com.unity.webrtc`**: the SDK vendors its own patched fork (`io.stream.unity.webrtc`).
- **Platform build settings**: Android requires IL2CPP + ARM64 + min API 23 + Internet "Require". iOS requires Camera/Microphone usage descriptions, Bitcode `NO`, and Project Settings -> Audio -> DSP Buffer Size = **Best Latency**. Keep `link.xml` in `Assets/` for IL2CPP builds.

## Client Init & Auth

`CreateDefaultClient()` spawns a hidden `DontDestroyOnLoad` runner `GameObject` (`Stream Client Runner`). Create it **once** in a persistent singleton `MonoBehaviour` (never in Edit mode or a reloaded scene without duplicate-guarding).

```csharp
using StreamVideo.Core;
using StreamVideo.Core.Configs;
using StreamVideo.Libs.Auth;
using UnityEngine;

public sealed class VideoManager : MonoBehaviour {
    public static VideoManager Instance { get; private set; }
    public IStreamVideoClient Client { get; private set; }

    private void Awake() {
        if (Instance != null) { Destroy(gameObject); return; }
        Instance = this;
        DontDestroyOnLoad(gameObject);
        Client = StreamVideoClient.CreateDefaultClient(new StreamClientConfig {
            Video = { DefaultParticipantVideoResolution = VideoResolution.Res_720p },
        });
    }

    public async Task ConnectAsync(string apiKey, string userId, string token) {
        await Client.ConnectUserAsync(new AuthCredentials(
            apiKey, StreamVideoClient.SanitizeUserId(userId), token));
    }

    private async void OnDestroy() {
        if (Instance == this) Instance = null;
        if (Client == null) return;
        if (Client.ActiveCall != null) await Client.ActiveCall.LeaveAsync();
        await Client.DisconnectAsync(); // Dispose() alone does not disconnect
        Client.Dispose();
    }
}
```

Note: Video has no `ITokenProvider` auto-refresh hook (unlike Chat) and no guest/anonymous users; mint real per-user tokens with sufficient TTL for the call.

## Creating & Joining Calls

Call types: `StreamCallType.Default`, `StreamCallType.Livestream`, `StreamCallType.AudioRoom`, `StreamCallType.Custom("...")` (never ship `StreamCallType.Development`).

```csharp
var call = await Client.JoinCallAsync(
    StreamCallType.Default, callId, create: true, ring: false, notify: false);

// Create/fetch without joining:
// var call = await Client.GetOrCreateCallAsync(StreamCallType.Default, callId);
// Leave (local) vs End (all participants):
await call.LeaveAsync();
// await call.EndAsync();
```

## Call UI & Media Controls

The Unity SDK ships **no prebuilt UI components** (only a sample project under Package Manager -> Samples). You MUST bind incoming tracks to UGUI `RawImage` and `AudioSource` components in your `ParticipantView`, or video stays black and audio stays silent:

```csharp
using StreamVideo.Core.StatefulModels;
using StreamVideo.Core.StatefulModels.Tracks;
using UnityEngine;
using UnityEngine.UI;

public sealed class ParticipantView : MonoBehaviour {
    [SerializeField] private RawImage _video;
    [SerializeField] private AudioSource _audioSource;
    private IStreamVideoCallParticipant _participant;

    public void Init(IStreamVideoCallParticipant participant) {
        _participant = participant;
        _participant.TrackAdded += OnTrackAdded; // fires for existing + future tracks
    }

    private void OnTrackAdded(IStreamVideoCallParticipant p, IStreamTrack track) {
        if (track is StreamAudioTrack a) a.SetAudioSourceTarget(_audioSource);
        else if (track is StreamVideoTrack v) v.SetRenderTarget(_video);
    }

    private void OnDestroy() {
        if (_participant != null) _participant.TrackAdded -= OnTrackAdded;
    }
}
```

Local media controls (prefer device managers over `call.MuteSelf`, which is an unawaited server round-trip):

```csharp
var mic = await Client.AudioDeviceManager.TryFindFirstWorkingDeviceAsync();
if (mic.HasValue) Client.AudioDeviceManager.SelectDevice(mic.Value, enable: true);
Client.AudioDeviceManager.SetEnabled(!Client.AudioDeviceManager.IsEnabled);
Client.VideoDeviceManager.SetEnabled(!Client.VideoDeviceManager.IsEnabled);
// Local self-preview has no server track: assign Client.VideoDeviceManager.GetSelectedDeviceWebCamTexture() to RawImage.texture
```

## Ringing / Livestream Basics

- **Ringing**: `JoinCallAsync(..., ring: true)` notifies members, but the Unity SDK does **not** expose an incoming-call event to answer with (`AcceptAsync` / `RejectAsync` require your own push handling). Keep `ring: false` unless you wire external push.
- **Livestream / Audio Room backstage**: `await call.GoLiveAsync()` / `await call.StopLiveAsync()` (check `call.HasPermissions(OwnCapability.StartBroadcastCall)` and `call.Backstage`).

## Common Pitfalls

- **Unbound tracks = silent black tiles**: subscribe only to `participant.TrackAdded` (do not also iterate `GetTracks()` or you bind twice) and call `SetRenderTarget(_rawImage)` + `SetAudioSourceTarget(_audioSource)`.
- **Incoming video capped at 5 participants**: past 5 participants, call `participant.SetIncomingVideoEnabled(isVisible)` and `UpdateRequestedVideoResolution(...)` from your layout.
- **Duplicate hidden runners on scene reload**: guard `CreateDefaultClient()` with a `DontDestroyOnLoad` singleton; enable **Tools -> Stream -> Toggle STREAM_DEBUG_ENABLED** to inspect runners in the Hierarchy.
- **`GetCallAsync` throws on 404**: despite docs saying it returns `null`, it throws `StreamApiException`; handle not-found in `catch`.
- **`CameraDeviceInfo.IsValid` is `internal`**: check `!string.IsNullOrEmpty(camera.Name)` instead, and guard `this == null` after every `await`.
- **WebGL is unsupported**: Unity WebRTC does not run on WebGL.

## Deeper Docs

```bash
d=$(getstream docs video/unity)
cat "$d/INDEX.md"
```
