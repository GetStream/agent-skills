# Stream Video - .NET (Server) Quick Reference

Uses the official multi-product generated NuGet package `getstream-net` (namespace `GetStream`). Note: `video/api/*.md` has no C# tabs yet; `ClientBuilder`, `BuildVideoClient()`, `CreateUserToken`, `UpdateUsersAsync`, and `VerifyAndParseWebhook` are verified from `platform/` and `stream-backend/references/net.md`, while `VideoClient` call methods follow the generated OpenAPI `PascalCaseAsync` naming convention (confirm exact signatures against your installed `getstream-net` version).

## Install & Imports

```bash
dotnet add package getstream-net
```

```csharp
using GetStream;
using GetStream.Models;
```

## Client Init & User Token Generation

`StreamClient` (Root) has no `.Video` property. Build `StreamClient` and `VideoClient` from the same `ClientBuilder` so they share one configured HTTP transport.

```csharp
// Reads STREAM_API_KEY and STREAM_API_SECRET (+ .env in cwd unless .SkipEnvLoad() is called)
var builder = new ClientBuilder().ApiKey(apiKey).ApiSecret(apiSecret).SkipEnvLoad();

var client = builder.Build();             // Root: users, tokens, app, tasks, webhooks
var video  = builder.BuildVideoClient();  // Video: calls, call types, egress, recordings

// User token with TimeSpan duration (defaults to 1 hour if omitted; iat auto-set)
var token = client.CreateUserToken("john", expiration: TimeSpan.FromHours(24));
// Call tokens (with call_cids / role claims): sign an HS256 JWT with user_id, call_cids, iat, exp
// if your installed getstream-net version does not expose a dedicated CreateCallToken overload.
```

## Creating & Managing Calls

Every generated operation is async (`*Async`) and returns `Task<StreamResponse<T>>` with nullable `.Data`. Like `ChatClient`, `VideoClient` has no separate `Call` wrapper object: pass `(callType, callId, request)` as leading arguments (OpenAPI convention).

```csharp
// Upsert users first (call members must be existing users; up to 100 per call)
await client.UpdateUsersAsync(new UpdateUsersRequest
{
    Users = new Dictionary<string, UserRequest>
    {
        ["john"] = new() { ID = "john", Name = "John", Role = "admin" },
        ["jane"] = new() { ID = "jane", Name = "Jane" },
    },
});

// Get-or-create call with members and custom data (use a fresh GUID per call)
var callId = Guid.NewGuid().ToString();
await video.GetOrCreateCallAsync("default", callId, new GetOrCreateCallRequest
{
    Data = new CallRequest
    {
        CreatedByID = "john",
        Members = new List<MemberRequest> { new() { UserID = "john", Role = "admin" }, new() { UserID = "jane" } },
        Custom = new Dictionary<string, object> { ["topic"] = "sync" },
    },
});

// Ring call: include caller in Members; audio_call defaults to single_use lifecycle (Video = false)
await video.GetOrCreateCallAsync("audio_call", Guid.NewGuid().ToString(), new GetOrCreateCallRequest
{
    Ring = true, Video = false,
    Data = new CallRequest { CreatedByID = "john", Members = new List<MemberRequest> { new() { UserID = "john" }, new() { UserID = "jane" } } },
});

// Update call, manage members, and end call for everyone (OpenAPI PascalCaseAsync names)
await video.UpdateCallAsync("default", callId, new UpdateCallRequest { Custom = new Dictionary<string, object> { ["topic"] = "retro" } });
await video.UpdateCallMembersAsync("default", callId, new UpdateCallMembersRequest
{
    UpdateMembers = new List<MemberRequest> { new() { UserID = "sara", Role = "admin" } },
    RemoveMembers = new List<string> { "jane" },
});
await video.EndCallAsync("default", callId, new EndCallRequest());

// Query calls with filter, sort, and cursor pagination
var qResp = await video.QueryCallsAsync(new QueryCallsRequest
{
    FilterConditions = new Dictionary<string, object> { ["ongoing"] = new Dictionary<string, object> { ["$eq"] = true } },
    Sort = new List<SortParamRequest> { new() { Field = "starts_at", Direction = -1 } },
    Limit = 10,
});
var calls = qResp.Data?.Calls;
```

