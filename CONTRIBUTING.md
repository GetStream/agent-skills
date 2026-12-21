# Contributing

This repository holds the Stream skill pack, organized by **Stream product**. Every folder in `skills/` ships in the Claude Code, Cursor, GitHub Copilot, and Antigravity plugins and the Gemini CLI extension, so only Stream skills go there. Conventions for writing and editing skills are in [`AGENTS.md`](AGENTS.md).

## Manifests

Each tool reads its own manifest:

| Tool | Manifest | MCP server |
|---|---|---|
| Claude Code | `.claude-plugin/plugin.json` | in the manifest |
| Cursor | `.cursor-plugin/plugin.json` | in the manifest |
| Gemini CLI | `gemini-extension.json` | in the manifest |
| GitHub Copilot | `plugin.json` | `mcp.json` |
| Antigravity | `.antigravity-plugin/plugin.json` | `mcp_config.json` |

The manifests share one version and one MCP server URL, and CI fails if any of them disagree (`scripts/check-manifests.mjs`). Change the MCP server URL in every row by hand. `mcp.json` and `mcp_config.json` look alike but serve different tools, so keep both.

## Releasing

1. In a PR, run `node scripts/check-manifests.mjs X.Y.Z` to set the new version in every manifest, then merge once CI passes.
2. Tag the merge commit and push the tag:

   ```bash
   git tag -a vX.Y.Z -m "Release X.Y.Z"
   git push origin vX.Y.Z
   ```

## Checking the plugin

`README.md` is the plugin's listing page in Anthropic's plugin directory, so keep it focused on installing and using the plugin. Repository details belong in this file.

CI (`.github/workflows/validate-plugin.yml`) runs:

```bash
claude plugin validate . --profile directory --strict
node scripts/check-skills.mjs
node scripts/check-manifests.mjs
```

## How it works

The `/stream` router handles CLI operations, shared server SDK patterns, and routes product work to the matching product skill:

| Intent | Skill |
|---|---|
| CLI auth, tokens, API queries, webhooks, ingress, docs lookup, multi-product backends | `stream` |
| Stream Chat (any of 7 client SDKs or 7 server SDKs), Sendbird migration, legacy `stream-chat-*` migration, custom Chat UI/design matching | `stream-chat` |
| Stream Video & Audio calling, livestreams, audio rooms, CallKit/VoIP ringing, pre-launch Video reviews | `stream-video` |
| Stream Activity Feeds v3 (any of 5 client SDKs or 7 server SDKs), Feeds v2 -> v3 migration | `stream-feeds` |
| Stream Moderation (any of 7 server SDKs), automod, blocklists, flagging, review actions, raw-body HMAC webhooks | `stream-moderation` |
| Stream Agents (any of 12 SDKs + `getstream agents` CLI) | `stream-agents` |
| Read-only security audit of any SDK, library, or package | `stream-security-audit` |

[`stream-builder`](skills/stream-builder/SKILL.md) and [`stream-docs`](skills/stream-docs/SKILL.md) are deprecated compatibility shims kept temporarily for older CLI versions (`<= v1.25.2`); newer CLIs skip them on default installs and rewrite explicit requests to `stream`.

## Contents

- [`skills/stream/`](skills/stream/) - **Platform Router & CLI**
  - [`SKILL.md`](skills/stream/SKILL.md) - product routing, `getstream docs` IDs, and full `getstream` CLI reference
  - [`backend-sdks.md`](skills/stream/backend-sdks.md) - unified 7-language server SDK quick reference
  - [`cli-shared-rules.md`](skills/stream/cli-shared-rules.md) - app-wide CLI write safety and Video primary use-case rules
  - [`simulator-verification.md`](skills/stream/simulator-verification.md) - React Native / Expo simulator verification checklist
- [`skills/stream-chat/`](skills/stream-chat/) - **Stream Chat** (7 client SDKs + 7 server SDKs)
  - [`SKILL.md`](skills/stream-chat/SKILL.md) - standardized 4-section Chat skill
  - [`sdks/`](skills/stream-chat/sdks/) - flat per-SDK Chat guides (`react.md`, `react-native.md`, `swift.md`, `android.md`, `flutter.md`, `unity.md`, `unreal.md`)
  - [`migrations/legacy-backend.md`](skills/stream-chat/migrations/legacy-backend.md) - legacy `stream-chat-*` -> unified OpenAPI server SDK migration workflow
  - [`migrations/sendbird/`](skills/stream-chat/migrations/sendbird/) - compact Sendbird data + client migration guides (`data-migration.md`, `js-mapping.md`, `react.md`, `react-native.md`, `swift.md`, `android.md`, `flutter.md`)
  - [`design-matching/`](skills/stream-chat/design-matching/) - compact Chat design-matching methodology + where each platform's theming and overrides are documented
- [`skills/stream-video/`](skills/stream-video/) - **Stream Video & Audio** (6 client SDKs + 7 server SDKs)
  - [`SKILL.md`](skills/stream-video/SKILL.md) - standardized 4-section Video skill
  - [`sdks/`](skills/stream-video/sdks/) - flat per-SDK Video guides (`react.md`, `react-native.md`, `swift.md`, `android.md`, `flutter.md`, `unity.md`)
  - [`reviews/`](skills/stream-video/reviews/) - read-only review procedure, livestream/two-person checklists, and platform checklists
- [`skills/stream-feeds/`](skills/stream-feeds/) - **Stream Activity Feeds v3** (5 client SDKs + 7 server SDKs)
  - [`SKILL.md`](skills/stream-feeds/SKILL.md) - standardized 4-section Feeds v3 skill
  - [`sdks/`](skills/stream-feeds/sdks/) - flat per-SDK Feeds guides (`android.md`, `flutter.md`)
  - [`migration.md`](skills/stream-feeds/migration.md) - Feeds v2 -> v3 workflow, cutover order, and what goes wrong with the sync-mapping keys
- [`skills/stream-moderation/`](skills/stream-moderation/) - **Stream Moderation** (7 server SDKs + CLI)
  - [`SKILL.md`](skills/stream-moderation/SKILL.md) - standardized 4-section Moderation skill
  - [`references/`](skills/stream-moderation/references/) - blocklist lifecycle, policies and flag entity types
- [`skills/stream-agents/`](skills/stream-agents/) - **Stream Agents** (all 12 SDKs + CLI)
  - [`SKILL.md`](skills/stream-agents/SKILL.md) - standardized 4-section Agents skill
  - [`sdks/`](skills/stream-agents/sdks/) - flat client UI guides (`react.md`, `react-native.md`, `swift.md`, `android.md`, `flutter.md`)
- [`skills/stream-security-audit/`](skills/stream-security-audit/) - **SDK Security Audit** (read-only 160-check catalog)
- [`skills/stream-builder/`](skills/stream-builder/) & [`skills/stream-docs/`](skills/stream-docs/) - deprecated compatibility shims kept temporarily for older CLI versions (`<= v1.25.2`)
