# Stream Agents - Docs Map & Shared Rules

> **Use the dedicated [`stream-agents` skill](../stream-agents/SKILL.md)** as the single source of truth for all Stream Agents tasks (topic-to-page map, 23-command CLI workflow, shared rules, and conversation debugging).

## Quick Pointer

- **Fetch single-SDK docs via CLI (preferred):** `d=$(getstream docs agents/<sdk>)` where `<sdk>` is `react`, `react-native`, `swift`, `kotlin`, `flutter`, `typescript`, `python`, `go`, `ruby`, `php`, `dotnet`, or `rust`.
- **Start with:** `$d/<sdk>.md` (compact hub `< 7 KB`) and `$d/INDEX.md` (full filtered page list), then open only the specific page(s) you need.
- **Client UI apps:** Pair `stream-agents/SKILL.md` with ONLY that platform's `stream-agents.md` runbook (`stream-react`, `stream-react-native`, `stream-swift`, `stream-android`, or `stream-flutter`), skipping unrelated Chat/Video/Feeds `SKILL.md` sections.
- **Go server SDK module:** `github.com/GetStream/stream-agents-go` (never the old `agents-go` path).
- **Web fallback (no CLI):** `https://getstream.io/agents/docs/<sdk>.md` and `https://getstream.io/agents/docs/<sdk>/llms.txt`.
- **Report doc gaps:** `getstream docs --feedback "<what was wrong or missing>"`.
