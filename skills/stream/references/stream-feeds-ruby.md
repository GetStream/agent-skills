# Stream Activity Feeds (v3) - Ruby (Server) Quick Reference

Server-side Ruby quick reference for Stream Activity Feeds v3 via the unified `getstream-ruby` gem (Ruby 3.0+; replaces legacy v2 `stream-ruby`).

## Install & Imports

```bash
gem install getstream-ruby
```

```ruby
require 'getstream_ruby'
require 'jwt'

Models = GetStream::Generated::Models
```

## Client Init & User Token Generation

```ruby
# Explicit credentials (or GetStreamRuby.env for .env files, GetStreamRuby.env_vars for ENV)
client = GetStreamRuby.manual(
  api_key: ENV.fetch('STREAM_API_KEY'),
  api_secret: ENV.fetch('STREAM_API_SECRET')
)

# Mint a user JWT for client-side SDKs (jwt gem is a dependency of getstream-ruby)
token = JWT.encode(
  { user_id: 'john', iat: Time.now.to_i, exp: (Time.now + 3600).to_i },
  ENV.fetch('STREAM_API_SECRET'),
  'HS256'
)
```

## Feeds & Activities

```ruby
# Feed helper lives directly on client (client.feed), not client.feeds.feed
feed = client.feed('user', 'john')
first_page = feed.get_or_create_feed(
  Models::GetOrCreateFeedRequest.new(
    user_id: 'john',
    limit: 10,
    data: Models::FeedInput.new(name: "John's Feed", visibility: 'public')
  )
)
# Read attributes directly on response (no .data wrapper, no Hash [] brackets)
activities = first_page.activities
if first_page.next
  second_page = feed.get_or_create_feed(
    Models::GetOrCreateFeedRequest.new(user_id: 'john', limit: 10, next: first_page.next)
  )
end

# Add an activity to one or more feeds (max 25 feeds per activity by default)
add_resp = client.feeds.add_activity(
  Models::AddActivityRequest.new(
    type: 'post',
    feeds: ['user:john'],
    text: 'Hello world',
    user_id: 'john',
    custom: { color: 'blue' }
  )
)
activity_id = add_resp.activity.id

# Search activities globally (for exploration, not regular feed reads)
query_resp = client.feeds.query_activities(
  Models::QueryActivitiesRequest.new(
    limit: 10,
    filter: { activity_type: 'post' },
    sort: [{ field: 'created_at', direction: -1 }]
  )
)

# Full replace (update_activity), partial patch (update_activity_partial), and delete
client.feeds.update_activity(activity_id, Models::UpdateActivityRequest.new(text: 'Replaced text', user_id: 'john'))
client.feeds.update_activity_partial(
  activity_id,
  Models::UpdateActivityPartialRequest.new(user_id: 'john', set: { text: 'Edited text' }, unset: ['custom.color'])
)
client.feeds.delete_activity(activity_id, false) # positional hard_delete
```

## Follows, Reactions & Comments

```ruby
# Follow and unfollow feeds (source follows target); use get_or_create_follows for idempotent batch
client.feeds.follow(Models::FollowRequest.new(source: 'timeline:john', target: 'user:tom'))
client.feeds.get_or_create_follows(
  Models::FollowBatchRequest.new(follows: [Models::FollowRequest.new(source: 'timeline:john', target: 'user:tom')])
)
client.feeds.unfollow('timeline:john', 'user:tom')

# Query follow relationships with cursor pagination
follows_resp = client.feeds.query_follows(
  Models::QueryFollowsRequest.new(filter: { source_feed: 'timeline:john' }, limit: 20)
)
follows = follows_resp.follows

# Reactions use AddReactionRequest for activities; delete_activity_reaction takes positional args
client.feeds.add_activity_reaction(
  activity_id,
  Models::AddReactionRequest.new(type: 'like', user_id: 'john', enforce_unique: true, custom: { emoji: 'heart' })
)
client.feeds.delete_activity_reaction(activity_id, 'like', nil, 'john')

# CRITICAL: AddCommentRequest uses _object_id (leading underscore avoids Ruby's Object#object_id)
comment_resp = client.feeds.add_comment(
  Models::AddCommentRequest.new(
    comment: 'Great post!', _object_id: activity_id, object_type: 'activity', user_id: 'john'
  )
)
# get_comments uses positional args: (object_id, object_type, depth, sort, ..., limit)
comments_resp = client.feeds.get_comments(
  activity_id, 'activity', nil, 'best', nil, nil, nil, nil, nil, 10
)
comments = comments_resp.comments
```

## Common Pitfalls

- **Four distinct spellings & legacy v2**: Gem is `getstream-ruby` (not legacy v2 `stream-ruby`), require is `'getstream_ruby'`, entry point is `GetStreamRuby`, models live in `GetStream::Generated::Models`. Root ops (like `get_task`) live on `client.common`, while feed handles use `client.feed(group, id)`.
- **`_object_id:` leading underscore on comments**: `AddCommentRequest` requires `_object_id:` (not `object_id:`) so it does not collide with Ruby's `BasicObject#object_id`.
- **Positional args on query/delete endpoints**: Generated methods like `delete_activity(id, hard_delete)`, `delete_activity_reaction(id, type, create_notification, user_id)`, `get_comments(...)`, and `delete_feed(group, id, hard_delete)` take positional arguments, not keyword arguments.
- **No `.data` wrapper & no Hash brackets**: Responses expose fields directly as methods (`resp.activities`, `resp.activity.id`). Bracket access (`resp['activities']`) returns `nil` silently.
- **Server-side `user_id` & non-user feeds**: Server-side reads/writes require `user_id`. Non-user feed IDs (e.g. `stock:apple`) fail on `add_activity` unless created via `get_or_create_feed` first or `create_system_feeds: true` is set.
- **Full replace vs partial update, feed groups & pagination**: `update_activity` replaces all mutable fields (use `update_activity_partial` to patch). Built-in groups are `user`, `timeline`, `foryou`, `notification`, `story`, `stories`; custom groups (`create_feed_group`, max 100) take up to 30s to propagate. Paginate with `next` / `prev` cursors (not v2 `id_lt`).

## Deeper Docs

```bash
d=$(getstream docs activity-feeds/ruby)  # $d/feeds.md, $d/activities.md, $d/follows.md, $d/reactions.md, $d/comments.md, $d/feed-groups.md
p=$(getstream docs platform)             # $p/authentication.md, $p/users.md, $p/webhooks.md
```
