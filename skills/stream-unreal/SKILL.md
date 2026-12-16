---
name: stream-unreal
description: "Build, integrate, and answer how-to questions for Stream Chat in Unreal Engine games and apps. Use for Unreal Engine / UE5 / C++ / Blueprint / UMG project work - plugin install per engine version, StreamChatClientComponent wiring on the HUD, ConnectUser and tokens, channels and messages, the shipped WBP_* chat widgets, theming, cooking, and iOS / Android / desktop packaging. Triggers on unreal, unreal engine, ue5, ue 5.7, ue 5.8, .uproject, .uplugin, Build.cs, umg, blueprint, widget blueprint, StreamChat plugin, UStreamChatClientComponent, UChatChannel, FChannelProperties, WBP_TeamChat, in-game chat, game chat. Chat only - there is no Stream Video or Feeds SDK for Unreal."
license: See LICENSE in repository root
compatibility: Requires an Unreal Engine 5.7 or 5.8 project (C++ or Blueprint) for build/verify work. Docs lookups use `getstream docs chat/unreal` (CLI first). The `getstream` CLI is the default path for credentials (API key + user token); optional if the user pastes them.
metadata:
  author: GetStream
allowed-tools: >-
  Read, Write, Edit, Glob, Grep,
  WebFetch(domain:getstream.io),
  WebFetch(domain:github.com),
  WebFetch(domain:raw.githubusercontent.com),
  WebFetch(domain:getstream.github.io),
  Bash(ls *),
  Bash(grep *),
  Bash(find * *),
  Bash(find . *),
  Bash(cat *.uproject), Bash(cat *.uplugin),
  Bash(jq *),
  Bash(gh release *),
  Bash(unzip *),
  Bash(getstream *)
---

# Stream Unreal - docs orchestrator for Unreal Engine

**Chat only.** There is no Stream Video or Stream Feeds SDK for Unreal. If asked for calling or feeds in Unreal, state that immediately and offer alternatives (companion app SDK or server REST API via `stream-backend`).

**SDK status:** Beta (`IsBetaVersion: true` in `.uplugin`); C++ and Blueprint coverage differ per operation.

**Rules (read once per session):** [`RULES.md`](RULES.md) - non-negotiable rules + Unreal pitfalls (`ApiKey`/`BeginPlay` ordering, UMG widget setup, cooking, mobile config). Read before writing code.

---

## Docs Convention (CLI First - Zero Web Fetches)

Always read local Unreal Chat docs through `getstream docs` first:

```bash
d=$(getstream docs chat/unreal)                        # Chat Unreal docs (start with $d/INDEX.md)
getstream docs search chat/unreal "ConnectUser"        # fast targeted lookup
cat "$d/INDEX.md"
```

Web fallback (only when `getstream` CLI is unavailable): `https://getstream.io/cli/docs/chat-unreal.md`.

### Critical Coverage Caveat

The `/chat/docs/unreal/` tree shares cross-SDK prose: only ~26 of its 61 pages carry an `Unreal` C++ code tab, while others show JS/Node/Kotlin (or document features Unreal lacks).

1. **Never translate a JavaScript snippet into C++.** Use a JS-only page only for concepts, never for C++ signatures.
2. Check [`docs-map.md`](docs-map.md) for per-page Unreal tab coverage, and drop to rung 2 (plugin headers) whenever a page lacks an Unreal tab.
3. Never embed `STREAM_API_SECRET` in Unreal C++ or Blueprints; mint user tokens on your backend (or `getstream token` for local dev).

### Source-of-Truth Ladder

1. **Local CLI docs (`getstream docs chat/unreal`)** - `Unreal` code tab (annotated in [`docs-map.md`](docs-map.md)).
2. **Plugin headers** - `Plugins/StreamChat/Source/StreamChat*/Public/**.h` (or `raw.githubusercontent.com/GetStream/stream-chat-unreal/<tag>/...`). Final authority for exact `UFUNCTION`, `TFunction`, and `TOptional` signatures.
3. **Doxygen C++ reference** - `https://getstream.github.io/stream-chat-unreal/`.
4. **Sample project** - `Source/StreamChatSample/` (`StreamChatSampleHud.cpp` shows connect + query + UI in ~40 lines).

---

## Step 0: Three Gates (Before Any Code)

### Gate 1: Engine version
Detect `EngineAssociation` from `*.uproject` when present:
- **UE 5.7 or 5.8:** Supported (one release zip per engine version: `StreamChat-5.7.zip` or `StreamChat-5.8.zip` - see [`setup.md`](setup.md)).
- **UE 5.2 - 5.6:** Hard stop - no release asset supports these; upgrade to 5.7/5.8.
- **UE 4.27 / 5.0 / 5.1:** Legacy v1.3.0 only (pre-v2 API; none of v2 guidance applies).

### Gate 2: Feature support (v2.0.0)
- **Not implemented:** attachments/file uploads, threaded replies/thread list, quoted messages, mentions, pinned messages, offline persistence/optimistic send, channel archiving/pinning, polls, drafts, reminders, location sharing. State up front if requested.
- **Implemented:** messaging (send/edit/fetch/search/delete, C++ pagination), channels (query/watch/create/update/truncate/hide/freeze/members), reactions, read state/unreads, typing, moderation (ban/shadow-ban/mute/**BlockUser/UnblockUser/GetBlockedUsers**/flag), slow mode, push device registration, presence/watchers/capabilities, realtime events, shipped `WBP_*` widgets. (Note: `BlockUser`/`UnblockUser` DO ship in v2.0.0 despite older intro prose.)

### Gate 3: C++ vs Blueprint
- **C++** (`Source/` + `*.Build.cs`): full callback API (`TFunction`, `TOptional`, pagination).
- **Blueprint:** common operations as latent nodes with `...BP` variants (`SendMessageBP`, `BanUserBP`, `MuteUserBP`); zero `FTimespan` means unlimited, not expired. Pagination is C++ only.

---

## Step 1: Route & Lookup

- **How-to / reference:** Read `$(getstream docs chat/unreal)` + [`docs-map.md`](docs-map.md) (no setup needed).
- **Integrate / New C++ module:** Read [`setup.md`](setup.md) (`Build.cs` `StreamChat` module dep, client subsystem/component wiring) + `getstream docs chat/unreal`. If no `.uproject` exists and the user wants a full project, advise creating it in Unreal Editor first; if they ask for specific `Source/*.Build.cs` / `.h` / `.cpp` files, generate clean compiling Unreal C++ directly.
- **Chat UI (UMG):** Read [`widgets.md`](widgets.md) (prefer shipped `WBP_*` widgets over hand-built UMG; call `Setup()` before `AddToViewport()`).
- **Package / mobile:** Read [`platforms.md`](platforms.md).

Cite the local doc page or plugin header you verified against. Connect once, run one `QueryChannels` with a filter + `Watch`, and never poll per tick.

## Modules in This Skill

| File | Purpose |
|---|---|
| [`RULES.md`](RULES.md) | Non-negotiable rules + Unreal pitfalls |
| [`setup.md`](setup.md) | Plugin install, `Build.cs` deps, CLI credentials, minimal wiring |
| [`widgets.md`](widgets.md) | Shipped `WBP_*` UMG widgets, `LoadClass`, `Setup` ordering, cooking |
| [`platforms.md`](platforms.md) | iOS / Android / desktop packaging, signing, deploy/log commands |
| [`docs-map.md`](docs-map.md) | Per-page Unreal-code coverage map + header fallback |
