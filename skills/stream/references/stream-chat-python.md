# Stream Chat - Python (Server) Quick Reference

Uses the official multi-product generated SDK `getstream` (`Stream` / `AsyncStream`), replacing legacy `stream-chat` (`StreamChat` / `StreamChatAsync`).

## Install & Imports

```bash
pip install getstream  # or: uv add getstream
```

```python
from getstream import AsyncStream, Stream, webhook
from getstream.models import (
    ChannelInput, ChannelMemberRequest, MessageRequest,
    SortParamRequest, UpdateUserPartialRequest, UserRequest,
)
```

## Client Init & Token Generation

Reuse one client per process. Root ops live on `client`; product namespaces are **properties** (`client.chat`, `client.moderation`) with no parentheses.

```python
# Reads STREAM_API_KEY and STREAM_API_SECRET automatically (or pass api_key=..., api_secret=...)
client = Stream()

# Async client for FastAPI / asyncio (close via async with or await client.aclose())
async with AsyncStream() as async_client:
    await async_client.upsert_users(UserRequest(id="john", name="John"))

# User token with expiration in seconds (omitting expiration creates a non-expiring token)
# Local JWT signing: stays synchronous even on AsyncStream; iat is set automatically
token = client.create_token(user_id="john", expiration=3600)
```

## Users

Upsert up to 100 users per call. User roles can only be assigned server-side.

```python
# Upsert users (variadic convenience helper; generated client.update_users(users={...}) also exists)
client.upsert_users(UserRequest(id="john", name="John", role="admin", custom={"plan": "pro"}))

# Partial update (set / unset specific fields or revoke tokens)
client.update_users_partial(
    users=[UpdateUserPartialRequest(id="john", set={"role": "admin", "meta.tier": 2}, unset=["old_field"])],
)

# Soft delete (async, returns task_id; poll via client.wait_for_task(task_id)) and restore
del_resp = client.delete_users(user_ids=["john"])
client.restore_users(user_ids=["john"])
```

## Channels & Members

`client.chat.channel(type, id)` is a local handle (not awaited in async). For distinct channels without an ID, call `get_or_create_distinct_channel`.

```python
channel = client.chat.channel("messaging", "general")
channel.get_or_create(
    data=ChannelInput(
        created_by_id="john",
        members=[ChannelMemberRequest(user_id="john"), ChannelMemberRequest(user_id="jane")],
        custom={"name": "General"},
    ),
)

# Distinct channel (ID hashed from members)
client.chat.get_or_create_distinct_channel(
    type="messaging",
    data=ChannelInput(created_by_id="john", members=[ChannelMemberRequest(user_id="john")]),
)

# Add / remove members and moderators (up to 100 per call)
channel.update(add_members=[ChannelMemberRequest(user_id="thierry")])
channel.update(remove_members=["tommaso"], add_moderators=["thierry"], demote_moderators=["jane"])

# Query channels (flat kwargs; payload lives under resp.data)
resp = client.chat.query_channels(
    filter_conditions={"type": "messaging", "members": {"$in": ["john"]}},
    sort=[SortParamRequest(field="last_message_at", direction=-1)],
    limit=10,
)
channels = resp.data.channels
```

## Messages & Webhooks

Server-side `send_message` requires `user_id` on `MessageRequest`. Webhook verification handles gzip automatically when passed raw body bytes.

```python
# Send server message (set force_moderation=True on send_message to moderate)
send_resp = channel.send_message(
    MessageRequest(text="Hello, @jane!", user_id="john", mentioned_users=["jane"], custom={"priority": "high"}),
)
msg_id = send_resp.data.message.id

# Full update, partial update, delete (soft / hard), and undelete
client.chat.update_message(id=msg_id, message=MessageRequest(text="Edited", user_id="john"))
client.chat.update_message_partial(id=msg_id, set={"text": "Edited again"}, unset=["color"], user_id="john")
client.chat.delete_message(id=msg_id, hard=True)
client.chat.undelete_message(id=msg_id, undeleted_by="john")

# Verify and parse webhook (Django: request.body + request.META["HTTP_X_SIGNATURE"];
# Flask: request.data + request.headers["X-Signature"]). Raises InvalidWebhookError on failure.
event = client.verify_and_parse_webhook(raw_body_bytes, signature)
# Stateless helper: webhook.verify_and_parse_webhook(raw_body_bytes, signature, api_secret)
```

## Common Pitfalls

- **`client.chat` is a property, not a method**: Writing `client.chat()` raises `TypeError: 'ChatClient' object is not callable`.
- **Wrapped responses**: Read `resp.data.<field>`, not legacy dict indexing `resp["users"]`.
- **Token `expiration` is seconds**: Legacy `exp` took a Unix timestamp; `create_token(..., expiration=3600)` takes seconds (omitting it creates a non-expiring token).
- **Six `payload`-based queries**: `query_users`, `query_banned_users`, `query_future_channel_bans`, `query_members`, `query_message_flags`, and `search` take a single `payload` object; `query_channels` and `query_threads` take flat kwargs.
- **Reactions moved to `client.chat` & `httpx` logging**: `send_reaction`/`get_reactions`/`delete_reaction` live on `client.chat` (not the channel object). `httpx` logs full URLs including `?api_key=...` at `INFO` -- set its logger to `WARNING`.
- **Async client limits**: Keep `AsyncStream` in async apps, and note `async_client.feeds` raises `NotImplementedError`.

## Deeper Docs

```bash
d=$(getstream docs chat/python)  # $d/backend.md, $d/async.md, $d/creating-channels.md, $d/query-channels.md, $d/send-message.md
p=$(getstream docs platform)     # $p/authentication.md, $p/users.md, $p/webhooks.md
```
