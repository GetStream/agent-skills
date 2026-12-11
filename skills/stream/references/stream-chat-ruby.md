# Stream Chat - Ruby (Server) Quick Reference

Uses the official multi-product generated gem `getstream-ruby` (`require 'getstream_ruby'`, replacing legacy `stream-chat-ruby`).

## Install & Imports

```bash
gem install getstream-ruby  # or in Gemfile: gem 'getstream-ruby'
```

```ruby
require 'getstream_ruby'
require 'jwt'

Models = GetStream::Generated::Models
```

## Client Init & Token Generation

Root ops live on `client.common` (not `client`). Product namespaces are `client.chat` and `client.moderation`.

```ruby
# Explicit credentials (or GetStreamRuby::Client.new(api_key: ..., api_secret: ...))
client = GetStreamRuby.manual(api_key: ENV.fetch('STREAM_API_KEY'), api_secret: ENV.fetch('STREAM_API_SECRET'))
# Or load STREAM_API_KEY and STREAM_API_SECRET (+ .env) automatically:
client = GetStreamRuby.env

# User token with TTL (include iat so token revocation works; HS256 with API secret)
token = JWT.encode({ user_id: 'john', iat: Time.now.to_i, exp: (Time.now + 3600).to_i }, ENV.fetch('STREAM_API_SECRET'), 'HS256')
```

## Users

Upsert up to 100 users per call via `client.common`. User roles can only be assigned server-side.

```ruby
# Upsert users (custom attributes live under `custom`)
client.common.update_users(
  Models::UpdateUsersRequest.new(
    users: { 'john' => Models::UserRequest.new(id: 'john', name: 'John', role: 'admin', custom: { 'plan' => 'pro' }) }
  )
)

# Partial update (set / unset specific fields or revoke tokens)
client.common.update_users_partial(
  Models::UpdateUsersPartialRequest.new(
    users: [Models::UpdateUserPartialRequest.new(id: 'john', set: { 'role' => 'admin', 'meta.tier' => 2 }, unset: ['old_field'])]
  )
)

# Soft delete (async, returns task_id) and restore
client.common.delete_users(Models::DeleteUsersRequest.new(user_ids: ['john']))
client.common.restore_users(Models::RestoreUsersRequest.new(user_ids: ['john']))
```

## Channels & Members

There is no channel object in `getstream-ruby`: every channel op lives on `client.chat` with `(channel_type, channel_id, request)` as leading arguments.

```ruby
# Get-or-create channel with members and custom data
client.chat.get_or_create_channel('messaging', 'general',
  Models::ChannelGetOrCreateRequest.new(
    data: Models::ChannelInput.new(
      created_by_id: 'john',
      members: [Models::ChannelMemberRequest.new(user_id: 'john'), Models::ChannelMemberRequest.new(user_id: 'jane')],
      custom: { 'name' => 'General' }
    )
  )
)

# Distinct channel (ID hashed from members)
client.chat.get_or_create_distinct_channel('messaging',
  Models::ChannelGetOrCreateRequest.new(
    data: Models::ChannelInput.new(created_by_id: 'john', members: [Models::ChannelMemberRequest.new(user_id: 'john')])
  )
)

# Add / remove members and moderators (up to 100 per call)
client.chat.update_channel('messaging', 'general',
  Models::UpdateChannelRequest.new(
    add_members: [Models::ChannelMemberRequest.new(user_id: 'thierry')],
    remove_members: ['tommaso'], add_moderators: ['thierry']
  )
)

# Query channels (read fields via attribute access, never Hash brackets)
resp = client.chat.query_channels(
  Models::QueryChannelsRequest.new(
    filter_conditions: { 'type' => 'messaging', 'members' => { '$in' => ['john'] } },
    sort: [Models::SortParamRequest.new(field: 'last_message_at', direction: -1)],
    limit: 10
  )
)
channels = resp.channels
```

## Messages & Webhooks

Server-side `send_message` requires `user_id` on `MessageRequest`. Webhook verification handles gzip automatically when passed the raw request body string.

```ruby
# Send server message (set force_moderation: true on SendMessageRequest to moderate)
send_resp = client.chat.send_message('messaging', 'general',
  Models::SendMessageRequest.new(
    message: Models::MessageRequest.new(
      text: 'Hello, @jane!', user_id: 'john', mentioned_users: ['jane'], custom: { 'priority' => 'high' }
    )
  )
)
msg_id = send_resp.message.id

# Full update, partial update, delete (positional args!), and undelete
client.chat.update_message(msg_id, Models::UpdateMessageRequest.new(message: Models::MessageRequest.new(text: 'Edited', user_id: 'john')))
client.chat.update_message_partial(msg_id, Models::UpdateMessagePartialRequest.new(set: { 'text' => 'Edited again' }, unset: ['color'], user_id: 'john'))
client.chat.delete_message(msg_id, true) # positional: (id, hard = nil, deleted_by = nil, delete_for_me = nil)
client.chat.undelete_message(msg_id, Models::UndeleteMessageRequest.new(undeleted_by: 'john'))

# Verify and parse webhook (raw body string + X-Signature header). Raises StreamChat::Webhook::InvalidWebhookError.
event = client.verify_and_parse_webhook(raw_body, signature)
# Stateless helper: StreamChat::Webhook.verify_and_parse_webhook(raw_body, signature, api_secret)
```

## Common Pitfalls

- **Four mismatched spellings**: Gem is `getstream-ruby`, require is `getstream_ruby`, client is `GetStreamRuby`, and models live under `GetStream::Generated::Models` (alias `Models` at top of file).
- **Positional args, not keywords, on generated methods**: Calling `delete_message(id, hard: true)` silently binds `{ hard: true }` as the positional `hard` argument with no error -- always pass positional arguments matching the method signature.
- **Responses swallow unknown fields & bracket access**: `StreamResponse` uses `method_missing` and returns `nil` for unknown names and legacy Hash access (`resp['channels']` -> `nil`). Use attribute access (`resp.channels`) and verify field names.
- **Root ops live on `client.common` & no channel object**: Call `client.common.update_users(...)` (not `client.update_users`), and pass `(type, id)` to every `client.chat.*` channel call.
- **Fractional timeout truncation & JWT `iat`**: Client timeout kwargs (`timeout:`, `connect_timeout:`, `idle_timeout:`) call `to_i` (`0.5` becomes `0`). Always include `iat` in hand-signed JWTs so revocation works, and pass raw body bytes to `verify_and_parse_webhook`.

## Deeper Docs

```bash
d=$(getstream docs chat/ruby)  # $d/backend.md, $d/creating-channels.md, $d/query-channels.md, $d/send-message.md
p=$(getstream docs platform)   # $p/authentication.md, $p/users.md, $p/webhooks.md
```
