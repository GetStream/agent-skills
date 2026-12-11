# Stream Moderation - Ruby (Server) Quick Reference

Uses the official multi-product generated gem `getstream-ruby` (`require 'getstream_ruby'`) to run AI/blocklist content checks, manage the review queue, execute moderation actions, and verify moderation webhooks.

## Install & Imports

```bash
gem install getstream-ruby  # or in Gemfile: gem 'getstream-ruby'
```

```ruby
require 'getstream_ruby'

Models = GetStream::Generated::Models
```

## Client Init

Share one client per process. Moderation operations live on `client.moderation`; blocklists and webhook verification live on `client`; shared root ops (`get_task`, `block_users`) live on `client.common`.

```ruby
# Explicit credentials (or GetStreamRuby.manual(api_key: ..., api_secret: ...))
client = GetStreamRuby::Client.new(api_key: ENV.fetch('STREAM_API_KEY'), api_secret: ENV.fetch('STREAM_API_SECRET'))
# Or load STREAM_API_KEY and STREAM_API_SECRET (+ .env) automatically:
client = GetStreamRuby.env
mod = client.moderation
```

## Checking & Flagging Content

`check` evaluates text, images (max 30), videos, and audio (max 10) against a policy (`config_key`) and returns `recommended_action` (`keep`, `flag`, `remove`, `shadow`, `bounce`, `mask`). Media checks may finish async (`status == 'partial'` with `task_id`). `flag` queues messages, users, activities, calls, or custom entities for review.

```ruby
# Synchronous / async AI & blocklist check
check_resp = mod.check(Models::CheckRequest.new(
  entity_type: 'post',
  entity_id: 'post-123',
  entity_creator_id: 'user-456',
  moderation_payload: Models::ModerationPayload.new(
    texts: ['Suspicious post text'],
    images: ['https://example.com/photo.jpg'],
    videos: ['https://example.com/clip.mp4']
  ),
  config_key: 'my_config'
))
action = check_resp.recommended_action # "keep", "flag", "remove", "shadow", "bounce"
task = client.common.get_task(check_resp.task_id) if check_resp.status == 'partial' && check_resp.task_id

# Flag a chat message, user ("stream:user"), activity ("stream:feeds:v2:activity"), or call ("stream:v1:call")
flag_resp = mod.flag(Models::FlagRequest.new(
  entity_type: 'stream:chat:v1:message',
  entity_id: message_id,
  entity_creator_id: 'author-1',
  reason: 'spam',
  custom: { 'user_comment' => 'Repeated links' },
  user_id: moderator_id # required server-side
))
item_id = flag_resp.item_id
```

## Review Queue & Moderation Actions

Query flagged items via `query_review_queue` (sort on `created_at`; paginate with `next`) and apply moderator decisions via `submit_action`, or call direct `ban`/`unban` and `mute`/`unmute` (`timeout` is in minutes).

```ruby
# Query unreviewed queue items (read fields via attribute access, never Hash brackets)
q_resp = mod.query_review_queue(Models::QueryReviewQueueRequest.new(
  filter: { 'entity_type' => 'stream:chat:v1:message', 'reviewed' => false },
  sort: [Models::SortParam.new(field: 'created_at', direction: -1)],
  limit: 20
))
items = q_resp.items

# submit_action: mark_reviewed, delete_message, ban, restore (replaces deprecated unblock), shadow_block, custom
mod.submit_action(Models::SubmitActionRequest.new(
  action_type: 'mark_reviewed', item_id: item_id, user_id: moderator_id,
  mark_reviewed: Models::MarkReviewedRequestPayload.new(reason: 'Context checked')
))
mod.submit_action(Models::SubmitActionRequest.new(action_type: 'delete_message', item_id: item_id, user_id: moderator_id))
mod.submit_action(Models::SubmitActionRequest.new(
  action_type: 'restore', item_id: item_id, user_id: moderator_id,
  restore: Models::RestoreActionRequestPayload.new(reason: 'False positive', decision_reason: 'Restored')
))
mod.submit_action(Models::SubmitActionRequest.new(
  action_type: 'ban', item_id: item_id, user_id: moderator_id,
  ban: Models::BanActionRequestPayload.new(reason: 'Harassment', timeout: 1440, channel_cid: 'messaging:general')
))

# Direct ban / unban (omit channel_cid for app-wide; shadow: true for shadow ban) & mute / unmute
mod.ban(Models::BanRequest.new(target_user_id: 'u1', banned_by_id: moderator_id, reason: 'Spam', timeout: 1440, shadow: true))
mod.unban(Models::UnbanRequest.new(target_user_id: 'u1', created_by: moderator_id))
mod.mute(Models::MuteRequest.new(target_ids: ['u1'], user_id: moderator_id, timeout: 60))
mod.unmute(Models::UnmuteRequest.new(target_ids: ['u1'], user_id: moderator_id))
```

