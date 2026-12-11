# Stream Video - Go (Server) Quick Reference

Uses the official multi-product generated SDK `github.com/GetStream/getstream-go/v8` (one shared client covers Root, Video, Chat, Feeds, and Moderation).

## Install & Imports

```bash
go get github.com/GetStream/getstream-go/v8
```

```go
import (
	"context"
	"errors"
	"time"
	"github.com/GetStream/getstream-go/v8"
	"github.com/google/uuid"
)
```

## Client Init & User Token Generation

Reuse one `*getstream.Stream` client per process. Root ops sit directly on `client`; Video ops live under `client.Video()`.

```go
client, err := getstream.NewClient(apiKey, apiSecret, getstream.WithTimeout(10*time.Second))
// Or read STREAM_API_KEY + STREAM_API_SECRET (+ STREAM_BASE_URL, STREAM_HTTP_TIMEOUT):
client, err := getstream.NewClientFromEnvVars()

// User token with TTL duration (omitting WithExpiration creates a non-expiring token; iat auto-set)
token, err := client.CreateToken("john", getstream.WithExpiration(24*time.Hour))

// Call token scoped to specific call CIDs (grants call access without membership; not revocable per call)
claims := getstream.Claims{CallCIDs: []string{"default:call-1", "livestream:call-2"}}
callToken, err := client.CreateToken("john", getstream.WithClaims(claims), getstream.WithExpiration(time.Hour))
```

## Creating & Managing Calls

Call members must be existing users (`UpdateUsers` upserts up to 100 per call). `client.Video().Call(type, id)` is a local handle (no network call).

```go
ctx := context.Background()
_, err := client.UpdateUsers(ctx, &getstream.UpdateUsersRequest{
	Users: map[string]getstream.UserRequest{
		"john": {ID: "john", Name: getstream.PtrTo("John"), Role: getstream.PtrTo("admin")},
		"jane": {ID: "jane", Name: getstream.PtrTo("Jane")},
	},
})

// Get-or-create call with members and custom data (use a unique UUID per call)
call := client.Video().Call("default", uuid.NewString())
_, err = call.GetOrCreate(ctx, &getstream.GetOrCreateCallRequest{
	Data: &getstream.CallRequest{
		CreatedByID: getstream.PtrTo("john"),
		Members:     []getstream.MemberRequest{{UserID: "john", Role: getstream.PtrTo("admin")}, {UserID: "jane"}},
		Custom:      map[string]any{"topic": "sync"},
	},
})

// Ring call: include caller in Members; audio_call defaults to single_use lifecycle (video: false)
ringCall := client.Video().Call("audio_call", uuid.NewString())
_, err = ringCall.GetOrCreate(ctx, &getstream.GetOrCreateCallRequest{
	Ring: getstream.PtrTo(true), Video: getstream.PtrTo(false),
	Data: &getstream.CallRequest{CreatedByID: getstream.PtrTo("john"), Members: []getstream.MemberRequest{{UserID: "john"}, {UserID: "jane"}}},
})
// Ring existing call: ringCall.Ring(ctx, &getstream.RingCallRequest{MembersIds: &[]string{"jane"}})

// Update call, update members, and end call for everyone
_, err = call.Update(ctx, &getstream.UpdateCallRequest{Custom: getstream.PtrTo(map[string]any{"topic": "retro"})})
_, err = call.UpdateCallMembers(ctx, &getstream.UpdateCallMembersRequest{
	UpdateMembers: getstream.PtrTo([]getstream.MemberRequest{{UserID: "sara", Role: getstream.PtrTo("admin")}}),
	RemoveMembers: getstream.PtrTo([]string{"jane"}),
})
_, err = call.End(ctx, &getstream.EndCallRequest{})

// Query calls with filter, sort, and cursor pagination
qResp, err := client.Video().QueryCalls(ctx, &getstream.QueryCallsRequest{
	FilterConditions: &map[string]any{"ongoing": true},
	Sort:             []*getstream.SortParamRequest{{Field: getstream.PtrTo("starts_at"), Direction: getstream.PtrTo(-1)}},
	Limit:            getstream.PtrTo(10),
})
calls, nextCursor := qResp.Data.Calls, qResp.Data.Next
```

## Recording, Transcription & Livestreaming

