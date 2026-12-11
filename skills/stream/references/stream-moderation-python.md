# Stream Moderation - Python (Server) Quick Reference

Uses the official multi-product generated SDK `getstream` (`Stream` / `AsyncStream`) to run AI/blocklist content checks, manage the review queue, execute moderation actions, and verify moderation webhooks.

## Install & Imports

```bash
pip install getstream  # or: uv add getstream
```

```python
from getstream import AsyncStream, Stream, webhook
from getstream.models import (
    AIImageConfig, AWSRekognitionRule, BlockListConfig, BlockListRule, ModerationPayload,
)
```

## Client Init

Reuse one client per process. `client.moderation` is a **property** (no parentheses). Blocklists, tasks, `block_users`, and webhook verification live on root `client`.

```python
# Reads STREAM_API_KEY and STREAM_API_SECRET automatically (or pass api_key=..., api_secret=...)
client = Stream()
mod = client.moderation

# Async usage in FastAPI / asyncio:
# async with AsyncStream() as async_client: await async_client.moderation.check(...)
```

## Checking & Flagging Content

`check` evaluates text, images (max 30), videos, and audio (max 10) against a policy (`config_key`) and returns `recommended_action` (`keep`, `flag`, `remove`, `shadow`, `bounce`, `mask`). Media checks may finish async (`status == "partial"` with `task_id`). `flag` queues messages, users, activities, calls, or custom entities for review.

```python
# Synchronous / async AI & blocklist check
check_resp = mod.check(
    entity_type="post",
    entity_id="post-123",
    entity_creator_id="user-456",
    moderation_payload=ModerationPayload(
        texts=["Suspicious post text"],
        images=["https://example.com/photo.jpg"],
        videos=["https://example.com/clip.mp4"],
    ),
    config_key="my_config",
)
action = check_resp.data.recommended_action  # "keep", "flag", "remove", "shadow", "bounce"
if check_resp.data.status == "partial" and check_resp.data.task_id:
    task = client.wait_for_task(check_resp.data.task_id)

# Flag a chat message, user ("stream:user"), activity ("stream:feeds:v2:activity"), or call ("stream:v1:call")
flag_resp = mod.flag(
    entity_type="stream:chat:v1:message",
    entity_id=message_id,
    entity_creator_id="author-1",
    reason="spam",
    custom={"user_comment": "Repeated links"},
    user_id=moderator_id,  # required server-side
)
item_id = flag_resp.data.item_id
```

## Review Queue & Moderation Actions

Query flagged items via `query_review_queue` (sort on `created_at`; paginate with `next`) and apply moderator decisions via `submit_action`, or call direct `ban`/`unban` and `mute`/`unmute` (`timeout` is in minutes).

```python
# Query unreviewed queue items
q_resp = mod.query_review_queue(
    filter={"entity_type": "stream:chat:v1:message", "reviewed": False},
    sort=[{"field": "created_at", "direction": -1}],
    limit=20,
)
items = q_resp.data.items

# submit_action: mark_reviewed, delete_message, ban, restore (replaces deprecated unblock), shadow_block, custom
mod.submit_action(action_type="mark_reviewed", item_id=item_id, user_id=moderator_id, mark_reviewed={"reason": "Context checked"})
mod.submit_action(action_type="delete_message", item_id=item_id, user_id=moderator_id)
mod.submit_action(
    action_type="restore", item_id=item_id, user_id=moderator_id,
    restore={"reason": "False positive", "decision_reason": "Restored"},
)
mod.submit_action(
    action_type="ban", item_id=item_id, user_id=moderator_id,
    ban={"reason": "Harassment", "timeout": 1440, "channel_cid": "messaging:general", "channel_ban_only": True},
)

# Direct ban / unban (omit channel_cid for app-wide; shadow=True for shadow ban) & mute / unmute
mod.ban(target_user_id="u1", banned_by_id=moderator_id, reason="Spam", timeout=1440, shadow=True)
mod.unban(target_user_id="u1", created_by=moderator_id)
mod.mute(target_ids=["u1"], user_id=moderator_id, timeout=60)
mod.unmute(target_ids=["u1"], user_id=moderator_id)
```

## Policies, Blocklists & Webhooks

Blocklist CRUD (`create_block_list`, `update_block_list`, `list_block_lists`, `get_block_list`, `delete_block_list`) lives on root `client`; policies (`upsert_config`, `get_config`, `delete_config`, `query_moderation_configs`) live on `client.moderation`.

```python
# Create blocklist (type: word, domain, domain_allowlist, email, email_allowlist, regex) & attach to policy
client.create_block_list(name="profanity_custom", words=["badword1", "badword2"], type="word")
mod.upsert_config(
    key="my_config",
    ai_text_config={
        "rules": [
            {"label": "SPAM", "action": "flag"},
            {"label": "HATRED", "severity_rules": [{"severity": "low", "action": "flag"}, {"severity": "high", "action": "remove"}]},
        ],
    },
    block_list_config=BlockListConfig(rules=[BlockListRule(name="profanity_custom", action="remove")]),
    ai_image_config=AIImageConfig(rules=[AWSRekognitionRule(label="Non-Explicit Nudity", action="flag")]),
)

# Verify and parse webhook (Django: request.body + request.META["HTTP_X_SIGNATURE"]; Flask: request.data + request.headers["X-Signature"])
# Events: review_queue_item.new/updated, moderation_check.completed, moderation_rule.triggered, moderation.custom_action
event = client.verify_and_parse_webhook(raw_body_bytes, signature)  # raises InvalidWebhookError
# Stateless: webhook.verify_and_parse_webhook(raw_body_bytes, signature, api_secret)
```

## Common Pitfalls

- **`client.moderation` is a property & wrapped responses**: Calling `client.moderation()` raises `TypeError`. Read payloads from `resp.data.<field>`, not dict indexing `resp["items"]`.
- **Root vs moderation methods**: `create_block_list`, `list_block_lists`, `block_users`, and `wait_for_task` sit on root `client`, not `client.moderation`.
- **Timeout units differ**: `ban` and `mute` `timeout` are in **minutes** (omitting means permanent), while Rule Builder `ban_options.duration` is in **seconds**.
- **Standalone vs Stream content**: `delete_message`, `restore`, `mute`, and channel bans only apply to Stream Chat/Feeds/Video. For standalone content, submit `action_type="custom"` (always set `custom={"id": "..."}`), handle `moderation.custom_action`, then `mark_reviewed`.
- **Deprecated `unblock`, NLP labels & raw webhook bytes**: Use `restore` instead of deprecated `unblock`. `HARASSMENT` is not a valid NLP label -- use `HATRED`, `INSULT`, `SEXUAL_HARASSMENT`, or `MORAL_HARASSMENT`. Pass raw bytes to `verify_and_parse_webhook` (gzip is handled automatically).

## Deeper Docs

```bash
d=$(getstream docs moderation/python)  # $d/content-moderation/check.md, flag-mute-ban.md, review-queue.md, actions.md, webhooks.md, $d/configuration/policies.md, filters.md
p=$(getstream docs platform)           # $p/webhooks.md, $p/async-operations.md, $p/backend-sdks.md
```
