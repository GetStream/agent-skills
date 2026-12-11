# Stream Video - Ruby (Server) Quick Reference

Uses the official multi-product generated gem `getstream-ruby` (`require 'getstream_ruby'`). Note: `video/api/*.md` has no Ruby tabs yet; `GetStreamRuby`, `client.common`, `client.video`, JWT signing, and `verify_and_parse_webhook` are verified from `platform/` and `stream-backend/references/ruby.md`, while `client.video.*` methods follow generated OpenAPI `snake_case` conventions (confirm exact positional signatures in your installed gem).

## Install & Imports

```bash
gem install getstream-ruby  # or in Gemfile: gem 'getstream-ruby'
```

```ruby
require 'getstream_ruby'
require 'jwt'
require 'securerandom'

Models = GetStream::Generated::Models
```

## Client Init & User Token Generation

Root ops sit on `client.common` (not `client`). Video ops sit on `client.video`.

```ruby
# Explicit credentials (or GetStreamRuby::Client.new(api_key: ..., api_secret: ...))
client = GetStreamRuby.manual(api_key: ENV.fetch('STREAM_API_KEY'), api_secret: ENV.fetch('STREAM_API_SECRET'))
# Or load STREAM_API_KEY and STREAM_API_SECRET (+ .env) automatically:
client = GetStreamRuby.env

# User token with TTL (include iat so token revocation works; HS256 with API secret)
now = Time.now.to_i
token = JWT.encode({ user_id: 'john', iat: now, exp: now + 3600 }, ENV.fetch('STREAM_API_SECRET'), 'HS256')

# Call token scoped to call CIDs and optional role (bypasses call membership checks)
call_token = JWT.encode(
  { user_id: 'john', call_cids: ['default:call-1', 'livestream:call-2'], role: 'admin', iat: now, exp: now + 3600 },
  ENV.fetch('STREAM_API_SECRET'),
  'HS256'
)
```

## Creating & Managing Calls

There is no separate `Call` wrapper object in `getstream-ruby`: pass `(call_type, call_id, request)` as leading **positional** arguments on `client.video` (OpenAPI convention).

```ruby
# Upsert users first via client.common (call members must be existing users; up to 100 per call)
client.common.update_users(Models::UpdateUsersRequest.new(users: {
  'john' => Models::UserRequest.new(id: 'john', name: 'John', role: 'admin'),
  'jane' => Models::UserRequest.new(id: 'jane', name: 'Jane')
}))

# Get-or-create call with members and custom data (use a unique UUID per call)
call_id = SecureRandom.uuid
client.video.get_or_create_call('default', call_id, Models::GetOrCreateCallRequest.new(
  data: Models::CallRequest.new(
    created_by_id: 'john',
    members: [Models::MemberRequest.new(user_id: 'john', role: 'admin'), Models::MemberRequest.new(user_id: 'jane')],
    custom: { 'topic' => 'sync' }
  )
))

# Ring call: include caller in members; audio_call defaults to single_use lifecycle (video: false)
client.video.get_or_create_call('audio_call', SecureRandom.uuid, Models::GetOrCreateCallRequest.new(
  ring: true, video: false,
  data: Models::CallRequest.new(
    created_by_id: 'john',
    members: [Models::MemberRequest.new(user_id: 'john'), Models::MemberRequest.new(user_id: 'jane')]
  )
))

# Update call, manage members, and end call (OpenAPI snake_case names, positional args)
client.video.update_call('default', call_id, Models::UpdateCallRequest.new(custom: { 'topic' => 'retro' }))
client.video.update_call_members('default', call_id, Models::UpdateCallMembersRequest.new(
  update_members: [Models::MemberRequest.new(user_id: 'sara', role: 'admin')], remove_members: ['jane']
))
client.video.end_call('default', call_id, Models::EndCallRequest.new)

# Query calls (read fields via attribute access, never Hash brackets)
q_resp = client.video.query_calls(Models::QueryCallsRequest.new(
  filter_conditions: { 'ongoing' => { '$eq' => true } },
  sort: [Models::SortParamRequest.new(field: 'starts_at', direction: -1)],
  limit: 10
))
calls = q_resp.calls
```

## Recording, Transcription & Livestreaming

Methods below follow the Video OpenAPI operation names in `snake_case` on `client.video` (confirm exact positional parameter lists in your installed gem). Livestream calls start in backstage until `go_live` runs.

```ruby
# Recording (recording_type: 'composite', 'individual', or 'raw')
client.video.start_recording('default', call_id, 'composite', Models::StartRecordingRequest.new)
client.video.stop_recording('default', call_id, 'composite', Models::StopRecordingRequest.new)
rec_resp = client.video.list_recordings('default', call_id)

# Transcription and closed captions
client.video.start_transcription('default', call_id, Models::StartTranscriptionRequest.new(language: 'en', enable_closed_captions: true))
client.video.stop_transcription('default', call_id, Models::StopTranscriptionRequest.new(stop_closed_captions: true))

# Backstage go-live / stop-live, HLS, and RTMP egress
client.video.go_live('livestream', live_id, Models::GoLiveRequest.new(start_hls: true, start_recording: true))
client.video.stop_live('livestream', live_id, Models::StopLiveRequest.new)
client.video.start_hls_broadcasting('livestream', live_id, Models::StartHLSBroadcastingRequest.new)
client.video.start_rtmp_broadcasts('livestream', live_id,
  Models::StartRTMPBroadcastsRequest.new(
    broadcasts: [Models::RTMPBroadcastRequest.new(name: 'youtube', stream_url: 'rtmps://x.rtmps.youtube.com/live2', stream_key: 'stream_key')]
  )
)
```

## Webhooks

Verify `X-Signature` over the raw request body string. `verify_and_parse_webhook` transparently gunzips compressed payloads (up to 10 MiB) and compares HMAC-SHA256 in constant time (`OpenSSL.fixed_length_secure_compare`).

```ruby
# Raises StreamChat::Webhook::InvalidWebhookError on mismatch or malformed payload
event = client.verify_and_parse_webhook(raw_body, signature)
# Stateless alternative: StreamChat::Webhook.verify_and_parse_webhook(raw_body, signature, api_secret)
```

## Common Pitfalls

- **Four mismatched spellings**: Gem is `getstream-ruby`, require is `getstream_ruby`, client is `GetStreamRuby`, and models live under `GetStream::Generated::Models` (alias `Models` once at the top).
- **Positional args on generated methods**: Generated SDK methods take positional args, not keywords; passing keyword args silently binds a Hash into the first optional positional parameter.
- **Responses swallow unknown fields & bracket reads**: `StreamResponse` uses `method_missing` and returns `nil` for unknown attributes and Hash brackets (`resp['calls']` -> `nil`). Always use attribute access (`resp.calls`).
- **Root ops live on `client.common`**: Call `client.common.update_users(...)` (not `client.update_users`), and pass `(call_type, call_id)` to every `client.video.*` call method.
- **Fractional timeouts & JWT `iat`**: Timeout options truncate via `to_i` (`0.5` becomes `0`). Always include `iat` in hand-signed JWTs so token revocation works, and use `instance_double` (not plain `double`) in RSpec.

## Deeper Docs

```bash
d=$(getstream docs video/api)  # $d/calls.md, $d/ring-calls.md, $d/call-lifecycle.md, $d/recording/, $d/transcribing/, $d/streaming/, $d/webhooks/events.md
p=$(getstream docs platform)   # $p/backend-sdks.md, $p/authentication.md, $p/users.md, $p/webhooks.md
```
