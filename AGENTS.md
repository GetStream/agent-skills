# AGENTS.md - Authoring Guide & Codex Entrypoint for Stream Agent Skills

This repository holds the Stream skill pack, organized by **Stream product**. Skill source lives under `skills/`.

**Router:** [`skills/stream/SKILL.md`](skills/stream/SKILL.md) - product routing, `getstream` CLI commands, universal `getstream docs` lookup, and 7-language server SDK quick reference.

## Product Skills

| Skill | Scope |
|---|---|
| [`skills/stream/SKILL.md`](skills/stream/SKILL.md) | Platform router, `getstream` CLI reference, `getstream docs` IDs, shared CLI safety rules, and 7-language server SDK quick reference |
| [`skills/stream-chat/SKILL.md`](skills/stream-chat/SKILL.md) | Stream Chat across 7 Client SDKs (React, RN, Swift, Android, Flutter, Unity, Unreal) and 7 Server SDKs, plus design matching, Sendbird migration, and legacy server SDK migration |
| [`skills/stream-video/SKILL.md`](skills/stream-video/SKILL.md) | Stream Video & Audio calling, livestreams, audio rooms, CallKit/VoIP ringing, and read-only pre-launch reviews across 6 Client SDKs and 7 Server SDKs (`video/api`) |
| [`skills/stream-feeds/SKILL.md`](skills/stream-feeds/SKILL.md) | Stream Activity Feeds v3 across 5 Client SDKs and 7 Server SDKs, plus Feeds v2 -> v3 migration |
| [`skills/stream-moderation/SKILL.md`](skills/stream-moderation/SKILL.md) | Stream Moderation across 7 Server SDKs and CLI: flagging, review actions, automod, blocklists, and raw-body HMAC-SHA256 webhooks |
| [`skills/stream-agents/SKILL.md`](skills/stream-agents/SKILL.md) | Stream Agents across all 12 Client and Server SDKs + `getstream agents` CLI |
| [`skills/stream-security-audit/SKILL.md`](skills/stream-security-audit/SKILL.md) | Read-only security audit of any SDK, library, or package (160-check catalog) |
| [`skills/stream-builder/SKILL.md`](skills/stream-builder/SKILL.md) | Deprecated compatibility shim kept temporarily for older CLI versions (`<= v1.25.2`); skipped by newer CLIs and scheduled for removal |
| [`skills/stream-docs/SKILL.md`](skills/stream-docs/SKILL.md) | Deprecated compatibility shim kept temporarily for older CLI versions (`<= v1.25.2`); skipped by newer CLIs and scheduled for removal |

---

## Core Authoring Principles (Non-Negotiable)

### 1. CLI and Live Docs Are Leading
- **Official docs fetched via `getstream docs` are the single source of truth.** Every SDK class name, hook, prop, CSS variable, REST payload shape, and major-version breaking change belongs in the docs on `getstream.io` (and is read locally: the SDK's start page first, then one `getstream docs search <id> "<A> <B> <C>" --limit 6` for what it does not show), NOT copied into skills.
- If a reference table, migration matrix, or runnable helper script is missing from the docs, **add it to `getstream.io` docs (or the `getstream` CLI)** and point the skill to it - do not paste it into `skills/`.

### 2. No SDK Code in Skills (Anti-Pattern)
- **A skill holds no SDK code: no code examples and no SDK names.** A class, method, hook, prop, type, payload field or CSS variable changes with an SDK release (e.g., `stream-chat-react` v14 -> v15, `stream-chat` v9 -> v10). A copy in a skill goes stale and sends coding agents to an API that is gone. The docs hold the code; a skill holds the rule and where to read it.
- **Say the rule in prose and point at the page.** Write "create the client once at the app root and never disconnect it when a screen unmounts (`getting-started/quick-start.md`)", not the call that does it. If no docs page shows the code for a rule, fix the docs first.
- **A code span holds only what the CLI and the docs are addressed by:**
  - `getstream` and other shell commands, doc ids, page paths, and section headings in double quotes (`--section "Creating calls"`).
  - Package, artifact and repository names, file names, and environment variables.
  - Product values that are not SDK symbols: a feed group (`timeline`), a call type (`livestream`), a permission (`join-call`).
- **Allowed fenced blocks:** `bash` / `sh` for `getstream` CLI commands and local verification commands, and a tiny `yaml` / `json` structural contract only where no docs page exists. Never an SDK language (`ts`, `tsx`, `js`, `jsx`, `swift`, `kotlin`, `dart`, `go`, `python`, `java`, `ruby`, `php`, `cs`, `csharp`, `cpp`).
- `scripts/check-skills.mjs` enforces both parts in CI for the core skills: it fails on an SDK code fence and on a code span that holds SDK code (the rule is `scripts/code-spans.mjs`).

### 3. Four-Part Litmus Test (Every Line Must Earn Its Place)
Only add a line to a skill if removing it would cause an agent to make a real mistake **even after reading `getstream docs`**. A skill file should contain ONLY:
1. **Routing & doc lookup:** Exact `getstream docs <id>` slugs, package names, and the 1-2 start pages to read first, each as a runnable command (`cat "$(getstream docs <id> <page>)"` for a whole page, `--section` / `--lang` for part of one). Never a shell variable holding the docs path, and never a page name or size that was not checked against the docs.
2. **Non-negotiable traps & invariants:** Lifecycle singletons, StrictMode leaks, raw-body HMAC verification, security boundaries, and silent runtime pitfalls - each in prose, with the docs page that shows the code.
3. **Platform honesty gates:** Explicitly naming unsupported platforms or missing SDKs (e.g., no Unity Video on WebGL/UWP, no Unreal Video SDK, no Unity/Unreal Feeds SDK).
4. **CLI workflows:** Exact `getstream` commands for inspection, auth, tokens, webhooks, ingress, imports, and agents.

### 4. Uniform Structure, Budgets & Hygiene (Enforced by `scripts/check-skills.mjs`)
- **Exact 4-section template** for every product `SKILL.md` (`stream-chat`, `stream-video`, `stream-feeds`, `stream-moderation`, `stream-agents`):
  1. `## 1. Quickstart & Docs Lookup`
  2. `## 2. Non-Negotiable Rules`
  3. `## 3. CLI & Debugging`
  4. `## 4. Specialized Workflows`
- **Hard size budgets:**
  - Every `SKILL.md` `<= 8 KB`
  - Every flat platform guide under `sdks/<platform>.md` `<= 5 KB` (no nested subdirectories under `sdks/`)
  - Consistent platform filenames across products: `react.md`, `react-native.md`, `swift.md`, `android.md`, `flutter.md`, `unity.md`, `unreal.md`
  - No single file over `25 KB` (target `<= 15 KB` once migration tables live in docs)
- **Zero broken links & zero orphaned files:** Every non-`SKILL.md` file inside a skill must be reachable via relative markdown links from its `SKILL.md`.
- **Internal references:** Refer to files in the same skill by relative path (`sdks/react.md`), files in another skill by `<skill> -> <path>`, and another skill's `SKILL.md` by skill name only.
- **ASCII only:** All files in this repository must contain plain ASCII characters only (no em/en dashes, smart quotes, arrows, or checkmarks - use `-`, `'`, `"`, `...`, `->`, `OK`).
- **Keep manifests and docs aligned:** When adding, renaming, or removing skills, update `README.md`, `CONTRIBUTING.md`, and run `node scripts/check-skills.mjs` + `node scripts/check-manifests.mjs`.
- **Tool permissions:** Permissions belong to the agent harness; do not add approval scripts or permission rules to skill prose.

Installation instructions are in [`README.md`](README.md#install).
