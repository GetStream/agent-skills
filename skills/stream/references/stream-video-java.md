# Stream Video - Java (Server) Quick Reference

Uses the official multi-product generated SDK `io.getstream:stream-sdk-java` (client + builder API covering Root, Video, Chat, Feeds, and Moderation).

## Install & Imports

Published to the Stream Maven repository (`https://stream-io-repo.com`).

```kotlin
// Gradle (Maven: add <repository> https://stream-io-repo.com with the same GAV)
repositories { mavenCentral(); maven("https://stream-io-repo.com") }
dependencies { implementation("io.getstream:stream-sdk-java:11.0.0") }
```

```java
import io.getstream.models.*;
import io.getstream.services.Call;
import io.getstream.services.framework.StreamSDKClient;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.UUID;
```

## Client Init & User Token Generation

Reuse one `StreamSDKClient` per process. Root ops sit on `client`; Video ops live under `client.video()`.

```java
// Reads STREAM_API_KEY and STREAM_API_SECRET (+ STREAM_BASE_URL, STREAM_API_TIMEOUT)
var client = new StreamSDKClient(); // or new StreamSDKClient(apiKey, apiSecret)

// User token with validity in seconds (omitting validity creates a non-expiring token; iat backdated 5s)
String token = client.tokenBuilder().createToken("john", 24 * 60 * 60);

// Call token scoped to specific call CIDs (grants call access without membership checks)
String callToken = client.tokenBuilder().createCallToken(CallTokenClaims.builder()
    .userID("john")
    .callCIDs(List.of("default:call-1", "livestream:call-2"))
    .expiresAt(Instant.now().plus(24, ChronoUnit.HOURS))
    .build());
```

## Creating & Managing Calls

Calls on `client` and `client.video()` are **two-step** (return a lazy `StreamRequest<T>`: you must call `.execute()`, then `.getData()`). Calls on a `Call` handle (`client.video().call(type, id)` or `new Call(type, id, client.video())`) are **one-step** (already executed, no `.execute()`).

```java
// Upsert users first (two-step on client: call .execute())
client.updateUsers(UpdateUsersRequest.builder()
    .users(Map.of(
        "john", UserRequest.builder().id("john").name("John").role("admin").build(),
        "jane", UserRequest.builder().id("jane").name("Jane").build()))
    .build()).execute();

// Get-or-create call with members and custom data (one-step on Call handle)
var call = client.video().call("default", UUID.randomUUID().toString());
call.getOrCreate(GetOrCreateCallRequest.builder()
    .data(CallRequest.builder()
        .createdByID("john")
        .members(List.of(
            MemberRequest.builder().userID("john").role("admin").build(),
            MemberRequest.builder().userID("jane").build()))
        .custom(Map.of("topic", "sync"))
        .build())
    .build());

// Ring call: include caller in members; audio_call defaults to single_use lifecycle (video: false)
var ringCall = client.video().call("audio_call", UUID.randomUUID().toString());
ringCall.getOrCreate(GetOrCreateCallRequest.builder().ring(true).video(false)
    .data(CallRequest.builder().createdByID("john")
        .members(List.of(MemberRequest.builder().userID("john").build(), MemberRequest.builder().userID("jane").build()))
        .build()).build());

// Update call, update members, and end call (one-step on Call handle)
call.update(UpdateCallRequest.builder().custom(Map.of("topic", "retro")).build());
call.updateCallMembers(UpdateCallMembersRequest.builder()
    .updateMembers(List.of(MemberRequest.builder().userID("sara").role("admin").build()))
    .removeMembers(List.of("jane")).build());
call.end();

// Query calls (two-step on client.video(): call .execute())
var qResp = client.video().queryCalls(QueryCallsRequest.builder()
    .filterConditions(Map.of("ongoing", true))
    .sort(List.of(SortParamRequest.builder().field("starts_at").direction(-1).build()))
    .limit(10).build()).execute();
var calls = qResp.getData().getCalls(); // next page cursor: qResp.getData().getNext()
```

## Recording, Transcription & Livestreaming

Note: `video/api/recording/`, `transcribing/`, and `streaming/backstage.md` do not include Java tabs yet; the methods below follow the generated OpenAPI `camelCase` conventions on `Call` (verify whether a method returns `StreamResponse` one-step or `StreamRequest` needing `.execute()` in your installed version). Livestream calls start in backstage until `goLive` runs.

```java
// Recording (types: "composite", "individual", "raw") and listing
call.startRecording("composite", StartRecordingRequest.builder().build());
call.stopRecording("composite", StopRecordingRequest.builder().build());
var recResp = call.listRecordings();

// Transcription and closed captions
call.startTranscription(StartTranscriptionRequest.builder().language("en").enableClosedCaptions(true).build());
call.stopTranscription(StopTranscriptionRequest.builder().stopClosedCaptions(true).build());

// Backstage go-live / stop-live, HLS, RTMP egress, and SRT ingress (verified in streaming/srt.md)
call.goLive(GoLiveRequest.builder().startHLS(true).startRecording(true).build());
call.stopLive(StopLiveRequest.builder().build());
String srtAddress = call.createSRTCredentials("john").getAddress();
```

## Webhooks

Verify `X-Signature` over raw `byte[]` body bytes. `verifyAndParseWebhook` transparently gunzips compressed payloads (up to 10 MiB) and compares HMAC-SHA256 in constant time (`MessageDigest.isEqual`).

```java
// Throws io.getstream.Webhook.InvalidWebhookError (e.g. SIGNATURE_MISMATCH)
var event = client.verifyAndParseWebhook(rawBodyBytes, signature);
// Stateless alternative: io.getstream.Webhook.verifyAndParseWebhook(rawBodyBytes, signature, apiSecret);
```

## Common Pitfalls

- **Forgetting `.execute()`**: Calls on `client` and `client.video()` return a lazy `StreamRequest<T>` that compiles and silently sends nothing unless `.execute()` is called. Calls on a `Call` handle are one-step and already executed.
- **Builder field casing**: ID suffixes use uppercase `ID` (`.userID()`, `.createdByID()`), and query-parameter builder methods are Capitalized while body fields are `lowerCamelCase`.
- **Stream Maven repository**: Add `https://stream-io-repo.com` to Gradle/Maven repositories or `io.getstream:stream-sdk-java` will not resolve.
- **`lifecycle` setting gap**: The Java SDK does not yet expose `lifecycle.mode = "single_use"` in `CallSettingsRequest`; use built-in `"audio_call"`/`"agent"` call types or set `lifecycle` via the REST API.
- **No-request overloads & call tokens**: Avoid no-request overloads when passing options (they silently drop them). Call tokens bypass membership checks and are not revoked by removing a member.

## Deeper Docs

```bash
d=$(getstream docs video/api)  # $d/calls.md, $d/ring-calls.md, $d/call-lifecycle.md, $d/recording/, $d/transcribing/, $d/streaming/, $d/webhooks/events.md
p=$(getstream docs platform)   # $p/backend-sdks.md, $p/authentication.md, $p/users.md, $p/webhooks.md
```