## Policies, Blocklists & Webhooks

Blocklist CRUD (`create_block_list`, `update_block_list`, `list_block_lists`, `get_block_list`, `delete_block_list`) lives on `client`; policies (`upsert_config`, `get_config`, `delete_config`, `query_moderation_configs`) live on `client.moderation`.

```ruby
# Create blocklist (word, domain, domain_allowlist, email, email_allowlist, regex) & attach to policy
client.create_block_list(Models::CreateBlockListRequest.new(name: 'profanity_custom', words: ['badword1', 'badword2'], type: 'word'))
mod.upsert_config(Models::UpsertConfigRequest.new(
  key: 'my_config',
  ai_text_config: Models::AITextConfig.new(rules: [
    { label: 'SPAM', action: 'flag' },
    { label: 'HATRED', severity_rules: [{ severity: 'low', action: 'flag' }, { severity: 'high', action: 'remove' }] }
  ]),
  block_list_config: Models::BlockListConfig.new(rules: [Models::BlockListRule.new(name: 'profanity_custom', action: 'remove')]),
  ai_image_config: Models::AIImageConfig.new(rules: [Models::AWSRekognitionRule.new(label: 'Non-Explicit Nudity', action: 'flag')])
))

# Verify and parse webhook (raw body string + X-Signature header). Raises StreamChat::Webhook::InvalidWebhookError.
# Events: review_queue_item.new/updated, moderation_check.completed, moderation_rule.triggered, moderation.custom_action
event = client.verify_and_parse_webhook(raw_body, signature)
# Stateless: StreamChat::Webhook.verify_and_parse_webhook(raw_body, signature, api_secret)
```

## Common Pitfalls

- **Four mismatched spellings & response access**: Gem is `getstream-ruby`, require is `getstream_ruby`, client is `GetStreamRuby`, models live under `GetStream::Generated::Models`. Responses use `method_missing` and silently return `nil` for unknown fields or Hash brackets (`resp['items']` -> `nil`); use attribute access (`resp.items`).
- **Namespace split (`moderation` vs `client` vs `common`)**: Moderation ops sit on `client.moderation`, blocklists sit on `client` (`client.create_block_list`), and `block_users` / `get_task` sit on `client.common`.
- **Timeout units & integer truncation**: `ban`/`mute` `timeout` are in **minutes** (Rule Builder `ban_options.duration` is seconds). Client HTTP timeout kwargs call `to_i` (`0.5` becomes `0`).
- **Standalone vs Stream content**: `delete_message`, `restore`, `mute`, and channel bans only apply to Stream Chat/Feeds/Video. For standalone content, submit `action_type: 'custom'` (set `CustomActionRequestPayload.new(id: '...')`), handle `moderation.custom_action`, then `mark_reviewed`.
- **Deprecated `unblock`, NLP labels & raw webhook body**: Use `restore` instead of deprecated `unblock`. `HARASSMENT` is not a valid NLP label -- use `HATRED`, `INSULT`, `SEXUAL_HARASSMENT`, or `MORAL_HARASSMENT`. Pass raw body bytes to `verify_and_parse_webhook` (gzip is handled automatically).

## Deeper Docs

```bash
d=$(getstream docs moderation/ruby)  # $d/content-moderation/check.md, flag-mute-ban.md, review-queue.md, actions.md, webhooks.md, $d/configuration/policies.md, filters.md
p=$(getstream docs platform)         # $p/webhooks.md, $p/async-operations.md, $p/backend-sdks.md
```
