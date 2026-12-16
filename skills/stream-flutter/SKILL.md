---
name: stream-flutter
description: "Build, integrate, review, migrate to, and answer how-to questions for Stream Chat, Video, and Feeds in Flutter / Dart apps. Supports stream_chat_flutter (pre-built Chat UI), stream_chat_flutter_core (custom Chat UI), stream_video_flutter (calls, ringing, audio rooms, livestreaming), and stream_feeds (Activity Feeds v3, no pre-built UI). Routes each request to the exact official Flutter docs page via getstream docs and applies it - with a curated setup flow, a push / ringing runbook, design-matching and custom-UI runbooks, a Sendbird -> Stream Chat migration runbook, a read-only integration review before going live (including livestream launches), and Flutter-specific pitfalls. For AI assistants and voice agents on Stream Agents, use stream-agents skill directly (which pairs with this skill's stream-agents.md)."
license: See LICENSE in repository root
compatibility: Requires a Flutter project for build/integrate work (or scaffolds one when asked to create a new app). Credentials and seeding use the getstream CLI. Docs lookups need only network access.
metadata:
  author: GetStream
allowed-tools: >-
  Read, Write, Edit, Glob, Grep,
  WebFetch(domain:getstream.io),
  WebFetch(domain:github.com),
  WebFetch(domain:raw.githubusercontent.com),
  WebFetch(domain:pub.dev),
  Bash(ls *),
  Bash(grep *),
  Bash(find . *),
  Bash(find ~/.pub-cache *),
  Bash(cat pubspec.yaml), Bash(cat pubspec.lock),
  Bash(jq *),
  Bash(flutter pub *),
  Bash(flutter create *),
  Bash(flutter run *),
  Bash(flutter analyze *), Bash(flutter analyze),
  Bash(flutter build *),
  Bash(flutter devices),
  Bash(flutter emulators *), Bash(flutter emulators),
  Bash(getstream *),
  Bash(sips *), Bash(awk *), Bash(adb *), Bash(xcrun simctl *),
  Bash(flutter drive *), Bash(flutter test *), Bash(flutterfire *),
  Bash(bash -c *), Bash(sed *), Bash(tr *)
---

# Stream Flutter - docs orchestrator for Flutter

Official Flutter docs are the source of truth. Classify the request, pull the exact docs via `getstream docs`, and apply them while obeying [`RULES.md`](RULES.md) (read once per session before writing code).

## 1. Docs Convention (CLI First, Web Fallback)

Prefer local single-SDK docs via `getstream docs` (pass `<id>` positionally; no `--product`/`--sdk` flags) and jump straight to symbols with `getstream docs search`:

```bash
getstream docs search chat-sdk/flutter "<symbol or topic>" --limit 6
d=$(getstream docs chat-sdk/flutter)        # Chat UI (stream_chat_flutter / _core)
d=$(getstream docs video/flutter)           # Video (stream_video_flutter)
d=$(getstream docs activity-feeds/flutter)  # Feeds v3 (stream_feeds)
d=$(getstream docs agents/flutter)          # Stream Agents ($d/flutter.md + $d/INDEX.md)
```

| Product | CLI doc id | Instant symbol search |
|---|---|---|
| Stream Agents (Flutter/Dart) | `getstream docs agents/flutter` | `getstream docs search agents/flutter "<symbol>" --limit 6` |
| Chat UI (`stream_chat_flutter` / `_core`) | `getstream docs chat-sdk/flutter` | `getstream docs search chat-sdk/flutter "<symbol>" --limit 6` |
| Chat low-level client (`stream_chat`) | `getstream docs chat/flutter-dart` | `getstream docs search chat/flutter-dart "<symbol>" --limit 6` |
| Video (`stream_video_flutter`) | `getstream docs video/flutter` | `getstream docs search video/flutter "<symbol>" --limit 6` |
| Feeds v3 (`stream_feeds`) | `getstream docs activity-feeds/flutter` | `getstream docs search activity-feeds/flutter "<symbol>" --limit 6` |

