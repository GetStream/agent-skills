# Stream Unity - Video setup (integrate / new project)

Run once per session for Video integrate or new-project requests after [`SKILL.md`](SKILL.md) Step 0's three gates pass (Unity 2020.3+, no WebGL, no UWP, Android ARM64 only). Obey [`RULES.md`](RULES.md) throughout. For Chat setup, see [`setup-chat.md`](setup-chat.md).

---

## 1. Install - UPM package from a git URL

Edit `Packages/manifest.json` and **pin the release tag** (an unpinned git URL tracks `main` silently). Note the Video repo tags have **no `v` prefix** (`0.11.0`, not `v0.11.0`):

```bash
gh api repos/GetStream/stream-video-unity/releases/latest --jq .tag_name
```

```jsonc
// Packages/manifest.json
{
  "dependencies": {
    "io.getstream.video": "https://github.com/GetStream/stream-video-unity.git?path=/Packages/StreamVideo#0.11.0"
  }
}
```

Two unlisted requirements:
- **`git` must be on PATH** for the Unity Editor process (UPM shells out to `git`).
- The SDK **vendors a WebRTC fork** (`io.stream.unity.webrtc@3.0.0-pre.8-stream.1`). Do **not** install `com.unity.webrtc`.

Verify after Unity resolves:

```bash
find Library/PackageCache -maxdepth 1 -name "io.getstream.video*"
cat Library/PackageCache/io.getstream.video@*/package.json | grep -E '"version"|"unity"'
```

Sample project: **Window > Package Manager > In Project > Stream Video & Audio Chat SDK > Samples > Import**.

### Assembly definitions

`StreamVideo.Core` is `autoReferenced: true` for plain `Assembly-CSharp` scripts. If user scripts live under a custom `.asmdef`, add `"StreamVideo.Core"` to `"references"` (`StreamVideo.Libs` is pulled automatically).

---

## 2. Credentials

Collect API key and user token in **one** message, then act:

```bash
getstream init
getstream token sam --ttl 2h
```

