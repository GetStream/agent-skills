---
name: stream-android
description: "Build, integrate, and review Stream Chat, Video, and Feeds in Android apps. Use for Jetpack Compose, Android Studio, and Gradle project work - including Stream package setup, auth and token wiring, screen blueprints, read-only integration reviews before going live, and follow-up Stream UI work such as adding screens, navigating between channel list and channel/message screens, channel tap handling, deep links, push routing, theming, custom channel/message UI, video calling flows (joining/starting calls, ringing, custom call controls and participant tiles), and Feeds surfaces (timeline, activity composer, threaded comments, follow graph / profile, notification feed, stories). For AI assistants and voice agents on Stream Agents, use stream-agents skill directly (which pairs with this skill's stream-agents.md)."
license: See LICENSE in repository root
compatibility: Requires an Android Studio / Gradle project (Kotlin). The `getstream` CLI (binary name `getstream`) is the default path for the credentials flow (API key fetch, token mint, and any product-specific setup - see `credentials.md`); only optional when the user pastes the API key and token themselves.
metadata:
  author: GetStream
allowed-tools:
  - Read
  - Write
  - Edit
  - Glob
  - Grep
  - WebFetch(domain:getstream.io)
  - WebFetch(domain:github.com)
  - WebFetch(domain:raw.githubusercontent.com)
  - Bash(curl -s *)
  - Bash(ls *)
  - Bash(grep *)
  - Bash(find . *)
  - Bash(cat **/settings.gradle)
  - Bash(cat **/settings.gradle.kts)
  - Bash(cat **/build.gradle)
  - Bash(cat **/build.gradle.kts)
  - Bash(cat gradle/libs.versions.toml)
  - Bash(command -v getstream)
  - Bash(getstream *)
---

# Stream Android - skill router + execution flow

**Rules:** Read **[`RULES.md`](RULES.md)** once per session before writing code.

## 1. Docs (CLI First - Exact IDs Only)

Always read live Android docs via `getstream docs` (pass ONLY these exact IDs - never append sub-paths like `/compose/overview`) and jump directly to symbols with `getstream docs search`:

```bash
getstream docs search chat-sdk/android "<symbol or topic>" --limit 6
d=$(getstream docs chat-sdk/android)            # Chat Android UI (Compose & XML, v7)
c=$(getstream docs chat/android)                # Chat low-level client/API reference
v=$(getstream docs video/android)               # Video Android (Compose & core)
f=$(getstream docs activity-feeds/android)      # Activity Feeds v3 Android
a=$(getstream docs agents/kotlin)               # Stream Agents Kotlin-only slice
```

Versioned IDs and fallback manifests: [`references/DOCS.md`](references/DOCS.md). Maven setup (`stream-io-repo.com`): [`references/MAVEN-REPOSITORY.md`](references/MAVEN-REPOSITORY.md).

## 2. Step 0: Intent Classifier (Always First)

Resolve the track from the user's words alone before probing files:

| Signal | Track | Modules |
|---|---|---|
| Explicit SDK/product token, "docs", "how do I {X}?", "what does {Composable/View} do?" | **C - Reference** | [`sdk.md`](sdk.md) + product reference below |
| "Build a new Android / Compose app" + Stream product | **A - New app** | [`credentials.md`](credentials.md) -> Project signals -> [`builder.md`](builder.md) + [`sdk.md`](sdk.md) |
| "Add/integrate Stream into this app" / follow-up UI work | **B - Existing app** | [`credentials.md`](credentials.md) -> Project signals -> [`builder.md`](builder.md) + [`sdk.md`](sdk.md) |
| "Install Stream packages / wire auth only" | **D - Bootstrap** | [`credentials.md`](credentials.md) -> Project signals -> [`builder.md`](builder.md) + [`sdk.md`](sdk.md) (stop after wiring) |
| AI assistant / copilot / voice agent / Stream Agents / `getstream agents` | **A/B/C** + Agents | [`stream-agents.md`](stream-agents.md) + `getstream docs agents/kotlin` (never `stream-chat-android-ai-compose`) |
| "Review / audit my integration" / "ready for production?" | **R - Review (read-only)** | Skip credentials; stream skill's `integration-review.md` + [`integration-review.md`](integration-review.md) |

