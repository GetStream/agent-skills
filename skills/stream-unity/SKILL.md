---
name: stream-unity
description: "Build, integrate, and answer how-to questions for Stream Chat and Stream Video in Unity Engine games and apps. Use for Unity / C# / MonoBehaviour project work - the Chat .unitypackage and the Video UPM package, StreamChatClient / StreamVideoClient wiring, ConnectUserAsync and tokens, channels and messages, calls and participant tracks, camera and microphone devices, building the UI yourself on UGUI or UI Toolkit, IL2CPP, and Android / iOS / desktop / WebGL player settings. Triggers on unity, unity engine, unity 6, unity 2022, monobehaviour, .unitypackage, Packages/manifest.json, asmdef, il2cpp, ugui, rawimage, audiosource, webcamtexture, StreamChatClient, IStreamChatClient, IStreamChannel, StreamVideoClient, IStreamVideoClient, IStreamCall, StreamVideoTrack, in-game chat, unity video call. Chat and Video only - there is no Stream Feeds SDK for Unity."
license: See LICENSE in repository root
compatibility: Requires a Unity project (Unity 2020.3+ for Video, 2019.4+ for Chat) for build/integrate work. Docs lookups use `getstream docs` (CLI first). The `getstream` CLI is the default path for credentials (API key + user token); optional if the user pastes them.
metadata:
  author: GetStream
allowed-tools: >-
  Read, Write, Edit, Glob, Grep,
  WebFetch(domain:getstream.io),
  WebFetch(domain:github.com),
  WebFetch(domain:raw.githubusercontent.com),
  Bash(ls *),
  Bash(grep *),
  Bash(find * *),
  Bash(find . *),
  Bash(cat *.json), Bash(cat *.asmdef), Bash(cat *.asset),
  Bash(jq *),
  Bash(gh release *),
  Bash(gh api *),
  Bash(unzip *),
  Bash(curl -sL *),
  Bash(getstream *)
---

# Stream Unity - docs orchestrator for Unity Engine

**Chat and Video only.** There is no Stream Feeds SDK for Unity. If the user asks for activity feeds in Unity, state that immediately and offer the server REST API path (via `stream-backend` skill) or a companion app SDK rather than inventing an API.

**Two completely separate SDKs.** Different repos, install mechanisms, maturity, platforms, and assemblies (`StreamChat.Libs.Auth.AuthCredentials` and `StreamVideo.Libs.Auth.AuthCredentials` are distinct types). Connecting a user to one does not connect them to the other.

| | Chat | Video |
|---|---|---|
| Repo | `GetStream/stream-chat-unity` (default branch `develop`) | `GetStream/stream-video-unity` (default branch `main`) |
| Latest | **v5.7.0** (stable 5.x) | **0.11.0** (pre-1.0) |
| Install | `.unitypackage` from GitHub Releases into `Assets/` | UPM git URL in `Packages/manifest.json` |
| Entry point | `StreamChatClient.CreateDefaultClient()` -> `IStreamChatClient` (`StreamChat.Core`) | `StreamVideoClient.CreateDefaultClient()` -> `IStreamVideoClient` (`StreamVideo.Core`) |
| Platforms | All Unity targets incl. WebGL | Android (ARM64 only), iOS, Windows x64, macOS, Linux. **No WebGL, no UWP** |
| Pre-built UI | **None** (sample project only) | **None** (sample project only) |

**Neither SDK ships reusable UI components.** Every chat row, bubble, participant tile, and call button is code you write on UGUI or UI Toolkit - run [`ui.md`](ui.md) when building UI.

**Rules (read once per session):** [`RULES.md`](RULES.md) - non-negotiable rules + Unity pitfalls (hidden `DontDestroyOnLoad` runner, track binding, IL2CPP stripping, player settings). Read before writing code.

---

## Docs Convention (CLI First - Zero Web Fetches)

Always read local single-SDK docs through `getstream docs` first:

```bash
d=$(getstream docs chat/unity)                          # Chat Unity C# docs (start with $d/INDEX.md)
d=$(getstream docs video/unity)                         # Video Unity C# docs (start with $d/INDEX.md)
getstream docs search chat/unity "ConnectUserAsync"     # fast targeted lookup
getstream docs search video/unity "StreamVideoClient"
```

