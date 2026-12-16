---
name: stream-security-audit
description: "Security audit of an SDK, client library or package, on any platform and for any product: Stream's SDKs or any other (iOS/Swift, Android/Kotlin, web/JS/TS, React Native, Flutter, Unity, Electron, .NET, or server SDKs in Go/Python/Ruby/Node/Java/PHP/Rust). Walks a catalog of 160 explicit checks - secrets in code, samples, git history and packages; internal details in public repos; non-expiring tokens; tokens in logs, URLs and errors; weak transport; untrusted content from other users or from LLM output; unsafe links; data left after logout; remote crashes; vendored native code; CI, supply chain and release integrity - verifies each finding, separates what is proven from what depends on the server or integration, and writes a calibrated report with a coverage ledger. Use when asked to audit, pentest, threat-model, harden or find vulnerabilities or security issues in an SDK, library, framework or package, or to re-check an existing SDK security report. For a single PR, run its short pre-merge check."
license: See LICENSE in repository root
compatibility: "Read-only on the audited repository. Never modifies source files or sends exploit traffic to live services. Full multi-module audits optionally run recon.md in an external scratch dir; small packages (<= 15 source files) run directly in a single fast pass."
metadata:
  author: GetStream
---

# SDK Security Audit

An SDK runs inside other people's apps with their privileges, data, and users. One flaw ships to every integrator. Audit with one question: **"what can an attacker do to an app, its users, or their data because it embeds this SDK?"**

Produce a calibrated report of **verified security vulnerabilities** (with `file:line` evidence, source -> sink trace, exposure, severity, and concrete remediation) plus a **coverage ledger**. Drop non-security code quality or style issues (or note them in one line under "Reviewed and rejected").

## Ground Rules

- **Strictly read-only on audited source code.** Never edit source files in `src/` (or any tracked code), never push, never open issues/PRs. Write the report ONLY to the user-requested path (or an external/gitignored scratch path if unspecified).
- **No live exploit traffic.** Verify statically, with unit tests, or local mock harnesses only.
- **Mask secret values.** Never copy raw keys/tokens/passwords into notes or reports - refer to them by variable name, `file:line`, and type/fingerprint.
- **Separate proven vs conditional.** State clearly what is proven in client/SDK source vs what depends on server/integrator behavior.

---

## Step 0: Size the Audit (Choose the Right Track First!)

Count the source files first (`find` / `Glob`), then pick ONE track so you never waste minutes extracting scripts on a tiny package:

### Track A: Fast-Path Audit (Small Packages / Focused Audits: `<= 15` Source Files)

**Skip `recon.md` and do NOT load the full `checklist` / `reporting` / platform files upfront.** Complete the entire audit cleanly in **one focused pass (< 60s)**:

1. **Read every source file and manifest** directly in parallel (`package.json`, `src/*`, etc.).
2. **Audit against all 10 high-signal security categories** (checking every file & line):
   - **SECRET (01-09):** hardcoded API secrets, private keys, credentials, or internal details in shipped code/samples.
   - **AUTH (01-08):** non-expiring tokens, missing server-side webhook HMAC signature verification (`x-signature`), credentials sent to untrusted hosts, auth bypasses.
   - **LOG (01-05):** JWTs, tokens, or secrets written to `console.log`, crash reporters, errors, or URLs.
   - **STORE / SESSION (01-05):** tokens/PII stored in plain `localStorage` / unencrypted storage, path traversal from untrusted names, data left behind on logout.
   - **RENDER / XSS (01-06):** untrusted peer/LLM text injected into `innerHTML`, `dangerouslySetInnerHTML`, WebViews with JS/file access, unsafe HTML/Markdown rendering.
   - **INPUT (01-13):** remote crashes (force unwraps, unchecked indices, unbounded recursion/DoS) from peer payloads.
   - **TLS / TRANSPORT:** disabled cert validation, plaintext HTTP for credentials/data, redirect credential leaks.
   - **LINK / IPC:** unvalidated deep links / `javascript:` / `file:` URL schemes.
   - **AI (01-10):** prompt-injected tool calls without approval, exfiltration via model-generated URLs.
   - **SUPPLY / DIST:** suspicious install scripts, unpinned CI, vulnerable dependencies, leaked source maps / secrets in published artifacts.
