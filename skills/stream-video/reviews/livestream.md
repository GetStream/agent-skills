# Livestream & Audio Room Review Checklist

Run alongside [`procedure.md`](procedure.md). In livestreams, thousands of viewers hit the same join path within seconds of Go Live and depend on one publishing host.

## 1. Viewer Join Path & Arrival Load
- **At most 1 read + 1 join per viewer:** Never re-read or re-join on widget rebuild, screen resume, or effect re-run. Calculate peak arrival RPS (peak viewers times requests per viewer) against app rate limits.
- **Viewers cannot create calls:** The viewer role MUST NOT hold `create-call` (on built-in `livestream`, a user can create calls and gain host and creator grants by opening the ID first). Viewers join without creating.
- **Backstage and waiting state (zero polling):** Waiting viewers observe the call's backstage and live state without timers or retry loops. A 403 on joining backstage before the call is live MUST NOT trigger a tight retry loop. Anonymous viewers without an event socket need an out-of-band signal.

## 2. Host Path & Broadcast Resilience
- **Explicit lifecycle:** A clear distinction between going live, stopping the broadcast, leaving, and ending the call for everyone. Confirm back-navigation, app backgrounding, an incoming phone call, and a network drop do not end the call for all viewers.
- **Ingest and playback:** Verify whether the host publishes via WebRTC or RTMP/SRT/WHIP (`getstream ingress`) and whether viewers watch WebRTC or HLS (the SDK's livestream player).

## 3. Scale, Chat & Moderation
- **Participant counts:** Use the SDK's participant count (or server counts), never the length of the participants list, which stops at 250.
- **Side-by-side chat:** Must be a Stream Chat `livestream` channel (never Video custom events) with high-volume tuning (disable read events, typing and the offline database for large audiences).
- **Event readiness (unverified from code):** Flag device lock, thermal throttling, cellular handoff, and dry-run load testing for the pre-event checklist.
