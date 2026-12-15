# RULES - Chat: query once, then let the WebSocket do the work

Part of [`RULES.md`](../RULES.md).

## Chat: query once, then let the WebSocket do the work

The Chat SDK is **stateful** - `IStreamChannel`, `IStreamMessage`, and `IStreamUser` patch themselves as events arrive. Code that re-queries is code fighting the SDK.

- One `QueryChannelsAsync(filters, sort)` per view, then render from `channel.Messages` / `channel.Members` and subscribe to `MessageReceived`, `MessageUpdated`, `MessageDeleted`, `ReactionAdded`, `MemberAdded`, `UserStartedTyping`. Do not poll and do not re-query on every event.
- **Never call a Stream API from `Update`, `FixedUpdate`, `OnGUI`, or a per-frame coroutine.** `OnGUI` in particular runs several times per frame.
- Channels from `GetOrCreateChannel*` and `QueryChannelsAsync` are **watched** automatically, which is what makes events arrive. If you took a channel from `SearchMessagesAsync(WatchResultChannels = false)` or `QueryThreadsAsync(Watch = false)`, it is **not** watched - call `channel.WatchAsync()` or its events never fire. Check `channel.IsWatched` when messages mysteriously do not update.
- `QueryChannelsAsync` limit maxes at 30; `QueryUsersAsync` at 30 with offset capped at 1000. Paginate with `channel.LoadOlderMessagesAsync()` (typically on scroll-to-top) instead of asking for huge pages.
- **Unsubscribe in `OnDestroy`.** Stateful models outlive your views; a `+=` without a matching `-=` keeps a destroyed `MonoBehaviour` alive and reachable, and the handler will then touch destroyed components.
- Back off on errors instead of retrying tightly. There is a per-app query-channels budget on top of global rate limits.

## Mindful API usage (both SDKs)

The SDKs talk to a rate-limited, billed backend.

- **Connect once per session.** One `ConnectUserAsync` per client; never poll, never reconnect on a timer, never connect/disconnect in a loop. Both SDKs reconnect automatically when the network returns.
- **Do not open a call per player in a multiplayer scene.** The video client is client-side and per local player, exactly like the chat client - one per process, on a persistent object, never on a networked/replicated prefab.
- For a high-volume in-game or livestream chat surface, read the livestream best-practices page ([`docs-map.md`](../docs-map.md)) before scaling: use the `livestream` channel type, turn off read events / typing indicators / connect events, and enable slow mode.
- Slow mode has **no dedicated Chat Unity method** - set the channel's `cooldown` in seconds via `channel.UpdatePartialAsync(new Dictionary<string, object> { { "cooldown", 30 } })`, and compute the remaining cooldown yourself from the local user's last message (`channel.Cooldown` is the configured value, not a countdown).

## No wrapper or bridge abstractions

Do not introduce `StreamChatService`, `IChatProvider`, `VideoManagerWrapper`, or an interface layer over the SDK. Use the SDK types directly: `IStreamChatClient` on a persistent manager, `IStreamChannel` / `IStreamMessage` handles, `ChannelFilter` for queries, `IStreamCall` / `IStreamVideoCallParticipant` for calls. A thin `MonoBehaviour` that owns the client and exposes it as a property is right; re-exporting its API is not.

Do not add a message cache, an offline store, or an event bus in front of the Chat SDK either - the stateful models already are the cache, and a second copy goes stale.

## Permissions: match the channel type / call type to the vertical

Stream ships types with sensible default policies. Start from the one that fits instead of hand-rolling permissions.

**Chat** (`ChannelType.Messaging` / `Team` / `Gaming` / `Livestream` / `Commerce`, or a custom type from the Dashboard):

| Vertical | Channel type |
|---|---|
| Party / squad / DM chat | `Messaging` - membership-gated |
| Guild / clan / team spaces | `Team` |
| Global in-game chat, zone chat | `Gaming` |
| Livestream / watch-party chat | `Livestream` - public read/write without membership |
| Commerce / live shopping | `Commerce` |

