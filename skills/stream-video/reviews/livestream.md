# Livestream & Audio Room Review Checklist

Run alongside [`procedure.md`](procedure.md). In livestreams, thousands of viewers hit the same join path within seconds of Go Live and depend on one publishing host.

## 1. Viewer Join Path & Arrival Load
- **At most 1 read + 1 join per viewer:** Never re-read or re-join on widget rebuild, screen resume, or effect re-run. Calculate peak arrival RPS (`peak viewers * requests/viewer`) against app rate limits.
- **Viewers cannot create calls:** Viewer role MUST NOT hold `create-call` (on built-in `livestream`, `user` can create calls and gain host/creator grants if they open the ID first). Join with `create: false`.
- **Backstage & waiting state (zero polling):** Waiting viewers observe call state (`backstage` / `goLive`) without timers or retry loops. A 403 joining backstage before live MUST NOT trigger a tight retry loop. Anonymous viewers without an event socket need an out-of-band signal.

## 2. Host Path & Broadcast Resilience
- **Explicit lifecycle:** Clear distinction between `goLive()`, `stopLive()`, `leave()`, and `endCall()`. Confirm back-navigation, app backgrounding, incoming phone call, and network drop do not accidentally `endCall()` for all viewers.
- **Ingest & playback:** Verify whether host publishes via WebRTC or RTMP/SRT/WHIP (`getstream ingress`) and whether viewers watch WebRTC vs HLS (`LivestreamPlayer`).

## 3. Scale, Chat & Moderation
- **Participant counts:** Use `useParticipantCount()` (or server counts), never `useParticipants().length` (truncated at 250).
- **Side-by-side chat:** Must be a Stream Chat `livestream` channel (never Video custom events) with high-volume tuning (disable read events/typing/offline DB for large audiences).
- **Event readiness (unverified from code):** Flag device lock, thermal throttling, cellular handoff, and dry-run load testing for the pre-event checklist.