Livestream calls (`"livestream"`, `"audio_room"`) start in backstage mode; viewers receive 403 until `GoLive` runs.

```go
// Recording (types: "composite", "individual", "raw"); files expire after 2 weeks on default storage
_, err = call.StartRecording(ctx, "composite", &getstream.StartRecordingRequest{})
_, err = call.StopRecording(ctx, "composite", &getstream.StopRecordingRequest{})
recResp, err := call.ListRecordings(ctx, &getstream.ListRecordingsRequest{}) // recResp.Data.Recordings[0].Url

// Transcription and closed captions (JSONL transcript uploaded after stop/end)
_, err = call.StartTranscription(ctx, &getstream.StartTranscriptionRequest{Language: getstream.PtrTo("en"), EnableClosedCaptions: getstream.PtrTo(true)})
_, err = call.StopTranscription(ctx, &getstream.StopTranscriptionRequest{StopClosedCaptions: getstream.PtrTo(true)})

// Backstage go-live / stop-live, HLS, and RTMP egress
_, err = call.GoLive(ctx, &getstream.GoLiveRequest{StartHLS: getstream.PtrTo(true), StartRecording: getstream.PtrTo(true)})
_, err = call.StopLive(ctx, &getstream.StopLiveRequest{})
_, err = call.StartHLSBroadcasting(ctx, &getstream.StartHLSBroadcastingRequest{})
_, err = call.StartRTMPBroadcasts(ctx, &getstream.StartRTMPBroadcastsRequest{
	Broadcasts: []getstream.RTMPBroadcastRequest{{Name: "youtube", StreamUrl: "rtmps://x.rtmps.youtube.com/live2", StreamKey: getstream.PtrTo("stream_key")}},
})
callResp, err := call.Get(ctx, &getstream.GetCallRequest{}) // HLS & RTMP ingress (OBS stream key = user token)
hlsURL, rtmpIn := callResp.Data.Call.Egress.Hls.PlaylistUrl, callResp.Data.Call.Ingress.Rtmp.Address
```

## Webhooks

Verify `X-Signature` in constant time over raw body bytes. `VerifyAndParseWebhookBytes` transparently gunzips compressed payloads (up to 10 MiB; enabled by default on new apps).

```go
event, err := client.VerifyAndParseWebhookBytes(rawBodyBytes, r.Header.Get("X-Signature"))
if errors.Is(err, getstream.ErrInvalidWebhook) {
	// err.Error() names the failure mode (e.g. "signature mismatch", "gzip decompression failed")
}
// Stateless alternative: getstream.VerifyAndParseWebhookBytes(rawBodyBytes, sig, apiSecret)
// Net/http convenience:  client.VerifyAndParseWebhook(r)
```

## Common Pitfalls

- **Constant-time webhook verification**: Use `VerifyAndParseWebhookBytes` or `getstream.VerifyWebhookSignature` (constant-time HMAC), never `client.VerifyWebhook` (uses `bytes.Equal`). Always pass raw unparsed bytes.
- **Wrapped `*StreamResponse[T]`**: Read fields off `resp.Data` (e.g. `qResp.Data.Calls`, `callResp.Data.Call`), not directly off `resp`.
- **Members must exist & include caller on ring**: Upsert users before adding them as call members, include the caller in `Members` when setting `Ring: getstream.PtrTo(true)`, and use a fresh UUID per ring call (never reuse a `single_use` ended call ID).
- **Call tokens bypass membership**: A call token lets its holder join listed `CallCIDs` even after removing them from call members; use user tokens + call membership when access must be revocable.
- **Token TTL vs non-expiring**: `CreateToken` takes a `time.Duration` via `getstream.WithExpiration(...)`; omitting it mints a non-expiring token.
- **Livestream backstage 403**: Calls of type `"livestream"` or `"audio_room"` start in backstage; only `join-backstage` roles can join before `GoLive`.

## Deeper Docs

```bash
d=$(getstream docs video/api)  # $d/calls.md, $d/ring-calls.md, $d/call-lifecycle.md, $d/recording/, $d/transcribing/, $d/streaming/, $d/webhooks/events.md
p=$(getstream docs platform)   # $p/backend-sdks.md, $p/authentication.md, $p/users.md, $p/webhooks.md
```
