# Two-Person (1:1) Call Review Checklist

Run alongside [`procedure.md`](procedure.md). Applies to both **scheduled 1:1 calls** (appointments, tutoring, interviews) and **ringing 1:1 calls** (user-to-user or app-placed).

## 1. Access, Privacy & Membership
- **Never use open built-in `default` for private 1:1 calls:** `default` grants `join-call` to any user or guest. Use a dedicated members-only call type where only call members hold `join-call`, and add both participants as members server-side.
- **Call tokens vs user tokens:** Prefer user JWTs. If call tokens are used, removing a member does NOT block them - taking access away means blocking the user or revoking their tokens.
- **PII / regulated data:** Check what user/member/call custom fields store (health, legal, financial, minors) and who can read recordings/transcriptions.

## 2. Call-Type Settings & Two-Person Media
- **1-stream adaptive media:** Two-person calls adapt a single stream rather than 3-layer simulcast; check custom video, bitrate and participant limit overrides (a limit of two).
- **Audio-only products:** Disable video tracks/camera permissions cleanly if the product never renders video.
- **Ringing settings:** Verify the ring timeouts of the call type (auto-cancel and missed-call) and the incoming/outgoing state transitions (accept, reject, busy, missed).

## 3. Leave, End & Teardown
- **Distinct exit states:** Differentiate a clean hang-up (leaving vs ending the call), a network drop (auto-reconnect window), a kick or block (block plus member removal), and a call that ended.
- **Auto-leave when the other side leaves:** For 1:1 calls, ensure a lone remaining participant does not stay billed in an empty room forever (end the call explicitly, or an auto-leave timer or lifecycle setting).

## 4. Scheduled Calls (Skip for Ringing-Only Apps)
- Verify per-appointment call ID vs standing room (standing rooms MUST remove/block the prior client before admitting the next) and waiting-room / join-window enforcement against the call's start time.