Note the gap: `Livestream` normally pairs with anonymous or guest viewers, and **the Unity SDK cannot connect a guest or anonymous user** ([`SKILL.md`](../SKILL.md) Gate 3). Read-only spectators in Unity need a real per-user token, so plan for the MAU cost or gate spectators behind an account.

**Video** (`StreamCallType.Default` / `AudioRoom` / `Livestream` / `Development`, or `StreamCallType.Custom("key")`):

- `Development` has permissive defaults and is for prototyping only - never ship it.
- Check capabilities before offering an action: `call.HasPermissions(OwnCapability.SendVideo)`, and request with `RequestPermissionAsync`. Rendering a "go live" button the user cannot use is a bug.

For both: moderate with a moderator role, never by giving a client the `admin` role. **Permission checks apply to client-side calls only** - server-side calls with the secret bypass them all. Customize policies in the Dashboard or via the server API, never from game code.

## Project ownership

Preserve the project's existing shape. Do not switch the render pipeline, the input system, or the UI system (UGUI vs UI Toolkit) - match what the project already uses. Do not restructure `Assets/`, do not change the active scene list, do not reformat unrelated files, and do not "upgrade" the Unity version to satisfy a Stream requirement without saying so and asking. If there is no Unity project at all, tell the user to create it in Unity Hub first.

Do not commit `Library/`, and never edit files under `Library/PackageCache/` - they are regenerated. A change the user needs to keep goes in their own scripts or in `Packages/manifest.json`.

## Docs discipline

The live Unity docs are the source of truth *where they have Unity code*; the SDK source in the project is the source of truth everywhere else. Do not answer SDK specifics from training data. Cite the page or the file path. Never guess a class, method, or property name - `ChannelFilter`, `ChannelSortFieldName`, `StreamSendMessageRequest`, `IStreamLocalUserData`, `OwnCapability` all look guessable and the near-misses are routinely wrong.

---

## Unity pitfalls (the ones that fail silently)

Full procedures live in the runbooks; these are the traps, stated once.

### Newtonsoft.Json collides, and the fix depends on which copy you keep

The Chat SDK **vendors** `com.unity.nuget.newtonsoft-json@3.0.2` under `Assets/Plugins/StreamChat/Libs/Serialization/`. A project that already has Newtonsoft (as a UPM package or a loose DLL) fails to compile with `Multiple precompiled assemblies with the same name Newtonsoft.Json.dll`. Delete **one** copy - either the SDK's vendored folder or the project's existing one. If you delete the SDK's, verify the surviving copy supports IL2CPP; the vendored one is known to.

The Video SDK instead declares `com.unity.nuget.newtonsoft-json` as a real UPM **dependency**, so it resolves normally. Installing both SDKs is fine as long as only one *precompiled* Newtonsoft assembly ends up in the build.

### The Video SDK vendors a forked WebRTC package - do not install Unity's

`Packages/StreamVideo/Runtime/Libs/io.stream.unity.webrtc` is `io.stream.unity.webrtc@3.0.0-pre.8-stream.1`, described as a modified `com.unity.webrtc` with custom patches, embedded as source inside the Stream package. Adding `com.unity.webrtc` to `manifest.json` alongside it produces two `Unity.WebRTC` assemblies and a duplicate-type build failure. If the project already depends on `com.unity.webrtc` for its own reasons, that conflict has to be resolved before the Video SDK can go in - flag it, do not paper over it.

### IL2CPP strips the SDK's serialization types unless `link.xml` survives

Both SDKs deserialize server payloads by reflection, so managed stripping can remove types nothing references statically. Each ships a `link.xml` to prevent it:

- **Chat**: `Assets/Plugins/StreamChat/link.xml` - preserves the `InternalDTO.*` namespaces and `Newtonsoft.Json.Serialization`. It works because it sits in `Assets/`; **deleting or moving it out of `Assets/` breaks IL2CPP builds only**, and the symptom is a runtime deserialization failure in the player with no editor warning.
- **Video**: the package ships its `link.xml` plus `CoreAssemblyLinkXmlInstaller` / `LibsAssemblyLinkXmlInstaller`, editor-only installers that copy it into the project. If a Video IL2CPP player fails to parse responses, check the installers ran (the `link.xml` landed in `Assets/`) before touching anything else.