See [`docs-map.md`](docs-map.md) for exact Flutter page paths (web fallback only if CLI is absent: `https://getstream.io/docs/llms.txt`).

## 2. Classify Request (Always First)

From the user's words alone, resolve **Product** (Chat, Video, Feeds, Agents), **Layer** (`stream_chat_flutter` default vs `stream_chat_flutter_core`, `stream_video_flutter`, `stream_feeds` - never deprecated `stream_feed`), and **Mode**:

- **How-to / reference** -> straight to **Docs lookup** (no setup or credentials).
- **Integrate / New app** -> run [`setup.md`](setup.md), then **Docs lookup** scoped to requested screens.
- **Setup only** -> [`setup.md`](setup.md) and stop.
- **Review / audit** (read-only) -> skip setup; follow stream skill's `integration-review.md` + [`integration-review.md`](integration-review.md) (+ `livestream-review.md` for livestreams/audio rooms). Report first; edit only if asked.
- **Push / ringing** (CallKit / FCM / incoming calls) -> [`push.md`](push.md).
- **Advanced Video patterns** (TikTok livestream feed, 1:1 while livestreaming, dual calls, Chat + Video) -> [`video-patterns.md`](video-patterns.md).
- **Migrate from Sendbird** -> [`sendbird-migration.md`](sendbird-migration.md) (code + design fidelity first; offer the stream skill's sendbird-data-migration.md after verification).
- **AI assistant / voice agent** -> [`stream-agents.md`](stream-agents.md) + `getstream docs agents/flutter` (`stream_agents_ui`, `stream_agents_voice`; never `stream_chat_flutter_ai` or old `stream_agents`, never embed LLM keys).
- **Target appearance** (screenshot, Figma, "like WhatsApp/Slack") -> pick Chat UI strategy below, then [`design-matching.md`](design-matching.md) (components) or [`custom-ui.md`](custom-ui.md) (bespoke).

Bare `/stream-flutter`: list the modes briefly and wait. If ambiguous between build and how-to, ask once: *"Do you want me to wire this into the project, or just show the Flutter SDK pattern?"*

### Chat UI Strategy (Decide Before Coding)

**Default to pre-built components (`stream_chat_flutter`)** with `StreamTheme` + `StreamChatThemeData` + `StreamComponentBuilders` - including strong messenger reskins and flat workplace/Slack layouts (override `messageItem` and preserve its sub-features; see [`design-matching.md`](design-matching.md)). Choose **custom UI (`stream_chat_flutter_core`)** only for non-messenger bespoke surfaces (livestream overlay/ticker, live shopping, anonymous viewer feeds -> [`custom-ui.md`](custom-ui.md)). Pick the channel type (`messaging` vs `livestream`) alongside the UI strategy ([`RULES.md`](RULES.md)).

## 3. Docs Lookup & Execution

1. Run `getstream docs search <id> "<symbol>" --limit 6` or `d=$(getstream docs <id>)` (`$d/flutter.md` + `$d/INDEX.md` for Agents). Web fallback: [`docs-map.md`](docs-map.md) (<= 3 pages/request).
2. Cite pages used (`Source: [Title](https://getstream.io/...)`). Never invent SDK APIs from memory.
3. If docs lack an exact builder slot or theme property, inspect the pinned SDK source in `pubspec.lock` (see [`docs-map.md`](docs-map.md) "When the docs fall short") and note where it came from.
4. Follow [`RULES.md`](RULES.md): no clients/controllers in `build()`, authenticate once, no query spam.

## Modules

- [`RULES.md`](RULES.md) - non-negotiable Flutter rules & pitfalls
- [`setup.md`](setup.md) - project signals, v10 check, CLI credentials, `flutter pub add`, platform setup
- [`docs-map.md`](docs-map.md) - intent -> docs routing & SDK source lookup
- [`push.md`](push.md) | [`video-patterns.md`](video-patterns.md) | [`stream-agents.md`](stream-agents.md) | [`integration-review.md`](integration-review.md) | [`design-matching.md`](design-matching.md) | [`custom-ui.md`](custom-ui.md) | [`sendbird-migration.md`](sendbird-migration.md)
