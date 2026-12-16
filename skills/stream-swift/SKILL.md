---
name: stream-swift
description: "Build, integrate, review, migrate to, and answer how-to questions for Stream Chat, Video, and Feeds in Swift / SwiftUI / UIKit / iOS apps. Routes each request to the exact official iOS docs page via getstream docs and applies it - with a curated setup flow, a Sendbird -> Stream Chat migration runbook, a read-only integration review (two-person calls that ring so far), and iOS-specific pitfalls. For AI assistants and voice agents on Stream Agents, use stream-agents skill directly (which pairs with this skill's stream-agents.md)."
license: See LICENSE in repository root
compatibility: Requires an Xcode or Swift/iOS project for build/integrate work. Docs lookups need only network access.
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
  Bash(cat Package.swift), Bash(cat Package.resolved), Bash(cat Podfile),
  Bash(jq *),
  Bash(getstream *)
---

# Stream Swift - docs orchestrator for iOS

Official iOS docs are the source of truth (Chat, Video, Feeds, Agents; SwiftUI & UIKit). Classify the request, pull the exact docs via `getstream docs`, and apply them while obeying [`RULES.md`](RULES.md) (read once per session before writing code).

## 1. Docs Convention (CLI First, Web Fallback)

Prefer local single-SDK docs via `getstream docs` and jump directly to symbols with `getstream docs search`:

```bash
getstream docs search chat-sdk/ios "<symbol or topic>" --limit 6
d=$(getstream docs chat-sdk/ios)          # Chat iOS UI + State Layer
d=$(getstream docs video/ios)             # Video SwiftUI / UIKit
d=$(getstream docs activity-feeds/ios)    # Feeds v3 iOS
d=$(getstream docs agents/swift)          # Stream Agents ($d/swift.md + $d/INDEX.md)
```

| Product | CLI doc id | Instant symbol search |
|---|---|---|
| Stream Agents (Swift) | `getstream docs agents/swift` | `getstream docs search agents/swift "<symbol>" --limit 6` |
| Chat iOS UI + State Layer | `getstream docs chat-sdk/ios` | `getstream docs search chat-sdk/ios "<symbol>" --limit 6` |
| Chat low-level Swift client | `getstream docs chat/ios-swift` | `getstream docs search chat/ios-swift "<symbol>" --limit 6` |
| Video SwiftUI / UIKit | `getstream docs video/ios` | `getstream docs search video/ios "<symbol>" --limit 6` |
| Feeds v3 iOS | `getstream docs activity-feeds/ios` | `getstream docs search activity-feeds/ios "<symbol>" --limit 6` |

See [`docs-map.md`](docs-map.md) for exact iOS page paths (web fallback only if CLI is absent: `https://getstream.io/docs/llms.txt`).

## 2. Classify Request (Always First)

From the user's words alone, resolve **Product** (Chat, Video, Feeds, Agents), **Framework** (SwiftUI default, UIKit, or mixed), and **Mode**:

- **How-to / reference** -> straight to **Docs lookup** (no setup or credentials).
- **Integrate / New app** -> run [`setup.md`](setup.md), then **Docs lookup** scoped to requested screens. If there is no iOS project yet: for an AI agent run `getstream init --template swift-ios-text` (or `--template swift-ios-voice`); for any other app ask the user to create an Xcode project first (never hand-write `project.pbxproj`).
- **Migrate from Sendbird** -> [`sendbird-migration.md`](sendbird-migration.md) (code + design fidelity first; offer the stream skill's sendbird-data-migration.md after verification).
- **AI assistant / voice agent** -> [`stream-agents.md`](stream-agents.md) + `getstream docs agents/swift` (`https://github.com/GetStream/stream-agents-swift.git`, `AgentSessionView` / `VoiceView`; never `StreamChatAI` or `stream-chat-swift-ai`).
- **Push / VoIP / CallKit** -> [`push.md`](push.md).
- **Review / audit** (read-only) -> skip setup; follow stream skill's `integration-review.md` + [`integration-review.md`](integration-review.md) (+ `two-person-review.md` for 1:1 ringing calls). Report first; edit only if asked.
- **Target appearance** (screenshot, Figma, "like WhatsApp/Slack") -> pick Chat UI strategy below, then [`design-matching.md`](design-matching.md) (components) or [`custom-ui.md`](custom-ui.md) (bespoke).

If genuinely ambiguous between wiring into the project vs explaining, ask once: *"Want me to wire this into the project, or just map the docs page and pattern?"*

### Chat UI Strategy (Decide Before Coding)

**Default to pre-built components (`StreamChatSwiftUI` / `StreamChatUI`)** via `Appearance`, `ViewFactory`, and `Styles` (including `LiquidGlassStyles()` on iOS 26+ and flat workplace/Slack rows via `makeMessageItemView` - see [`design-matching.md`](design-matching.md)). Choose **custom UI (`StreamChat` low-level + State Layer)** only for non-messenger bespoke surfaces (livestream overlay/ticker, live shopping, ephemeral flat feeds -> [`custom-ui.md`](custom-ui.md)). Pick the channel type (`messaging` vs `livestream`) alongside the UI strategy ([`RULES.md`](RULES.md)).

## 3. Docs Lookup & Execution

1. Run `getstream docs search <id> "<symbol>" --limit 6` or `d=$(getstream docs <id>)` (`$d/swift.md` + `$d/INDEX.md` for Agents). Web fallback: [`docs-map.md`](docs-map.md) (<= 3 pages/request).
2. Cite pages used (`Source: [Title](https://getstream.io/...)`). Never invent SDK APIs from memory.
3. For undocumented `ViewFactory` slots or `Options/*.swift`, inspect the pinned SDK source (`ViewFactory.swift`, `DefaultViewFactory.swift`; see [`docs-map.md`](docs-map.md) "When the docs fall short") and reproduce composite sub-features.
4. Follow [`RULES.md`](RULES.md): initialize client once at app launch, no `queryChannels` spam, no rendering loops.

## Modules

[`RULES.md`](RULES.md) | [`setup.md`](setup.md) | [`docs-map.md`](docs-map.md) | [`push.md`](push.md) | [`stream-agents.md`](stream-agents.md) | [`design-matching.md`](design-matching.md) | [`custom-ui.md`](custom-ui.md) | [`integration-review.md`](integration-review.md) | [`sendbird-migration.md`](sendbird-migration.md)