Raising `Managed Stripping Level` above the project default without confirming the `link.xml` is in place is how this bug ships.

### Assembly definitions: `Assembly-CSharp` just works, your own `.asmdef` does not

`StreamChat.Core` and `StreamVideo.Core` are both `autoReferenced: true`, so plain scripts in `Assets/` see them with no setup. **If the user's scripts live under their own `.asmdef`, that assembly must add an explicit reference** (`StreamChat.Core` / `StreamVideo.Core`) or every Stream type is "not found" - a compile error that reads like a broken install. This is the single most common "the package imported but nothing resolves" report.

### Chat's WebGL support is real, Video's is not

Chat swaps in a JS-backed WebSocket under `UNITY_WEBGL` and works. Video is built on Unity's WebRTC package, which does not support WebGL - the build will not produce a working call. There is no flag to enable it. ([`SKILL.md`](../SKILL.md) Gate 2.)

### Android Video needs IL2CPP + ARM64 + API 23 + Internet "Require"

Four player settings, all of them load-bearing, and the failures do not point at them: Mono or ARMv7 means no native WebRTC, an Internet-access setting of "Auto" can omit the permission, and a Minimum API below 23 fails at install. Details in [`platforms.md`](../platforms.md).

### iOS Video needs usage descriptions, Bitcode off, and a small audio buffer

Camera and Microphone usage descriptions must be set in Player Settings *after* switching the target to iOS (the fields do not exist before that), or the OS kills the app on first capture. `Enable Bitcode` must be `NO` in the generated Xcode project. And - documented only in the Video `CHANGELOG.md` for 0.10.0, not on the iOS page - set **Project Settings > Audio > DSP Buffer Size** to **Best Latency**: if Unity locks a large audio buffer before the call starts, its session config fights the SDK's and echo cancellation degrades.

### Tags are not named consistently - resolve them, never guess

The Video repo has `0.11.0` (no `v`), `0.10.0` **and** `v0.10.0`, `v0.9.0`, and a typo'd `v.0.8.19`. `v0.11.0` does not exist. Chat is consistent (`v5.7.0`) except `v5.2` (no patch). So a URL built from a guessed tag 404s. Resolve the real string first:

```bash
gh api repos/GetStream/stream-video-unity/releases/latest --jq .tag_name
gh api repos/GetStream/stream-chat-unity/releases/latest --jq .tag_name
```

### The Chat repo's default branch is `develop`, and the docs link to `main`

`main` does not exist in `stream-chat-unity`, so the introduction page's sample-project link 404s. Use `develop` or a tag when reading source or pointing the user at a file. The Video repo does use `main`.

### `STREAM_DEBUG_ENABLED` is the diagnostic switch nobody mentions

Toggle it from **Tools > Stream > Toggle STREAM_DEBUG_ENABLED compiler flag** in the editor menu (both SDKs ship the menu item). It unhides the client runner `GameObject` so you can see it in the Hierarchy - which is how you catch a duplicate client - and turns on verbose SDK tracing. Pair it with `StreamLogLevel.Debug` in the client config while diagnosing, and turn both off before shipping.

### Signs of a healthy first run

- **Chat:** `ConnectUserAsync` returns and `localUserData.User.Name` is populated; `QueryChannelsAsync` returns a non-zero count (zero means the token user is a member of no channels - seed one); a message sent from the Dashboard's Chat Explorer arrives on `channel.MessageReceived` without a re-query.
- **Video:** `ConnectUserAsync` returns; `JoinCallAsync` returns a call whose `Participants` includes the local participant; **exactly one** `Stream Client Runner` object exists with `STREAM_DEBUG_ENABLED` on; a second client (a build, or the web demo app on the same call id) shows a tile that is not black - which is the only real proof the tracks were bound.
