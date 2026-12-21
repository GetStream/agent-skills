# Stream Video - Read-Only Integration Review Procedure

An integration review is **strictly read-only**: inspect code, config, and CLI app state (`getstream api GetCallType`), and produce a structured findings report. **Do NOT edit repository files** unless the user explicitly asks to fix findings after the report.

## 1. Workflow

1. **Determine scope from code** (ask only what code cannot answer):
   - Call pattern: **livestream / audio room** ([`livestream.md`](livestream.md)), **two-person scheduled or ringing call** ([`two-person.md`](two-person.md)), or group meeting.
   - Platforms in repo: load ONLY the matching platform checklist ([`react.md`](react.md), [`swift.md`](swift.md), [`android.md`](android.md), [`flutter.md`](flutter.md)).
2. **Trace the live session path** (cite the file and line of each step):
   - Token minting and auth (user JWT vs call token, TTL, secret isolation).
   - Client lifecycle (singleton init, logout/teardown, reconnect behavior).
   - Call creation, call-type grants (`getstream api GetCallType --name <type>` when CLI is linked), membership changes, join path, leave/end handling, push/ringing, and recording/webhooks.
3. **Audit every check and classify evidence:**
   - **Verified finding (Critical / High / Medium / Low):** cite the exact file and line (or CLI output), impact, and concrete fix.
   - **Unverified (runtime / dashboard config):** explicitly list what could not be confirmed from static code (e.g., live call-type grants when CLI isn't linked, background OS behavior, thermal/network drops).

## 2. Universal Cross-Platform Checks

- **Secrets and tokens:** Never ship `STREAM_API_SECRET` or dev tokens in clients. Prefer user tokens over call tokens: a call token joins without membership and still works after the member is removed, so taking access away means blocking the user or revoking their tokens.
- **Call-type access:** Built-in `default` grants `join-call` to the user and guest roles; built-in `livestream` grants it to the user and anonymous roles. Private or members-only calls MUST use a custom call type that grants `join-call` only to call members.
- **Single client and clean teardown:** One client per app session; leave active calls on exit; no polling timers for call live/ended/recording state.
- **Permissions and webhooks:** Server grants use server permission names (`getstream api ListPermissions`); webhook handlers verify `x-signature` over raw unparsed bytes with a constant-time compare.
