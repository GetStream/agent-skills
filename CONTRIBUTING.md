# Contributing

This repository holds the Stream skill pack. Every folder in `skills/` ships in the Claude Code, Cursor, Codex, GitHub Copilot and Antigravity plugins and the Gemini CLI extension, so only Stream skills go there. Conventions for writing and editing skills are in [`AGENTS.md`](AGENTS.md).

## Manifests

Each tool reads its own manifest:

| Tool | Manifest | MCP server |
|---|---|---|
| Claude Code | `.claude-plugin/plugin.json` | in the manifest |
| Cursor | `.cursor-plugin/plugin.json` | in the manifest |
| Codex | `.codex-plugin/plugin.json` | `.mcp.json`, written into the upload ZIP from `mcp.json` |
| Gemini CLI | `gemini-extension.json` | in the manifest |
| GitHub Copilot | `plugin.json` | `mcp.json` |
| Antigravity | `.antigravity-plugin/plugin.json` | `mcp_config.json` |

The manifests share one version and one MCP server URL, and CI fails if any of them disagree (`scripts/check-manifests.mjs`). Change the MCP server URL in every row by hand. `mcp.json` (GitHub Copilot) and `mcp_config.json` (Antigravity) look alike but serve different tools, so keep both. A new manifest goes in this table and in the lists at the top of `scripts/check-manifests.mjs`.

## Releasing

1. In a PR, run `node scripts/check-manifests.mjs X.Y.Z` to set the new version in every manifest, then merge once CI passes.
2. Tag the merge commit and push the tag:

   ```bash
   git tag -a vX.Y.Z -m "Release X.Y.Z"
   git push origin vX.Y.Z
   ```

