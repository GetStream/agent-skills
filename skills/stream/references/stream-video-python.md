# Stream Video - Python (Server) Quick Reference

Uses the official multi-product generated SDK `getstream` (`Stream` / `AsyncStream`), covering Root, Video, Chat, Feeds, and Moderation.

## Install & Imports

```bash
pip install getstream  # or: uv add getstream
```

```python
import uuid
from getstream import AsyncStream, Stream, webhook
from getstream.models import (
    CallRequest, CallSettingsRequest, MemberRequest,
    RTMPBroadcastRequest, SortParamRequest, UserRequest,
)
```

## Client Init & User Token Generation

Reuse one client per process. Root ops sit on `client`; `client.video` is a **property** (no parentheses).

```python
# Reads STREAM_API_KEY and STREAM_API_SECRET automatically (or pass api_key=..., api_secret=..., timeout=3.0)
client = Stream()

# Async client for FastAPI / asyncio (use async with or await client.aclose())
async with AsyncStream() as async_client:
    await async_client.upsert_users(UserRequest(id="john", name="John"))

# User token with expiration in seconds (omitting expiration creates a non-expiring token; iat auto-set)
# Local JWT signing stays synchronous even on AsyncStream
token = client.create_token(user_id="john", expiration=3600)

# Call token scoped to specific call CIDs (grants call access without membership checks)
call_token = client.create_call_token(
    user_id="john", call_cids=["default:call-1", "livestream:call-2"], expiration=3600
)
```

## Creating & Managing Calls

Call members must be existing users (`upsert_users` accepts up to 100 per call). `client.video.call(type, id)` is a local handle (not awaited on `AsyncStream`).

```python
client.upsert_users(
    UserRequest(id="john", name="John", role="admin"),
    UserRequest(id="jane", name="Jane"),
)

# Create or upsert a call with members and custom data (use a fresh UUID per call)
call = client.video.call("default", str(uuid.uuid4()))
call.get_or_create(
    data=CallRequest(
        created_by_id="john",
        members=[MemberRequest(user_id="john", role="admin"), MemberRequest(user_id="jane")],
        custom={"topic": "sync"},
    ),
)

# Ring call: include caller in members; audio_call defaults to single_use lifecycle (video=False)
ring_call = client.video.call("audio_call", str(uuid.uuid4()))
ring_call.get_or_create(
    ring=True, video=False,
    data=CallRequest(created_by_id="john", members=[MemberRequest(user_id="john"), MemberRequest(user_id="jane")]),
)
# Ring existing call: ring_call.ring(members_ids=["jane"])

# Update call custom data / settings, update members, and end call for everyone
call.update(custom={"topic": "retro"})
call.update_call_members(update_members=[MemberRequest(user_id="sara", role="admin")], remove_members=["jane"])
call.end()

# Query calls with filter, sort, and cursor pagination (read payload under resp.data)
resp = client.video.query_calls(
    filter_conditions={"ongoing": {"$eq": True}},
    sort=[SortParamRequest(field="starts_at", direction=-1)],
    limit=10,
)
calls, next_cursor = resp.data.calls, resp.data.next
```

## Recording, Transcription & Livestreaming

Livestream calls (`"livestream"`, `"audio_room"`) start in backstage mode; viewers receive 403 until `go_live()` runs.

```python
# Recording (types: "composite", "individual", "raw"); default Stream storage retains for 2 weeks
call.start_recording("composite")
call.stop_recording("composite")
rec_resp = call.list_recordings()  # rec_resp.data.recordings[0].url

# Transcription and closed captions (JSONL transcript uploaded after stop/end)
call.start_transcription(language="en", enable_closed_captions=True)
call.stop_transcription(stop_closed_captions=True)

# Backstage go-live / stop-live, HLS, and RTMP egress
call.go_live(start_hls=True, start_recording=True)
call.stop_live()
call.start_hls_broadcasting()
call.start_rtmp_broadcasts(
    broadcasts=[RTMPBroadcastRequest(name="youtube", stream_url="rtmps://x.rtmps.youtube.com/live2", stream_key="stream_key")]
)
call.stop_rtmp_broadcast(name="youtube")

# Read HLS playlist URL or RTMP ingress address (use a user token as OBS stream key)
call_resp = call.get()
hls_url, rtmp_in = call_resp.data.call.egress.hls.playlist_url, call_resp.data.call.ingress.rtmp.address
```

## Webhooks

Verify `X-Signature` over raw body bytes (`request.body` in Django, `request.data` in Flask). `verify_and_parse_webhook` handles gzip decompression (up to 10 MiB) and constant-time HMAC verification automatically.

```python
# Raises InvalidWebhookError on signature mismatch, gzip failure, or invalid JSON
event = client.verify_and_parse_webhook(raw_body_bytes, signature)
# Stateless alternative: webhook.verify_and_parse_webhook(raw_body_bytes, signature, api_secret)
```

## Common Pitfalls

- **`client.video` is a property, not a method**: Calling `client.video()` raises `TypeError: 'VideoClient' object is not callable`.
- **Wrapped responses**: Read fields off `resp.data` (e.g. `resp.data.calls`, `resp.data.call.egress.hls.playlist_url`), never dict indexing.
- **Token `expiration` is seconds**: `create_token(..., expiration=3600)` takes a duration in seconds (omitting it creates a non-expiring token). Call tokens bypass membership checks and are not revoked when removing a member.
- **`lifecycle` setting gap**: The Python SDK models do not yet expose `lifecycle.mode = "single_use"` in `CallSettingsRequest`; use built-in `"audio_call"`/`"agent"` call types or set `lifecycle` via the REST API.
- **Ring calls & `httpx` logging**: Include the caller in `members` and use a fresh UUID per ring call. Set the `httpx` logger to `WARNING` because it logs full URLs containing `?api_key=...` at `INFO`.

## Deeper Docs

```bash
d=$(getstream docs video/api)  # $d/calls.md, $d/ring-calls.md, $d/call-lifecycle.md, $d/recording/, $d/transcribing/, $d/streaming/, $d/webhooks/events.md
p=$(getstream docs platform)   # $p/backend-sdks.md, $p/authentication.md, $p/users.md, $p/webhooks.md
```