3. **Write the calibrated report immediately** (to the requested filename, e.g. `SECURITY_AUDIT_REPORT.md`):
   - **Executive Summary & Findings Table** (ID, Severity, Title, Location `file:line`, Exposure, Status: Verified/Conditional).
   - **Scope & Threat Model** (concise table: assets, entry points, attacker positions).
   - **Detailed Findings** (highest severity first: `file:line`, broken invariant, attacker source -> sink trace, proven vs conditional dimensions, concrete fix snippet).
   - **Coverage Ledger Table** listing every category (`SECRET`, `AUTH`, `LOG`, `STORE`, `SESSION`, `RENDER`, `INPUT`, `TLS`, `LINK`, `AI`, `SUPPLY`, `DIST`) with status (`Finding F-01`, `Clean` + 1-line evidence, or `N/A` + reason).
   - **Reviewed & Rejected / Hardening Appendix** (short, if applicable).

### Track B: Full SDK Repository Audit (`> 15` Source Files or Monorepo)

1. **Scope:** Record commit SHA, branch, dirty state, shipped targets/artifacts, platforms, resolved dependency versions, and exclusions.
2. **Recon:** Extract and run the recon script from `recon.md` in an external `umask 077` scratch directory, then delete the scratch script when done:
   ```bash
   umask 077
   awk '/^````bash$/{f=1;next} /^````$/{f=0} f' <skill-dir>/recon.md <skill-dir>/recon-part2.md <skill-dir>/recon-part3.md > <scratch>/recon.sh
   bash <scratch>/recon.sh <repo> [--untracked] [--history] > <scratch>/recon-output.md
   ```
3. **Read ONLY the matching platform guide(s):** `references/platforms/apple.md`, `android.md`, `web-js.md`, `cross-platform.md`, or `server.md`.
4. **Distribution check:** Dry-run packaging (`npm pack --dry-run`, `swift package describe`, etc.) to verify what actually ships vs tracked source.
5. **Walk the 160-check catalog by threat-model priority:** Read `references/checklist-core.md` (Secrets, Auth, Logging, Transport, Untrusted Content/XSS, AI) and `references/checklist-extended.md` (Storage, Sessions, Crashes, Native, Supply Chain, Distribution, Ledger format). For repos `> 50k` LOC, split by trust boundary across read-only sub-agents. Sub-agents may be unable to write files, so have each return its candidates and ledger rows as text. Keep a list of lanes (the IDs each owns, and whether it has handed back), and rerun or take over any lane that never hands back.
6. **Verify every hop (Source -> Path -> Mitigations -> Sink)** and rate severity using `references/reporting.md` (distinguish Verified vs Conditional; avoid false positives like flagging publishable API keys as secrets).
7. **Report + Ledger:** Write the report using `references/reporting.md` and save the full coverage ledger alongside it. Before saving, check that every catalog ID has a row: a whole area missing means a lane never reported back.

### Track C: Single PR Pre-Merge Check

Read the diff and changed files at `HEAD`, then check ONLY: (1) Secrets (`SECRET-01..08`), (2) Internal details in public repos (`SECRET-09`, incl. skills/docs), (3) CI/release changes (`SUPPLY-05..08`, `SUPPLY-13..18`), (4) Dependency bumps (`SUPPLY-01`, `DIST-04`). Report one line per hit with `file:line`.

### Track D: Re-Checking an Existing Report

Re-read code at the recorded revision, verify each claim against Source -> Path -> Mitigations -> Sink, recalibrate severity/status, add or complete the coverage ledger, and preserve stable finding IDs.