| Product | CLI doc id (preferred) | Web fallback (only if CLI unavailable) |
|---|---|---|
| Chat (Unity C#) | `getstream docs chat/unity` | `https://getstream.io/cli/docs/chat-unity.md` |
| Video (Unity C#) | `getstream docs video/unity` | `https://getstream.io/cli/docs/video-unity.md` |

### Critical Docs Caveats

- **Chat fence trap (`label="Unity"` vs `label="C#"`):** Chat pages mix two C# SDKs. Use ONLY `csharp label="Unity"` blocks (`channel.SendNewMessageAsync(...)`). **NEVER copy `csharp label="C#"`** - that is the .NET server SDK (`new StreamClient(apiKey, apiSecret)`) which requires `STREAM_API_SECRET` and must never ship in a Unity client.
- **Video thin docs:** All Video Unity pages are Unity-first C#, but several shipped `IStreamCall` methods (`GoLiveAsync`, `StartHLS`, `StartRecordingAsync`, etc.) have no doc page yet. Drop to rung 2 (SDK interface source) when absent.
- **Chat sample link bug:** Docs link `stream-chat-unity/tree/main/...`; the repo uses branch `develop`.

### Source-of-Truth Ladder

Walk in order and stop at the first rung that answers:

1. **Local CLI docs (`getstream docs chat/unity` / `video/unity`)** - `label="Unity"` block (Chat) or page C# (Video). See [`docs-map.md`](docs-map.md) for per-page coverage annotations.
2. **Vendored SDK source** - `Assets/.../StreamChat/Core/**` and `Library/PackageCache/io.getstream.video*/Runtime/Core/**` (exact signatures, public vs internal).
3. **Shipped docs samples** - `Assets/Plugins/StreamChat/Samples/*.cs` and `Packages/StreamVideo/DocsCodeSamples/**`.
4. **Sample projects & changelogs** - `SampleProject/`, `Samples~/VideoChat/`, `Changelog.txt` / `CHANGELOG.md`.

---

## Step 0: Three Gates (Before Any Code)

### Gate 1: Product support
- **Chat / Video / Both:** Supported (two separate installs, clients, and connect calls for Both).
- **Activity Feeds:** Unsupported in Unity; offer server API path via `stream-backend`.
- **Moderation review queue:** Stream Dashboard only; clients expose end-user flag/mute/ban.

### Gate 2: Unity version and build target
Probe the project when present (`ProjectSettings/ProjectVersion.txt`, `Packages/manifest.json`, `ProjectSettings/ProjectSettings.asset`):
- **Unity 2020.3 - Unity 6:** Both SDKs supported. On Unity 6 (`6000.0.x`), never pin Chat below **v5.4.0** (fixes IL2CPP vtable crash).
- **Unity 2019.4 - 2020.2:** Chat only; hard stop for Video (requires 2020.3+).
- **WebGL + Video:** Hard stop (Unity WebRTC does not support WebGL; Chat works on WebGL).
- **Android + Video:** ARM64 only; disable ARMv7 ([`platforms.md`](platforms.md)).
- **UWP:** Video unsupported.

### Gate 3: Unsupported client features (state up front)
- **Chat (v5.7.0):** No guest/anonymous users (`ConnectGuestUser`), channel archiving/pinning, drafts/reminders/bookmarks/location, `BlockUser`/`UnblockUser`, on-demand translation, connect-time `invisible`, standalone client file upload (channel-level `UploadFileAsync`/`UploadImageAsync` work), poll text answers/vote queries.
- **Video (0.11.0):** No local screen-share publishing (receiving remote `ScreenShareTrack` works), no incoming `CallRinging` client event (use push), no public push device registration (register from backend), no public `CallingState` (use `CallStarted`/`CallLeaving`/`CallEnded` + `ActiveCall`).
- Server-only ops (tokens, channel/call types, permissions, webhooks, push providers) always stay on your backend. Never put `STREAM_API_SECRET` in Unity scripts.

---

## Step 1: Route & Lookup

Pick the mode and read ONLY the needed module:

- **How-to / reference:** Go straight to `getstream docs chat/unity` or `video/unity` (use `$d/INDEX.md`; open [`docs-map.md`](docs-map.md) only if you need per-page Unity coverage caveats).
- **Integrate / New scripts:** Read ONLY the matching product setup file - [`setup-chat.md`](setup-chat.md) for Chat or [`setup-video.md`](setup-video.md) for Video (plus `getstream docs`). If there is no Unity project (`ProjectSettings/ProjectVersion.txt` absent) and the user asks to scaffold a whole Unity project, tell them to create it in Unity Hub first; if they ask for specific scripts (`Assets/Scripts/*.cs`, `Packages/manifest.json`), write those cleanly.
- **UI work (UGUI / UI Toolkit):** Read [`ui.md`](ui.md) only when building UGUI / UI Toolkit views or Video `ParticipantView` track binding.
- **Build / device / IL2CPP / permissions:** Read [`platforms.md`](platforms.md).
- **Upgrade:** Chat 4.x -> 5.x (`migration-guide-to-5x.md` in `$d`); Video pre-1.0 (`CHANGELOG.md`).

Always dispose/disconnect clients and leave calls cleanly in `OnDestroy()`, connect once, query once (`QueryChannelsAsync`), and cite the doc page or SDK interface file you verified against.

## Modules in This Skill

| File | Purpose |
|---|---|
| [`RULES.md`](RULES.md) | Non-negotiable rules + silent Unity pitfalls |
| [`setup-chat.md`](setup-chat.md) | Chat `.unitypackage` install, credentials, `ChatManager` + `ITokenProvider` |
| [`setup-video.md`](setup-video.md) | Video UPM install, credentials, `VideoManager` + `JoinCallAsync` |
| [`setup.md`](setup.md) | Shared Unity project probe & router |
| [`ui.md`](ui.md) | UGUI / UI Toolkit patterns, track binding, self-preview, pooling |
| [`platforms.md`](platforms.md) | Android/iOS/WebGL/desktop settings, IL2CPP stripping, Newtonsoft conflict |
| [`docs-map.md`](docs-map.md) | Feature -> doc page map annotated with Unity-code coverage |
