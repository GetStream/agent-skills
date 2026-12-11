# Stream Activity Feeds (v3) - Node.js / TypeScript (Server) Quick Reference

Server-side Node.js quick reference for Stream Activity Feeds v3 via the unified `@stream-io/node-sdk` (`client.feeds`; replaces legacy v2 `getstream`, distinct from client-side `@stream-io/feeds-client`).

## Install & Imports

```bash
npm install @stream-io/node-sdk
```

```ts
import { StreamClient } from "@stream-io/node-sdk";
```

## Client Init & User Token Generation

```ts
// Reads STREAM_API_KEY and STREAM_API_SECRET (default HTTP timeout: 3000ms)
const client = new StreamClient(
  process.env.STREAM_API_KEY!,
  process.env.STREAM_API_SECRET!,
  // Optional: { timeout: 5000 }
);

// Mint a user JWT for client-side SDKs (defaults to 1 hour if validity_in_seconds is omitted)
const token = client.generateUserToken({
  user_id: "john",
  validity_in_seconds: 24 * 60 * 60,
});
```

## Feeds & Activities

```ts
// Create or fetch a feed (user_id is required server-side; auto-creates user if missing)
const feed = client.feeds.feed("user", "john"); // feed.feed === "user:john"
const firstPage = await feed.getOrCreate({
  user_id: "john",
  limit: 10,
  data: { name: "John's Feed", visibility: "public" },
});
// Responses are flat objects (no .data wrapper); paginate with next from the previous response
const activities = firstPage.activities;
if (firstPage.next) {
  const secondPage = await feed.getOrCreate({
    user_id: "john",
    limit: 10,
    next: firstPage.next,
  });
}

// Add an activity to one or more feeds (max 25 feeds per activity by default)
const { activity } = await client.feeds.addActivity({
  feeds: ["user:john"],
  type: "post",
  text: "Hello world",
  user_id: "john",
  custom: { color: "blue" },
});

// Search activities globally (for exploration, not regular feed reads)
const queried = await client.feeds.queryActivities({
  filter: { activity_type: "post" },
  sort: [{ field: "created_at", direction: -1 }],
  limit: 10,
});

// Full replace (updateActivity), partial patch (updateActivityPartial), and soft/hard delete
await client.feeds.updateActivity({ id: activity.id, text: "Replaced text", user_id: "john" });
await client.feeds.updateActivityPartial({
  id: activity.id,
  set: { text: "Edited text" },
  unset: ["custom.color"],
  user_id: "john",
});
await client.feeds.deleteActivity({ id: activity.id, hard_delete: false });
```

## Follows, Reactions & Comments

```ts
// Follow and unfollow feeds (source follows target); prefer getOrCreateFollow/Unfollow for idempotency
await client.feeds.follow({ source: "timeline:john", target: "user:tom" });
const { follow, created } = await client.feeds.getOrCreateFollow({ source: "timeline:john", target: "user:tom" });
await client.feeds.unfollow({ source: "timeline:john", target: "user:tom" });

// Query follow relationships with cursor pagination
const { follows, next } = await client.feeds.queryFollows({
  filter: { source_feed: "timeline:john" },
  limit: 20,
});

// Reactions are keyed by (activity_id, type, user_id); set enforce_unique for one reaction per user
await client.feeds.addActivityReaction({
  activity_id: activity.id, type: "like", user_id: "john", enforce_unique: true, custom: { emoji: "heart" },
});
await client.feeds.deleteActivityReaction({ activity_id: activity.id, type: "like", user_id: "john" });

// Comments are first-class entities in v3 (pass parent_id to reply to an existing comment)
const { comment } = await client.feeds.addComment({
  object_id: activity.id,
  object_type: "activity",
  comment: "Great post!",
  user_id: "john",
});
const { comments } = await client.feeds.getComments({
  object_id: activity.id,
  object_type: "activity",
  limit: 10,
  sort: "best",
  depth: 3,
});
```

## Common Pitfalls

- **Three different JS packages**: Use `@stream-io/node-sdk` (`new StreamClient(key, secret)`) for v3 server code, NOT legacy v2 `getstream` (`stream.connect(...)`) and NOT client-side `@stream-io/feeds-client`.
- **1-hour default token TTL & flat responses**: `generateUserToken` defaults to 3600s when `validity_in_seconds` is omitted. API responses are flat objects (`res.activities`, `res.activity`), not wrapped in `.data`.
- **Server-side `user_id` & non-user feeds**: `getOrCreate`, `addActivity`, `addActivityReaction`, and `addComment` require `user_id` server-side. Non-user feed IDs (e.g. `stock:apple`) fail on `addActivity` unless created via `getOrCreate` first or `create_system_feeds: true` is passed.
- **Full replace vs partial update & attachments**: `updateActivity` replaces all mutable fields (use `updateActivityPartial` with `set`/`unset` to patch). When passing `attachments`, include `custom: {}` even if empty.
- **Feed groups & async deletes**: Built-in groups are `user`, `timeline`, `foryou`, `notification`, `story`, `stories`; custom groups (`createFeedGroup`, max 100) take up to 30s to propagate. `feed.delete()` is async and returns a `task_id`.
- **Cursor pagination & batch follows**: Paginate with `next` / `prev` cursors (not v2 `id_lt`). `follow` / `unfollow` error on duplicates or missing links; use `getOrCreateFollow` or batch `getOrCreateFollows` (max 100 pairs; >=10 runs async by default on newer apps).

## Deeper Docs

```bash
d=$(getstream docs activity-feeds/node)  # $d/feeds.md, $d/activities.md, $d/follows.md, $d/reactions.md, $d/comments.md, $d/feed-groups.md
p=$(getstream docs platform)             # $p/authentication.md, $p/users.md, $p/webhooks.md
```
