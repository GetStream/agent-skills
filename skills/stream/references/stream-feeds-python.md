# Stream Activity Feeds (v3) - Python (Server) Quick Reference

Server-side Python quick reference for Stream Activity Feeds v3 via the unified `getstream` SDK (`client.feeds`; replaces legacy v2 `stream-python`).

## Install & Imports

```bash
pip install getstream
```

```python
from getstream import Stream
from getstream.models import FeedInput
```

## Client Init & User Token Generation

```python
# Reads STREAM_API_KEY and STREAM_API_SECRET from env (or pass api_key=..., api_secret=...)
client = Stream()
# Equivalent explicit env helper: client = Stream.from_env()

# Mint a user JWT for client-side SDKs (expiration in seconds; omit for non-expiring; iat auto-set)
token = client.create_token(user_id="john", expiration=3600)
```

## Feeds & Activities

```python
# client.feeds is a property (no parentheses); responses wrap payloads in resp.data
feed = client.feeds.feed("user", "john")  # feed.get_feed_identifier() -> "user:john"

# Create or fetch a feed (user_id is required server-side; auto-creates user if missing)
first_page = feed.get_or_create(
    user_id="john",
    limit=10,
    data=FeedInput(name="John's Feed", visibility="public"),
)
activities = first_page.data.activities
if first_page.data.next:
    second_page = feed.get_or_create(
        user_id="john",
        limit=10,
        next=first_page.data.next,
    )

# Add an activity to one or more feeds (max 25 feeds per activity by default)
add_resp = client.feeds.add_activity(
    type="post",
    feeds=["user:john"],
    text="Hello world",
    user_id="john",
    custom={"color": "blue"},
)
activity_id = add_resp.data.activity.id

# Search activities globally (for exploration, not regular feed reads)
query_resp = client.feeds.query_activities(
    limit=10,
    filter={"activity_type": "post"},
    sort=[{"field": "created_at", "direction": -1}],
)
matched = query_resp.data.activities

# Full replace (update_activity), partial patch (update_activity_partial), and soft/hard delete
client.feeds.update_activity(activity_id, text="Replaced text", user_id="john")
client.feeds.update_activity_partial(
    activity_id,
    user_id="john",
    set={"text": "Edited text"},
    unset=["custom.color"],
)
client.feeds.delete_activity(activity_id, hard_delete=False)
```

## Follows, Reactions & Comments

```python
# Follow and unfollow feeds (source follows target); unfollow takes positional (source, target)
client.feeds.follow(source="timeline:john", target="user:tom")
client.feeds.get_or_create_follows(
    follows=[{"source": "timeline:john", "target": "user:tom"}],
    _async=False,  # note leading underscore on _async
)
client.feeds.unfollow("timeline:john", "user:tom")

# Query follow relationships with cursor pagination
follows_resp = client.feeds.query_follows(
    limit=20,
    filter={"source_feed": "timeline:john"},
)
follows = follows_resp.data.follows

# Reactions are keyed by (activity_id, type, user_id); set enforce_unique for one reaction per user
client.feeds.add_activity_reaction(
    activity_id,
    type="like",
    user_id="john",
    enforce_unique=True,
    custom={"emoji": "heart"},
)
client.feeds.delete_activity_reaction(
    activity_id=activity_id,
    type="like",
    user_id="john",
)

# Comments are first-class entities in v3 (pass parent_id to reply to an existing comment)
comment_resp = client.feeds.add_comment(
    comment="Great post!",
    object_id=activity_id,
    object_type="activity",
    user_id="john",
)
comments_resp = client.feeds.get_comments(
    object_id=activity_id,
    object_type="activity",
    limit=10,
    sort="best",
)
comments = comments_resp.data.comments
```

## Common Pitfalls

- **Unified v3 SDK vs legacy v2 & AsyncStream**: Install `getstream` (`from getstream import Stream`), not legacy v2 `stream-python`. `client.feeds` is a property (no parentheses), and `AsyncStream().feeds` raises `NotImplementedError` -- use sync `Stream()` for Feeds.
- **Response wrapper**: Every API call returns a `StreamResponse`; read fields off `resp.data.*` (e.g. `resp.data.activities`, `resp.data.activity.id`), not directly on `resp`.
- **Server-side `user_id` & non-user feeds**: `get_or_create`, `add_activity`, `add_activity_reaction`, and `add_comment` require `user_id` server-side. Non-user feed IDs (e.g. `stock:apple`) fail on `add_activity` unless created via `get_or_create` first or `create_system_feeds=True` is set.
- **Full replace vs partial update & `_async` keyword**: `update_activity` replaces all mutable fields (use `update_activity_partial` with `set`/`unset`). Batch follow/unfollow takes `_async=` (leading underscore to avoid Python's `async` keyword).
- **Feed groups & async deletes**: Built-in groups are `user`, `timeline`, `foryou`, `notification`, `story`, `stories`; custom groups (`create_feed_group`, max 100) take up to 30s to propagate. `feed.delete(hard_delete=...)` is async and returns `resp.data.task_id`.
- **Cursor pagination & httpx log leaks**: Paginate with `next` / `prev` cursors (not v2 `id_lt`). `httpx` logs `?api_key=...` at INFO level; set `logging.getLogger("httpx").setLevel(logging.WARNING)` in production.

## Deeper Docs

```bash
d=$(getstream docs activity-feeds/python)  # $d/feeds.md, $d/activities.md, $d/follows.md, $d/reactions.md, $d/comments.md, $d/feed-groups.md
p=$(getstream docs platform)               # $p/authentication.md, $p/users.md, $p/webhooks.md
```