**Video needs no seeding** - `JoinCallAsync(..., create: true)` creates the call on first join. Test with a second participant (second build or Stream's web demo app with a different user token).

`getstream env` has **no Unity target** - store public credentials in a `ScriptableObject` (`Assets/Scripts/Stream/StreamCredentials.cs`, add `.asset` to `.gitignore` if it holds a real token). Anything in `Assets/` ships publicly: the API key is safe there; the API **secret** never is.

```csharp
using UnityEngine;

[CreateAssetMenu(fileName = "StreamCredentials", menuName = "Stream/Credentials")]
public sealed class StreamCredentials : ScriptableObject
{
    [Tooltip("Public API key from the Stream dashboard. Safe to ship.")]
    public string ApiKey;
    public string UserId;
    [Tooltip("DEMO ONLY. Production fetches a fresh token from your backend before connecting.")]
    public string UserToken;
}
```

---

## 3. Wire the Video Client

One persistent manager, one client, device selection before join, track binding, and clean `LeaveAsync` + `DisconnectAsync` + `Dispose` in `OnDestroy`:

```csharp
using System;
using System.Linq;
using System.Threading.Tasks;
using StreamVideo.Core;
using StreamVideo.Core.Configs;
using StreamVideo.Core.Exceptions;
using StreamVideo.Core.StatefulModels;
using StreamVideo.Libs.Auth;
using UnityEngine;

public sealed class VideoManager : MonoBehaviour
{
    public static VideoManager Instance { get; private set; }

    public IStreamVideoClient Client { get; private set; }

    [SerializeField] private StreamCredentials _credentials;
    [SerializeField] private ParticipantView _participantViewPrefab;   // see ui.md
    [SerializeField] private Transform _participantRoot;

    private void Awake()
    {
        if (Instance != null) { Destroy(gameObject); return; }

        Instance = this;
        DontDestroyOnLoad(gameObject);

        Client = StreamVideoClient.CreateDefaultClient(new StreamClientConfig
        {
            LogLevel = StreamLogLevel.FailureOnly,
            Video =
            {
                // Default request is 1080p per participant. Lower it for grid layouts.
                DefaultParticipantVideoResolution = VideoResolution.Res_720p,
            },
        });
    }

    private async void Start()
    {
        try
        {
            await Client.ConnectUserAsync(new AuthCredentials(
                _credentials.ApiKey,
                StreamVideoClient.SanitizeUserId(_credentials.UserId),
                _credentials.UserToken));

            if (this == null) { return; }

            // Select devices before joining so the first published frame is not black.
            var mic = await Client.AudioDeviceManager.TryFindFirstWorkingDeviceAsync();
            if (mic.HasValue) { Client.AudioDeviceManager.SelectDevice(mic.Value, enable: true); }

            var camera = Client.VideoDeviceManager.EnumerateDevices().FirstOrDefault();
            if (!string.IsNullOrEmpty(camera.Name))
            {
                // CameraDeviceInfo.IsValid is internal - check Name, not IsValid.
                Client.VideoDeviceManager.SelectDevice(camera, VideoResolution.Res_720p, enable: true);
            }
        }
        catch (StreamApiException e)
        {
            Debug.LogError($"Stream Video connect failed [{e.Code}/{e.StatusCode}]: {e.ErrorMessage}");
        }
    }

    public async Task JoinAsync(string callId)
    {
        try
        {
            // Keep ring: false - Unity Video SDK exposes no incoming-call event to answer with.
            var call = await Client.JoinCallAsync(
                StreamCallType.Default, callId, create: true, ring: false, notify: false);

            if (this == null) { return; }

            call.ParticipantJoined += OnParticipantJoined;
            call.ParticipantLeft += OnParticipantLeft;

            foreach (var participant in call.Participants)
            {
                CreateParticipantView(participant);
            }
        }
        catch (StreamApiException e)
        {
            // GetCallAsync/JoinCallAsync throw on not-found (they do not return null).
            Debug.LogError($"Join failed [{e.Code}/{e.StatusCode}]: {e.ErrorMessage}");
        }
    }

    private void OnParticipantJoined(IStreamVideoCallParticipant participant)
        => CreateParticipantView(participant);

    private void OnParticipantLeft(string sessionId, string userId)
    {
        foreach (var view in _participantRoot.GetComponentsInChildren<ParticipantView>())
        {
            if (view.SessionId == sessionId) { Destroy(view.gameObject); }
        }
    }

    private void CreateParticipantView(IStreamVideoCallParticipant participant)
    {
        var view = Instantiate(_participantViewPrefab, _participantRoot);
        view.Init(participant);   // binds video/audio tracks - ui.md
    }

    private async void OnDestroy()
    {
        if (Instance == this) { Instance = null; }
        if (Client == null) { return; }

        try
        {
            // Leave first so other participants do not keep a frozen tile.
            if (Client.ActiveCall != null) { await Client.ActiveCall.LeaveAsync(); }
            await Client.DisconnectAsync();
        }
        catch (Exception e)
        {
            Debug.LogWarning($"Stream Video disconnect on shutdown: {e.Message}");
        }
        finally
        {
            Client.Dispose();
            Client = null;
        }
    }
}
```

`ParticipantView` (track binding via `SetRenderTarget` / `SetAudioSourceTarget`) lives in [`ui.md`](ui.md) - without it, the call connects with a black screen. On Android/iOS, request camera/mic permissions first ([`platforms.md`](platforms.md)).

### Production auth

**Video has no `ITokenProvider` refresh hook** (`ConnectUserAsync` takes `AuthCredentials` only). Fetch a fresh token from your authenticated backend right before connecting, mint a TTL longer than the expected call, and re-fetch + reconnect on auth failure.

---

## 4. UI & Verify

Build participant tiles and controls using [`ui.md`](ui.md). Verify in Play mode (`Tools > Stream > Toggle STREAM_DEBUG_ENABLED`, `StreamLogLevel.Debug`):
- `ConnectUserAsync` and `JoinCallAsync` succeed and `call.Participants` contains the local participant.
- A second participant joining the same call id renders **moving video and audible audio** (`SetRenderTarget` + `SetAudioSourceTarget` wired).
- Self-preview renders local `WebCamTexture`.
- Exactly **one** `Stream Client Runner` exists in the Hierarchy.

Check [`platforms.md`](platforms.md) before device/IL2CPP builds.