- **Orthogonal flags:** Target appearance (screenshot/Figma/"like WhatsApp/Slack") -> [`design-matching.md`](design-matching.md). Sendbird migration -> [`sendbird-migration.md`](sendbird-migration.md) (offers shared `sendbird-data-migration.md` after verification).
- **Bare `/stream-android`:** list tracks briefly and wait. If ambiguous between build vs reference, ask once: *"Do you want me to wire this into the project, or just map the Android SDK pattern and files?"*

## 3. Step 0.5 & Project Signals (Tracks A, B, D Only)

1. **Credentials first ([`credentials.md`](credentials.md)):** collect API key (`getstream env` -> `BuildConfig.STREAM_API_KEY`), mint dev token (`getstream token`), and confirm product setup before probing the repo. Skip for Tracks C & R.
2. **Project signals (once per session):**

```bash
bash -c 'echo "=== GRADLE ROOT ==="; find . -maxdepth 2 \( -name "settings.gradle.kts" -o -name "settings.gradle" -o -name "build.gradle.kts" -o -name "build.gradle" \) -print 2>/dev/null; echo "=== APP MODULES ==="; find . -maxdepth 3 -type f \( -name "build.gradle.kts" -o -name "build.gradle" \) -path "*/*/build.gradle*" -print 2>/dev/null; echo "=== VERSION CATALOG ==="; find . -maxdepth 3 -name "libs.versions.toml" -print 2>/dev/null; echo "=== MANIFESTS ==="; find . -maxdepth 4 -name "AndroidManifest.xml" -print 2>/dev/null; echo "=== EMPTY ==="; test -z "$(ls -A 2>/dev/null)" && echo "EMPTY_CWD" || echo "NON_EMPTY"'
```

If no Gradle project exists, tell the user to create the app in Android Studio first.

## 4. Product Reference Modules

Load **only** the single core module matching the user's product and UI layer (shared lifecycle/auth lives in [`sdk.md`](sdk.md); full track phases live in [`builder.md`](builder.md)). Open a `*-blueprints.md` section **only** when scaffolding multi-screen UI navigation, custom sheets, or screen-level layout structure (never pre-load multiple blueprint files at once):

- **Chat + Compose:** [`references/CHAT-COMPOSE.md`](references/CHAT-COMPOSE.md) *(multi-screen UI blueprints: [`references/CHAT-COMPOSE-blueprints.md`](references/CHAT-COMPOSE-blueprints.md))*
- **Chat + XML:** [`references/CHAT-XML.md`](references/CHAT-XML.md) *(multi-screen UI blueprints: [`references/CHAT-XML-blueprints.md`](references/CHAT-XML-blueprints.md))*
- **Video + Compose:** [`references/VIDEO-COMPOSE.md`](references/VIDEO-COMPOSE.md) *(multi-screen UI blueprints: [`references/VIDEO-COMPOSE-blueprints.md`](references/VIDEO-COMPOSE-blueprints.md))*
- **Feeds + Compose (headless SDK, no pre-built UI):** [`references/FEEDS-COMPOSE.md`](references/FEEDS-COMPOSE.md) *(multi-screen UI blueprints: [`references/FEEDS-COMPOSE-blueprints.md`](references/FEEDS-COMPOSE-blueprints.md))*
- **Stream Agents:** [`stream-agents.md`](stream-agents.md) + `getstream docs agents/kotlin`

For unbundled combos (e.g. Video XML, Feeds XML), say so plainly and look up live docs via `getstream docs` / [`references/DOCS.md`](references/DOCS.md).
