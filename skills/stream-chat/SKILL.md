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

Read your platform guide (table below) and the start pages it names, write the code from them, then verify what they do not show in ONE search. `<id>` is ALWAYS the first positional argument:

```bash
cat "$(getstream docs <id> <page>)"                              # a start page, whole
getstream docs <id> <page> --section "<heading>" --lang <lang>   # sections (repeat --section), one language
getstream docs search <id> "<A> <B> <C>" --limit 6               # several symbols, one call
getstream docs <id> --outline                                    # start pages, then the page list
```

Read whole only the start pages named for your SDK. Never browse the docs cache directory, read whole multi-language files, or fetch `getstream.io` over HTTP when the CLI is available.

### Client SDKs

| Platform | Package | CLI Doc ID | Deep Guide (read ONLY for your SDK) |
|---|---|---|---|
| **React (Web)** | `stream-chat-react` + `stream-chat` | `chat-sdk/react` (or `/v<major>`) | [`sdks/react.md`](sdks/react.md) |
| **React Native / Expo** | `stream-chat-react-native` or `stream-chat-expo` + `stream-chat` | `chat-sdk/react-native` (or `/v<major>`) | [`sdks/react-native.md`](sdks/react-native.md) |
| **Swift / iOS** | `GetStream/stream-chat-swiftui` (SwiftUI) or `GetStream/stream-chat-swift` (UIKit), via SPM | `chat-sdk/ios` | [`sdks/swift.md`](sdks/swift.md) |
| **Kotlin / Android** | `io.getstream:stream-chat-android-compose` (or `-ui-components`) | `chat-sdk/android` | [`sdks/android.md`](sdks/android.md) |
| **Flutter** | `stream_chat_flutter` | `chat-sdk/flutter` | [`sdks/flutter.md`](sdks/flutter.md) |
| **Unity (C#)** | Stream Chat SDK (`.unitypackage` import, no UPM id) | `chat/unity` | [`sdks/unity.md`](sdks/unity.md) |
| **Unreal (C++)** | Stream Chat plugin (beta) | `chat/unreal` | [`sdks/unreal.md`](sdks/unreal.md) |

### Server SDKs (Unified OpenAPI SDKs)

Read `stream` -> `backend-sdks.md` first: it says which start page holds the package, the client, tokens, responses and errors. Doc IDs: `chat/node` (Node / TS: `@stream-io/node-sdk`, or `stream-chat` for Chat-only; never `chat/javascript`, the plain JS client), `chat/go-golang`, `chat/python`, `chat/java`, `chat/ruby`, `chat/php`, `chat/dotnet-csharp`. Report doc gaps with `getstream docs --feedback "<what was wrong or missing>"`.

## 2. Non-Negotiable Rules

1. **One client at app root:** Instantiate and connect the Chat client once at the app shell / DI root. Never create a client per screen, and never disconnect the user inside a screen's unmount/dispose handler.
2. **Pin the installed major (React & RN):** Check `package.json` / `node_modules` first and read `chat-sdk/<platform>/v<major>`. Do not mix majors.
3. **Server-side JWTs only:** Never embed `STREAM_API_SECRET` in clients or ship dev tokens. Mint user tokens on your backend (or `getstream token <user_id> --ttl 2h` for local demos).
4. **Prebuilt UI & capabilities:** Keep reactions, threads, replies, attachments, typing indicators, and read receipts enabled by default. Use slug strings for reaction types, check the channel's own capabilities (not hardcoded role names) when gating UI actions, and never build a client-side moderation review queue (Stream Dashboard provides it).
5. **Read your platform guide before writing client code:** `sdks/<platform>.md` (table above) holds that SDK's start pages and its lifecycle, auth and UI traps. They are not repeated here.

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
  Read [`migrations/legacy-backend.md`](migrations/legacy-backend.md) and verify exact typed request/response structs in the `chat/<lang>` docs.
- **Sendbird -> Stream Chat migration:**
  - Data export/import (`getstream import`): [`migrations/sendbird/data-migration.md`](migrations/sendbird/data-migration.md)
  - Shared JS/TS map: [`migrations/sendbird/js-mapping.md`](migrations/sendbird/js-mapping.md)
  - Platform guides: [React](migrations/sendbird/react.md), [React Native](migrations/sendbird/react-native.md), [Swift](migrations/sendbird/swift.md), [Android](migrations/sendbird/android.md), [Flutter](migrations/sendbird/flutter.md)
- **Design matching & custom UI (screenshots / Figma / layout specs):**
  Read [`design-matching/methodology.md`](design-matching/methodology.md) + your platform: [React](design-matching/react.md), [React Native](design-matching/react-native.md), [Swift](design-matching/swift.md), [Android](design-matching/android.md), [Flutter](design-matching/flutter.md).
- **React Native simulator verification:** Read `stream` -> `simulator-verification.md`.
