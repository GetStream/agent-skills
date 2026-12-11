# Stream Video - Node.js (Server) Quick Reference

Uses the official multi-product generated SDK `@stream-io/node-sdk` (one `StreamClient` covers Root, Video, Chat, Feeds, and Moderation).

## Install & Imports

```bash
npm install @stream-io/node-sdk
```

```ts
import crypto from "crypto";
import { StreamClient, InvalidWebhookError, verifyAndParseWebhook } from "@stream-io/node-sdk";
```

## Client Init & User Token Generation

Reuse one `StreamClient` per process. Root ops sit on `client`; Video ops live under `client.video`.

```ts
const client = new StreamClient(process.env.STREAM_API_KEY!, process.env.STREAM_API_SECRET!, { timeout: 3000 });

// User token with validity in seconds (defaults to 1 hour if omitted; iat auto-set)
const token = client.generateUserToken({ user_id: "john", validity_in_seconds: 24 * 60 * 60 });

// Call token scoped to specific call CIDs with optional role (bypasses call membership checks)
const callToken = client.generateCallToken({
  user_id: "john", call_cids: ["default:call-1", "livestream:call-2"], role: "admin", validity_in_seconds: 3600,
});
```

## Creating & Managing Calls

Call members must be existing users (`upsertUsers` accepts up to 100 per call). `client.video.call(type, id)` is a local handle.

```ts
await client.upsertUsers([{ id: "john", name: "John", role: "admin" }, { id: "jane", name: "Jane" }]);

// Create or upsert a call with members and custom data (prefer a UUID per call)
const call = client.video.call("default", crypto.randomUUID());
await call.getOrCreate({
  data: {
    created_by_id: "john",
    members: [{ user_id: "john", role: "admin" }, { user_id: "jane" }],
    custom: { topic: "sync" },
  },
});

// Ring call: include caller in members; audio_call defaults to single_use lifecycle (video: false)
const ringCall = client.video.call("audio_call", crypto.randomUUID());
await ringCall.getOrCreate({
  ring: true, video: false,
  data: { created_by_id: "john", members: [{ user_id: "john" }, { user_id: "jane" }] },
});
// Ring existing call: await ringCall.ring({ members_ids: ["jane"] });

// Update call settings/custom data, manage members, and end call for everyone
await call.update({ custom: { topic: "retro" }, settings_override: { audio: { mic_default_on: true, default_device: "speaker" } } });
await call.updateCallMembers({ update_members: [{ user_id: "sara", role: "admin" }], remove_members: ["jane"] });
await call.end();

// Query calls with filter, sort, and cursor pagination (pass next for next page)
const { calls, next } = await client.video.queryCalls({
  filter_conditions: { ongoing: { $eq: true } },
  sort: [{ field: "starts_at", direction: -1 }],
  limit: 10,
});
```

## Recording, Transcription & Livestreaming

Livestream calls (`"livestream"`, `"audio_room"`) start in backstage mode; viewers receive 403 until `goLive()` runs.

```ts
// Recording (types: "composite" | "individual" | "raw"); default Stream storage retains for 2 weeks
await call.startRecording({ recording_type: "composite" });
await call.stopRecording({ recording_type: "composite" });
const { recordings } = await call.listRecordings(); // recordings[0].url

// Transcription and closed captions (JSONL transcript uploaded after stop/end)
await call.startTranscription({ language: "en", enable_closed_captions: true });
await call.stopTranscription({ stop_closed_captions: true });

// Backstage go-live / stop-live, HLS, and RTMP egress
await call.goLive({ start_hls: true, start_recording: true });
await call.stopLive();
await call.startHLSBroadcasting();
await call.startRTMPBroadcasts({
  broadcasts: [{ name: "youtube", stream_url: "rtmps://x.rtmps.youtube.com/live2", stream_key: "stream_key" }],
});
await call.stopRTMPBroadcast({ name: "youtube" });

// Read HLS playlist URL or RTMP ingress address (use a user token as OBS stream key)
const { call: callData } = await call.get();
const [hlsUrl, rtmpIn] = [callData.egress.hls?.playlist_url, callData.ingress.rtmp.address];
```

## Webhooks

Verify `X-Signature` over raw body bytes (`express.raw({ type: "application/json" })`). `verifyAndParseWebhook` handles gzip decompression (up to 10 MiB) and constant-time HMAC verification automatically.

```ts
try {
  const event = client.verifyAndParseWebhook(rawBody, req.headers["x-signature"] as string);
  // event.type (e.g. "call.ring_settled", "call.recording_ready", "call.ended")
} catch (err) {
  if (err instanceof InvalidWebhookError) {
    // err.message identifies failure mode (e.g. "signature mismatch")
  }
}
// Stateless alternative: verifyAndParseWebhook(rawBody, sig, process.env.STREAM_API_SECRET!);
```

## Common Pitfalls

- **Raw body bytes for webhooks**: Passing a parsed JSON object instead of a raw `Buffer`/string breaks HMAC verification.
- **Default 1-hour token TTL**: `generateUserToken` and `generateCallToken` default to 1 hour when neither `validity_in_seconds` nor `exp` is given.
- **Call tokens are not revocable per call**: Removing a member does not revoke a call token; block the user or revoke user tokens, or use user tokens + membership for revocable access.
- **Ring calls need unique IDs & caller in `members`**: Always generate a new UUID per ring call (re-calling `getOrCreate` on an ended `single_use` call fails with HTTP 400) and include `created_by_id` in `members`.
- **`single_use` lifecycle support**: Setting `settings_override.lifecycle.mode = "single_use"` requires `@stream-io/node-sdk` v0.8.14+ (built-in `audio_call` and `agent` types use it by default).
- **Backstage 403 for viewers**: `"livestream"` and `"audio_room"` calls reject non-host viewers with 403 until `call.goLive()` is called (or `join_ahead_time_seconds` is configured).

## Deeper Docs

```bash
d=$(getstream docs video/api)  # $d/calls.md, $d/ring-calls.md, $d/call-lifecycle.md, $d/recording/, $d/transcribing/, $d/streaming/, $d/webhooks/events.md
p=$(getstream docs platform)   # $p/backend-sdks.md, $p/authentication.md, $p/users.md, $p/webhooks.md
```
