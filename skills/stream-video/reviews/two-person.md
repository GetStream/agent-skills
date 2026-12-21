# Two-Person (1:1) Call Review Checklist

Run alongside [`procedure.md`](procedure.md). Applies to both **scheduled 1:1 calls** (appointments, tutoring, interviews) and **ringing 1:1 calls** (user-to-user or app-placed).

## 1. Access, Privacy & Membership
- **Never use open built-in `default` for private 1:1 calls:** `default` grants `join-call` to any `user`/`guest`. Use a dedicated members-only call type where only `call_member` holds `join-call`, and add both participants server-side via `updateCallMembers`.
- **Call tokens vs user tokens:** Prefer user JWTs. If call tokens (`call_cids`) are used, removing a member does NOT block them - revoking access requires `blockUser` or `revoke_tokens_issued_before`.
- **PII / regulated data:** Check what user/member/call custom fields store (health, legal, financial, minors) and who can read recordings/transcriptions.

## 2. Call-Type Settings & Two-Person Media
- **1-stream adaptive media:** Two-person calls adapt a single stream rather than 3-layer simulcast; check custom video/bitrate/max-participant (`limits.max_participants = 2`) overrides.
- **Audio-only products:** Disable video tracks/camera permissions cleanly if the product never renders video.
- **Ringing settings:** Verify ring timeout (`ringing.auto_cancel_timeout_seconds`, `missed_call_timeout_seconds`) and incoming/outgoing state transitions (accept, reject, busy, missed).

## 3. Leave, End & Teardown
- **Distinct exit states:** Differentiate clean hang-up (`call.leave()` vs `call.end()`), network drop (auto-reconnect window), kick/block (`blockUser` + member removal), and call ended.
- **Auto-leave when the other side leaves:** For 1:1 calls, ensure a lone remaining participant does not stay billed in an empty room forever (explicit `endCall()` or auto-leave timer/lifecycle setting).

## 4. Scheduled Calls (Skip for Ringing-Only Apps)
- Verify per-appointment call ID vs standing room (standing rooms MUST remove/block prior client before admitting the next) and waiting-room / join-window (`starts_at`) enforcement.
