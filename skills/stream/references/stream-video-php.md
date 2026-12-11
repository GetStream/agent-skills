# Stream Video - PHP (Server) Quick Reference

Uses the official multi-product generated Packagist package `getstream/getstream-php`. Note: `video/api/*.md` has no PHP tabs yet; `ClientBuilder`, `buildVideoClient()`, `createUserToken`, `updateUsers`, and `verifyAndParseWebhook` are verified from `platform/` and `stream-backend/references/php.md`, while `VideoClient` call methods follow the generated OpenAPI `camelCase` naming convention (confirm exact signatures in your installed `getstream/getstream-php` version).

## Install & Imports

```bash
composer require getstream/getstream-php
```

```php
use GetStream\ClientBuilder;
use GetStream\GeneratedModels as Models;
```

## Client Init & User Token Generation

`ClientBuilder` loads `STREAM_API_KEY` and `STREAM_API_SECRET` (plus `.env` in cwd unless `->skipEnvLoad()` is called). Product clients extend root `Client` (so `$video` also exposes `updateUsers`, `createUserToken`, and `verifyAndParseWebhook`).

```php
$video = (new ClientBuilder())
    ->apiKey(getenv('STREAM_API_KEY'))
    ->apiSecret(getenv('STREAM_API_SECRET'))
    ->skipEnvLoad()
    ->buildVideoClient();
// Or from env: $video = ClientBuilder::fromEnv()->buildVideoClient();

// User token: signature is createUserToken($userId, $claims = [], $expiration = null)
// Omitting expiration creates a non-expiring token; always pass named arguments!
$token = $video->createUserToken('john', expiration: 24 * 60 * 60);

// Call token scoped to call CIDs and optional role via $claims
$callToken = $video->createUserToken(
    'john',
    claims: ['call_cids' => ['default:call-1', 'livestream:call-2'], 'role' => 'admin'],
    expiration: 3600,
);
```

## Creating & Managing Calls

Request models take PHP 8 promoted named arguments (never associative arrays). Cast `?object` fields (`custom`, `filterConditions`) with `(object)`. Like `ChatClient`, `VideoClient` takes `($callType, $callId, $request)` as leading arguments (OpenAPI convention).

```php
// Upsert users first (call members must be existing users; up to 100 per call)
$video->updateUsers(new Models\UpdateUsersRequest(
    users: [
        'john' => new Models\UserRequest(id: 'john', name: 'John', role: 'admin'),
        'jane' => new Models\UserRequest(id: 'jane', name: 'Jane'),
    ],
));

// Get-or-create call with members and custom data (use a unique UUID per call)
$callId = bin2hex(random_bytes(16));
$video->getOrCreateCall('default', $callId, new Models\GetOrCreateCallRequest(
    data: new Models\CallRequest(
        createdByID: 'john',
        members: [new Models\MemberRequest(userID: 'john', role: 'admin'), new Models\MemberRequest(userID: 'jane')],
        custom: (object)['topic' => 'sync'],
    ),
));

// Ring call: include caller in members; audio_call defaults to single_use lifecycle (video: false)
$video->getOrCreateCall('audio_call', bin2hex(random_bytes(16)), new Models\GetOrCreateCallRequest(
    ring: true,
    video: false,
    data: new Models\CallRequest(
        createdByID: 'john',
        members: [new Models\MemberRequest(userID: 'john'), new Models\MemberRequest(userID: 'jane')],
    ),
));

// Update call, manage members, and end call (OpenAPI camelCase method names)
$video->updateCall('default', $callId, new Models\UpdateCallRequest(custom: (object)['topic' => 'retro']));
$video->updateCallMembers('default', $callId, new Models\UpdateCallMembersRequest(
    updateMembers: [new Models\MemberRequest(userID: 'sara', role: 'admin')],
    removeMembers: ['jane'],
));
$video->endCall('default', $callId, new Models\EndCallRequest());

// Query calls (read payload via ->getData(), never array brackets)
$qResp = $video->queryCalls(new Models\QueryCallsRequest(
    filterConditions: (object)['ongoing' => (object)['$eq' => true]],
    sort: [new Models\SortParamRequest(field: 'starts_at', direction: -1)],
    limit: 10,
));
$calls = $qResp->getData()->calls;
```

## Recording, Transcription & Livestreaming

Methods below follow the Video OpenAPI operation names in `camelCase` on `VideoClient` (confirm parameter order against your installed `VideoClient` class). Livestream calls start in backstage until `goLive()` runs.

```php
// Recording (recordingType: 'composite', 'individual', or 'raw')
$video->startRecording('default', $callId, 'composite', new Models\StartRecordingRequest());
$video->stopRecording('default', $callId, 'composite', new Models\StopRecordingRequest());
$recResp = $video->listRecordings('default', $callId);

// Transcription and closed captions
$video->startTranscription('default', $callId, new Models\StartTranscriptionRequest(language: 'en', enableClosedCaptions: true));
$video->stopTranscription('default', $callId, new Models\StopTranscriptionRequest(stopClosedCaptions: true));

// Backstage go-live / stop-live, HLS, and RTMP egress
$video->goLive('livestream', $liveId, new Models\GoLiveRequest(startHLS: true, startRecording: true));
$video->stopLive('livestream', $liveId, new Models\StopLiveRequest());
$video->startHLSBroadcasting('livestream', $liveId, new Models\StartHLSBroadcastingRequest());
$video->startRTMPBroadcasts('livestream', $liveId, new Models\StartRTMPBroadcastsRequest(
    broadcasts: [new Models\RTMPBroadcastRequest(name: 'youtube', streamUrl: 'rtmps://x.rtmps.youtube.com/live2', streamKey: 'stream_key')],
));
```

## Webhooks

Verify `X-Signature` over the raw request body string. `verifyAndParseWebhook` transparently gunzips compressed payloads (up to 10 MiB) and compares HMAC-SHA256 in constant time (`hash_equals`).

```php
// Throws InvalidWebhookException (e.g. InvalidWebhookException::SIGNATURE_MISMATCH)
$event = $video->verifyAndParseWebhook($rawBody, $signature);
// Stateless alternative: \GetStream\Webhook::verifyAndParseWebhook($rawBody, $signature, $apiSecret);
```

## Common Pitfalls

- **Named args & `(object)` casts**: Passing an associative array to a request model (`new UserRequest(['id' => 'a'])`) binds to the first param and fails; pass named arguments and cast `?object` fields (`custom`, `filterConditions`) with `(object)[...]`.
- **No array access on responses**: Read `$resp->getData()->calls`, never `$resp['calls']` (run PHPStan level 7+ to catch bracket access statically).
- **`createUserToken` argument order**: `$claims` is the 2nd param and `$expiration` is the 3rd -- always pass `expiration:` as a named argument. Note call tokens bypass membership checks.
- **`ID` vs `Ids` casing & `.env` auto-load**: Singular ID params use uppercase `ID` (`userID`, `createdByID`), while some plurals use `Ids` (`userIds`). `ClientBuilder` auto-loads `.env` unless `->skipEnvLoad()` is called.
- **Ring calls & backstage**: Include the caller in `members` and use a unique ID per ring call; `"livestream"`/`"audio_room"` calls reject non-host viewers with 403 until `goLive()` runs.

## Deeper Docs

```bash
d=$(getstream docs video/api)  # $d/calls.md, $d/ring-calls.md, $d/call-lifecycle.md, $d/recording/, $d/transcribing/, $d/streaming/, $d/webhooks/events.md
p=$(getstream docs platform)   # $p/backend-sdks.md, $p/authentication.md, $p/users.md, $p/webhooks.md
```