## Recording, Transcription & Livestreaming

Methods below follow the Video OpenAPI operation names with `Async` suffix on `VideoClient` (confirm parameter types in your installed `getstream-net` build). Livestream calls start in backstage until `GoLiveAsync` runs.

```csharp
// Recording (recordingType: "composite", "individual", or "raw")
await video.StartRecordingAsync("default", callId, "composite", new StartRecordingRequest());
await video.StopRecordingAsync("default", callId, "composite", new StopRecordingRequest());
var recResp = await video.ListRecordingsAsync("default", callId);

// Transcription and closed captions
await video.StartTranscriptionAsync("default", callId, new StartTranscriptionRequest { Language = "en", EnableClosedCaptions = true });
await video.StopTranscriptionAsync("default", callId, new StopTranscriptionRequest { StopClosedCaptions = true });

// Backstage go-live / stop-live, HLS, and RTMP egress
await video.GoLiveAsync("livestream", liveId, new GoLiveRequest { StartHLS = true, StartRecording = true });
await video.StopLiveAsync("livestream", liveId, new StopLiveRequest());
await video.StartHLSBroadcastingAsync("livestream", liveId, new StartHLSBroadcastingRequest());
await video.StartRTMPBroadcastsAsync("livestream", liveId, new StartRTMPBroadcastsRequest
{
    Broadcasts = new List<RTMPBroadcastRequest> { new() { Name = "youtube", StreamUrl = "rtmps://x.rtmps.youtube.com/live2", StreamKey = "stream_key" } },
});
```

## Webhooks

Verify `X-Signature` over raw `byte[]` body bytes. `VerifyAndParseWebhook` transparently gunzips compressed payloads (up to 10 MiB) and compares HMAC-SHA256 in constant time (`CryptographicOperations.FixedTimeEquals`).

```csharp
// Throws StreamInvalidWebhookException (e.g. SignatureMismatch, GzipDecompressionFailed)
var ev = client.VerifyAndParseWebhook(rawBodyBytes, signature);
// Stateless alternative: GetStream.Webhook.VerifyAndParseWebhook(rawBodyBytes, signature, apiSecret);
```

## Common Pitfalls

- **Separate group clients & no `Call` object**: `StreamClient` has no `.Video` property; hold `StreamClient` and `VideoClient` separately (built from the same `ClientBuilder`) and pass `(callType, callId)` to every call operation.
- **Nullable `StreamResponse<T>.Data`**: Check `resp.Data` for null under nullable reference types (`CS8602`), and always `await` every `*Async` call.
- **`object request` query methods**: Generated methods typed `MethodAsync(..., object request = null)` lowercase property names (not `snake_case`) and silently drop multi-word or dictionary properties; pass exact lowercase wire names in anonymous objects.
- **Auto `.env` load & default value types**: `ClientBuilder` reads `.env` from cwd unless `.SkipEnvLoad()` is called. Non-nullable `int`/`bool` properties on request models serialize their defaults when unset.
- **Ring calls & token TTL**: Include the caller in `Members` and use a new GUID per ring call (re-calling `GetOrCreateCallAsync` on an ended `single_use` call fails with 400). `CreateUserToken` takes `TimeSpan?` and defaults to 1 hour.

## Deeper Docs

```bash
d=$(getstream docs video/api)  # $d/calls.md, $d/ring-calls.md, $d/call-lifecycle.md, $d/recording/, $d/transcribing/, $d/streaming/, $d/webhooks/events.md
p=$(getstream docs platform)   # $p/backend-sdks.md, $p/authentication.md, $p/users.md, $p/webhooks.md
```