3. Upload the release to OpenAI's plugin directory, which takes a ZIP instead of reading this repository. Build the ZIP from the tag, so it holds only tracked files and no other tool's manifest, and upload it at [platform.openai.com/plugins](https://platform.openai.com/plugins):

   ```bash
   node scripts/build-codex-zip.mjs vX.Y.Z
   ```

   The script adds the `.mcp.json` that `.codex-plugin/plugin.json` points to: the server in `mcp.json` plus the OAuth block OpenAI requires, read from the server's OAuth metadata. It isn't committed, because the schema `mcp.json` follows allows no extra fields and other tools read a root `.mcp.json`. OpenAI refuses a version it has already seen. It runs its checks on upload; there is no local validator. It also can't add an MCP server to a plugin first submitted without one, so keep `mcpServers` in `.codex-plugin/plugin.json`.

## Checking the plugin

`README.md` is the plugin's listing page in Anthropic's plugin directory, and the directory's automated review reads it, so keep it about installing and using the plugin. Repository details belong in this file.

CI (`.github/workflows/validate-plugin.yml`) runs the checks the directory applies to a submission, plus this repository's own. To run them locally:

```bash
claude plugin validate . --profile directory --strict
node scripts/check-skills.mjs
node scripts/check-manifests.mjs
```

Antigravity has its own validator, not run in CI. `agy plugin validate .` should report no errors. Its three warnings about `AGENTS.md`, `mcp.json` and the root `plugin.json` are expected: those files are for other tools, and Antigravity's packaging does not block on them. Don't move or delete them to clear the warnings.

## How it works

The `/stream` router directs app work to platform skills and uses the `getstream` CLI for queries, app config, onboarding, and documentation. Platform skills such as `/stream-react-native` can also be invoked explicitly.

| Intent | Skill |
|---|---|
| Build, configure, debug, or evaluate a Stream Agent (any SDK or CLI) | `stream-agents` (+ platform `stream-agents.md` for client UI) |
| Build a new web app | `stream-react` |
| Add a product to an existing web app | `stream-react` |
| Audit an existing web integration | `stream-react` |
| Migrate / upgrade a web SDK version | `stream-react` |
| Migrate a web app from Sendbird | `stream-react` + `sendbird-migration.md` |
| Data queries, app config, and CLI operations | `stream` (CLI, built in) |
| Build or integrate a React Native CLI/Expo app | `stream-react-native` |
| Migrate a React Native app from Sendbird | `stream-react-native` + `sendbird-migration.md` |
| Look up SDK documentation | `stream` via `getstream docs` |
| Build or integrate a Swift/iOS app | `stream-swift` (docs orchestrator: `docs-map.md` + `setup.md`) |
| Build or integrate an Android app | `stream-android` + its `builder.md`, `sdk.md`, and `references/*.md` |
| Build or integrate a Flutter app | `stream-flutter` (docs orchestrator: `docs-map.md` + `setup.md` + `push.md`) |
| Build or integrate a Unity Engine project | `stream-unity` (docs orchestrator: `docs-map.md` + `setup.md` + `ui.md` + `platforms.md`) |
| Build or integrate an Unreal Engine project | `stream-unreal` (docs orchestrator: `docs-map.md` + `setup.md` + `widgets.md` + `platforms.md`) |
| Build or review a Feeds v2 -> v3 sync mapping, and plan the code port | `stream-feeds-migration` (`SKILL.md` + `mapping-keys.md` + `code-inventory.md` + `porting-plan.md` + `fetch-sample.md`) |
| Security-audit an SDK, library or package | `stream-security-audit` (`SKILL.md` + `recon.md` + `references/checklist.md` + `references/reporting.md` + `references/platforms/*.md`) |

> **Routing precedence:** when user input contains a platform signal (e.g. `react native`, `expo`, `swift`, `ios`, `flutter`, `unity`, `unreal`), use the matching platform skill. For web or generic app work, use `stream-react`. A framework takes precedence over an OS: an Unreal app for iOS uses `stream-unreal`.

The router ([`skills/stream/SKILL.md`](skills/stream/SKILL.md)) handles routing and CLI discovery. Each platform skill contains its own integration guidance and supporting files.

For older CLI installations, [`stream-builder`](skills/stream-builder/SKILL.md) and [`stream-docs`](skills/stream-docs/SKILL.md) remain as compatibility entrypoints. They forward to platform-specific skills (React by default for web or generic app work) and `getstream docs`, respectively.

## Contents

- [`skills/stream/`](skills/stream/) - **Router + CLI**
  - [`SKILL.md`](skills/stream/SKILL.md) - Stream overview, CLI discovery, and skill routing
  - [`moderation.md`](skills/stream/moderation.md) - server-side Moderation guide (flagging, review actions, blocklists, automod, HMAC webhook verification, CLI ops)
  - [`cli-shared-rules.md`](skills/stream/cli-shared-rules.md) - shared app-wide CLI write safety, Video call-type/permission rules, and client UI guardrails
  - [`sendbird-data-migration.md`](skills/stream/sendbird-data-migration.md) - shared Sendbird data export, import, and cutover workflow
  - [`integration-review.md`](skills/stream/integration-review.md) - read-only integration review: procedure, cross-platform checks, and the report format
  - [`livestream-review.md`](skills/stream/livestream-review.md) - livestream and audio-room checks for the integration review: viewer join path, host path, call-type settings, audience scale, event readiness
  - [`agents-docs-map.md`](skills/stream/agents-docs-map.md) - Stream Agents for app work on every client: what the user asks -> the Agents docs page and section, reading one SDK's part of a page, and the rules every client follows
  - [`two-person-review.md`](skills/stream/two-person-review.md) - two-person call checks for the integration review (scheduled calls, and calls that ring): access and membership, call-type settings, two-person media behaviour, leave and end handling, devices and audio, plus a group for scheduled calls
- [`skills/stream-agents/`](skills/stream-agents/) - **Stream Agents sub-skill** (all 12 client + server SDKs and `getstream agents` CLI)
  - [`SKILL.md`](skills/stream-agents/SKILL.md) - fast-path single-SDK CLI docs (`getstream docs agents/<sdk>`), topic map, 23-command CLI workflow, shared rules, and direct handoff to platform `stream-agents.md` runbooks
- [`skills/stream-react/`](skills/stream-react/) - **React web sub-skill** (default for web React / Next.js work)
  - [`SKILL.md`](skills/stream-react/SKILL.md) - build and integrate Stream, audit an app, upgrade SDKs, and verify the result
  - [`integration-review.md`](skills/stream-react/integration-review.md) - React checks for an integration review: Video client, calls, the livestream checks, and the two-person call checks
  - [`chat-versions.md`](skills/stream-react/chat-versions.md) - pin the installed Chat React major, use that major's docs, find its migration guide
  - [`design-matching.md`](skills/stream-react/design-matching.md) - implement and verify a reference design
  - [`sendbird-migration.md`](skills/stream-react/sendbird-migration.md) - migrate a Sendbird app to Stream Chat React
  - [`sendbird-mapping.md`](skills/stream-react/sendbird-mapping.md) - Sendbird-to-Stream symbol mappings and behavioral differences
  - [`stream-agents.md`](skills/stream-react/stream-agents.md) - AI assistants, support bots and voice agents on Stream Agents with `@stream-io/stream-agents-react`
- [`skills/stream-swift/`](skills/stream-swift/) - **Swift/iOS sub-skill** (docs orchestrator)
  - [`SKILL.md`](skills/stream-swift/SKILL.md) - entrypoint: the `.md` docs convention, intent classifier, docs-lookup loop
  - [`RULES.md`](skills/stream-swift/RULES.md) - Swift/iOS non-negotiable rules + curated iOS pitfalls
  - [`docs-map.md`](skills/stream-swift/docs-map.md) - intent -> exact official iOS docs page (Chat/Video/Feeds, SwiftUI/UIKit), plus best-practices pages and a source-code/example-app fallback (SDK repos) for what the docs do not cover
  - [`setup.md`](skills/stream-swift/setup.md) - CLI-driven credentials, install, and client-wiring flow
  - [`push.md`](skills/stream-swift/push.md) - seamless push runbook: APNs key, CLI push-provider creation, client wiring, VoIP + CallKit
  - [`design-matching.md`](skills/stream-swift/design-matching.md) - reproduce a reference design with the **pre-built components**: region -> `ViewFactory`/`Styles`/theming map
  - [`custom-ui.md`](skills/stream-swift/custom-ui.md) - the **components-vs-custom** decision + how to build a livestream/bespoke surface on the low-level client + State Layer
  - [`integration-review.md`](skills/stream-swift/integration-review.md) - Swift checks for an integration review: so far CallKit and auto-leave for two-person calls that ring
  - [`stream-agents.md`](skills/stream-swift/stream-agents.md) - AI assistants and voice agents on Stream Agents with `StreamAgentsUI` / `StreamAgentsVoice`
- [`skills/stream-react-native/`](skills/stream-react-native/) - **React Native sub-skill** (Chat, Video, and Feeds in RN CLI and Expo apps)
  - [`SKILL.md`](skills/stream-react-native/SKILL.md) - build and integrate Stream, audit an app, upgrade SDKs, and verify the result
  - [`chat-versions.md`](skills/stream-react-native/chat-versions.md) - pin the installed Chat RN major, use that major's docs, find its migration guide
  - [`stream-agents.md`](skills/stream-react-native/stream-agents.md) - AI assistants on Stream Agents with `@stream-io/stream-agents-react-native`: the conversation, approvals, sign-ins, device tools, generative UI, voice mode
  - [`design-matching.md`](skills/stream-react-native/design-matching.md) - implement and verify a reference design
  - [`simulator-verification.md`](skills/stream-react-native/simulator-verification.md) - run, drive, and screenshot the app on a simulator or emulator
  - [`sendbird-migration.md`](skills/stream-react-native/sendbird-migration.md) - migrate a Sendbird app to Stream Chat React Native
  - [`sendbird-mapping.md`](skills/stream-react-native/sendbird-mapping.md) - Sendbird-to-Stream symbol mappings and behavioral differences
- [`skills/stream-android/`](skills/stream-android/) - **Android sub-skill**
  - [`SKILL.md`](skills/stream-android/SKILL.md) - entrypoint: intent classifier, local project detection, module pointers
  - [`RULES.md`](skills/stream-android/RULES.md) - Android non-negotiable rules
  - [`builder.md`](skills/stream-android/builder.md) + [`sdk.md`](skills/stream-android/sdk.md) - shared Android app integration flow and SDK ownership patterns
  - [`integration-review.md`](skills/stream-android/integration-review.md) - Android checks for an integration review, including the two-person call checks
  - [`stream-agents.md`](skills/stream-android/stream-agents.md) - AI assistants and voice agents on Stream Agents with `stream-agents-android-ui` / `-voice` (Compose)
  - [`references/`](skills/stream-android/references/) - product/framework-specific Android references and blueprints
- [`skills/stream-flutter/`](skills/stream-flutter/) - **Flutter sub-skill** (docs orchestrator; Chat + Video + Feeds)
  - [`SKILL.md`](skills/stream-flutter/SKILL.md) - entrypoint: the `.md` docs convention, intent classifier, Chat UI-strategy decision, docs-lookup loop
  - [`RULES.md`](skills/stream-flutter/RULES.md) - Flutter non-negotiable rules + curated pitfalls (v10 Chat, Video build blockers, Feeds v3)
  - [`docs-map.md`](skills/stream-flutter/docs-map.md) - intent -> exact official Flutter docs page (Chat UI/core/client, Video, Feeds), plus a pub-cache source / example-app fallback
  - [`setup.md`](skills/stream-flutter/setup.md) - project detection, v10 check, CLI credentials + seed data, install, platform setup, client wiring
  - [`push.md`](skills/stream-flutter/push.md) - Chat push + Video ringing runbook: CLI push providers, CallKit / FCM / Telecom, ship-code-defer-config
  - [`integration-review.md`](skills/stream-flutter/integration-review.md) - Flutter checks for an integration review, including the livestream checks
  - [`stream-agents.md`](skills/stream-flutter/stream-agents.md) - AI assistants and voice agents on Stream Agents with `stream_agents_ui` / `stream_agents_voice`: the conversation, approvals, device tools, generative UI, voice
  - [`video-patterns.md`](skills/stream-flutter/video-patterns.md) - Video patterns with no docs page (livestream feed, call over a broadcast, shared call state, Chat + Video glue)
  - [`design-matching.md`](skills/stream-flutter/design-matching.md) + [`custom-ui.md`](skills/stream-flutter/custom-ui.md) - pre-built components vs custom `stream_chat_flutter_core` UI
  - [`sendbird-migration.md`](skills/stream-flutter/sendbird-migration.md) - Sendbird -> Stream Chat migration runbook
- [`skills/stream-unity/`](skills/stream-unity/) - **Unity Engine sub-skill** (docs orchestrator; Chat + Video)
  - [`SKILL.md`](skills/stream-unity/SKILL.md) - entrypoint: product / Unity-version-and-target / feature-support gates, the `.md` docs convention plus the per-product coverage caveat (Unity C# vs the .NET server SDK on the same page), and the source-of-truth ladder
  - [`RULES.md`](skills/stream-unity/RULES.md) - Unity non-negotiable rules + the pitfalls that fail silently (the `DontDestroyOnLoad` client runner and duplicate clients, `Dispose()` not disconnecting, unbound video/audio tracks, the 5-participant video cap, IL2CPP stripping)
  - [`docs-map.md`](skills/stream-unity/docs-map.md) - intent -> exact official Unity docs page for Chat and Video, annotated with what kind of code each page carries, plus the source / samples / changelog fallback
  - [`setup.md`](skills/stream-unity/setup.md) - version-pinned install for both SDKs (`.unitypackage` import and the UPM manifest edit), CLI credentials, and the verified minimal client wiring with correct lifecycle
  - [`ui.md`](skills/stream-unity/ui.md) - building the UI yourself: the `ParticipantView` track-binding contract, self-preview, mobile orientation, visibility-driven subscriptions, and the Chat list / composer / typing patterns
  - [`platforms.md`](skills/stream-unity/platforms.md) - per-target player settings, IL2CPP and managed stripping, the Newtonsoft and WebRTC conflicts, Android/iOS/desktop/WebGL, and what push does and does not do
- [`skills/stream-feeds-migration/`](skills/stream-feeds-migration/) - **Feeds v2 -> v3 migration sub-skill**
  - [`SKILL.md`](skills/stream-feeds-migration/SKILL.md) - the workflow: credentials into the environment, sample the v2 app, read its v2 integration code when available, analyze, emit the `mapping` object, and state what the sample (and code) could not prove
  - [`mapping-keys.md`](skills/stream-feeds-migration/mapping-keys.md) - the full key catalogue with defaults, id-precedence and rename resolution rules, and a worked v2-shape -> mapping-key example for each common case
  - [`fetch-sample.md`](skills/stream-feeds-migration/fetch-sample.md) - the sampler, kept as skill text. The agent writes it to `fetch_sample.py` in the working directory when a sample is needed, runs it, then deletes it. It is not shipped as code.
  - [`code-inventory.md`](skills/stream-feeds-migration/code-inventory.md) - reading the app's v2 integration code: finding write paths, building the inventory, and cross-checking it against the sample
  - [`porting-plan.md`](skills/stream-feeds-migration/porting-plan.md) - planning the move of the app's code from v2 to v3: the switch-over order, a v2 -> v3 row per path, and the rules for porting when the user asks
- [`skills/stream-security-audit/`](skills/stream-security-audit/) - **SDK security audit sub-skill** (any platform, any product)
  - [`SKILL.md`](skills/stream-security-audit/SKILL.md) - the workflow: scope, recon, distribution pass, threat model, a walk through the whole catalog, verification, classification, and the report with its coverage ledger, plus a short pre-merge check of one pull request
  - [`recon.md`](skills/stream-security-audit/recon.md) - the read-only recon script, kept as skill text. The agent extracts it to a scratch directory outside the audited repository, runs it, then deletes it. It is not shipped as code.
  - [`references/checklist.md`](skills/stream-security-audit/references/checklist.md) - the catalog: 160 checks in 18 areas (secrets, tokens, transport, parsing, rendering, links, storage, sessions, IPC, logging, crypto, concurrency, native code, AI, authorization, supply chain, API design, distribution), and the coverage-ledger format
  - [`references/reporting.md`](skills/stream-security-audit/references/reporting.md) - classes, evidence dimensions, severity rubric, and the report template
  - [`references/platforms/`](skills/stream-security-audit/references/platforms/) - where the checks show up on Apple, Android, web/JS, cross-platform (React Native, Flutter, Unity, Unreal, Electron, C/C++/Rust) and server SDKs, plus each ecosystem's distribution and advisory commands
- [`skills/stream-unreal/`](skills/stream-unreal/) - **Unreal Engine sub-skill** (docs orchestrator; Chat only)
  - [`SKILL.md`](skills/stream-unreal/SKILL.md) - entrypoint: engine-version / feature-support / C++-vs-Blueprint gates, the `.md` docs convention plus the per-page Unreal-coverage caveat, and the source-of-truth ladder
  - [`RULES.md`](skills/stream-unreal/RULES.md) - Unreal non-negotiable rules + the pitfalls that fail silently (the `ApiKey`-before-`BeginPlay` trap, `TWeakObjectPtr` callbacks, client on the HUD, module deps)
  - [`docs-map.md`](skills/stream-unreal/docs-map.md) - intent -> exact official Unreal docs page, annotated with which pages actually carry Unreal code, plus the plugin-header / Doxygen / sample-project fallback
  - [`setup.md`](skills/stream-unreal/setup.md) - engine-version-aware plugin install, `Build.cs` module deps, CLI credentials, and the verified minimal client wiring
  - [`widgets.md`](skills/stream-unreal/widgets.md) - the shipped UMG chat widgets (undocumented upstream): `WBP_*` inventory, path-loading, `Setup`-before-`AddToViewport`, context model, theming, cooking
  - [`platforms.md`](skills/stream-unreal/platforms.md) - iOS/Android/desktop config, signing, build-vs-package, and on-device deploy + log reading
