---
name: stream-chat
description: "Build, customize, debug, and migrate Stream Chat messaging across all 7 Client SDKs (React, React Native, Swift/iOS, Kotlin/Android, Flutter, Unity, Unreal) and all 7 Server SDKs (Node/TS, Go, Python, Java, Ruby, PHP, .NET). Covers channels, threads, reactions, attachments, typing/read receipts, custom UI/design matching, Sendbird migrations, and legacy stream-chat-* server SDK migrations to the unified OpenAPI SDK."
license: See LICENSE in repository root
metadata:
  author: GetStream
---

# Stream Chat

**Official documentation is the source of truth.** Never guess Stream Chat classes, props, hooks, or method signatures from memory. Verify against `getstream docs` first.

## 1. Quickstart & Docs Lookup

`<id>` is ALWAYS the first positional argument; `search` is case-insensitive and auto-caches `<id>`. Never fetch `getstream.io` over HTTP when the CLI is available. Use `--outline`, `--section`, and `--lang` to read only the slice you need:

```bash
getstream docs <id> --outline
getstream docs <id> <page> --section "<heading>" --lang <lang>
getstream docs search <id> "<symbol or topic>" --limit 6
```

### Client SDKs

| Platform | Package | CLI Doc ID | Deep Guide (read ONLY for your SDK) |
|---|---|---|---|
| **React (Web)** | `stream-chat-react` + `stream-chat` | `chat-sdk/react` (or `/v<major>`) | [`sdks/react.md`](sdks/react.md) |
| **React Native / Expo** | `stream-chat-react-native` or `stream-chat-expo` + `stream-chat` | `chat-sdk/react-native` (or `/v<major>`) | [`sdks/react-native.md`](sdks/react-native.md) |
| **Swift / iOS** | `StreamChat` + `StreamChatSwiftUI` (or `StreamChatUI`) | `chat-sdk/ios` | [`sdks/swift.md`](sdks/swift.md) |
| **Kotlin / Android** | `io.getstream:stream-chat-android-compose` (or `-ui-components`) | `chat-sdk/android` | [`sdks/android.md`](sdks/android.md) |
| **Flutter** | `stream_chat_flutter` | `chat-sdk/flutter` | [`sdks/flutter.md`](sdks/flutter.md) |
| **Unity (C#)** | `com.getstream.chat` (UPM) | `chat/unity` | [`sdks/unity.md`](sdks/unity.md) |
| **Unreal (C++)** | `StreamChat` plugin (beta) | `chat/unreal` | [`sdks/unreal.md`](sdks/unreal.md) |

### Server SDKs (Unified OpenAPI SDKs)

| Language | Package | CLI Doc ID |
|---|---|---|
| **Node / TS** | `@stream-io/node-sdk` (or `stream-chat` for Chat-only) | `chat/javascript` |
| **Go** | `github.com/GetStream/getstream-go/v8` (verify current `/vN` in `$d`) | `chat/go-golang` |
| **Python** | `getstream` | `chat/python` |
| **Java** | `io.getstream:stream-sdk-java` | `chat/java` |
| **Ruby** | `getstream-ruby` | `chat/ruby` |
| **PHP** | `getstream/getstream-php` | `chat/php` |
| **.NET / C#** | `getstream-net` | `chat/dotnet-csharp` |

For shared server patterns (auth, JWT minting, multi-product backends), read `stream` -> `backend-sdks.md`. Report doc gaps with `getstream docs --feedback "<what was wrong or missing>"`.

## 2. Non-Negotiable Rules

1. **One client at app root:** Instantiate and connect the Chat client once at the app shell / DI root. Never create a client per screen, and never call `disconnectUser()` inside a screen's unmount/dispose handler.
2. **Pin the installed major (React & RN):** Check `package.json` / `node_modules` first and read `chat-sdk/<platform>/v<major>`. Do not mix majors; in React v15+, `MessageComposer` replaces deprecated `MessageInput` (read `$d/getting-started/quick-start.md` and `$d/reference/entry-points-and-css-files.md` once).
3. **Server-side JWTs only:** Never embed `STREAM_API_SECRET` in clients or ship dev tokens. Mint user tokens on your backend (or `getstream token <user_id> --ttl 2h` for local demos).
4. **Prebuilt UI & capabilities:** Keep reactions, threads, replies, attachments, typing indicators, and read receipts enabled by default. Use slug strings for reaction types, check `own_capabilities` (not hardcoded role names) when gating UI actions, and never build a client-side moderation review queue (Stream Dashboard provides it).
5. **Platform traps (see `sdks/<platform>.md` for details):**
   - **React:** Use `useCreateChatClient({ apiKey, tokenOrProvider, userData })` and the pinned major's CSS entry point.
   - **React Native / Expo:** Match `stream-chat-expo` vs `stream-chat-react-native`; wrap root in `GestureHandlerRootView` -> `OverlayProvider` -> `Chat`; pass `resetDB` on logout when offline storage is enabled.
   - **Swift / iOS:** Initialize `StreamChat` once at app root; wait for `logout` completion on account switch.
   - **Android:** Add `maven("https://stream-io-repo.com")`; build `ChatClient.Builder(...).build()` once in `Application.onCreate()`; v7 uses `ChannelScreen` (not v6 `MessagesScreen`).
   - **Flutter:** Create `StreamChatClient` once outside `build()`; wrap `MaterialApp` `builder` with `StreamChat`.
   - **Unity:** Filter with `getstream docs chat/unity <page> --lang unity` (reads ONLY `label="Unity"` code fences and skips `label="C#"` server snippets); `CreateDefaultClient()` once on a persistent `DontDestroyOnLoad` singleton; `await DisconnectUserAsync()` before `Dispose()`.
   - **Unreal:** Beta C++ plugin (`chat/unreal`, UE 5.7/5.8 only). Never translate JS/Unity/REST into C++ symbols; set `Client->ApiKey` BEFORE `Super::BeginPlay()`; always use `TWeakObjectPtr` in async callbacks.

## 3. CLI & Debugging

```bash
getstream status                                                  # verify linked app before app-wide writes
getstream token <user_id> --ttl 2h                                # dev user JWT
getstream api QueryChannels --request '{"filter_conditions":{}}'  # inspect channels & messages
getstream api GetChannelType --name messaging                     # inspect channel type permissions/settings
getstream api ListPermissions                                     # server permission names for grants
getstream import chat migration.jsonl --watch                     # bulk data import (e.g. Sendbird)
```

## 4. Specialized Workflows

Load ONLY when the user asks for that workflow:

- **Legacy `stream-chat-*` -> unified OpenAPI server SDK migration:**
  Read [`migrations/legacy-backend.md`](migrations/legacy-backend.md) and verify exact typed request/response structs in `getstream docs chat/<lang>`.
- **Sendbird -> Stream Chat migration:**
  - Data export/import (`getstream import`): [`migrations/sendbird/data-migration.md`](migrations/sendbird/data-migration.md)
  - Shared JS/TS map: [`migrations/sendbird/js-mapping.md`](migrations/sendbird/js-mapping.md)
  - Platform guides: [React](migrations/sendbird/react.md), [React Native](migrations/sendbird/react-native.md), [Swift](migrations/sendbird/swift.md), [Android](migrations/sendbird/android.md), [Flutter](migrations/sendbird/flutter.md)
- **Design matching & custom UI (screenshots / Figma / layout specs):**
  Read [`design-matching/methodology.md`](design-matching/methodology.md) + your platform: [React](design-matching/react.md), [React Native](design-matching/react-native.md), [Swift](design-matching/swift.md), [Android](design-matching/android.md), [Flutter](design-matching/flutter.md).
- **React Native simulator verification:** Read `stream` -> `simulator-verification.md`.
