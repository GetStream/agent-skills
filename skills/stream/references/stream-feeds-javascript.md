# Stream Activity Feeds (v3) - JavaScript Quick Reference

Stream Activity Feeds **v3** framework-agnostic JS/TS client SDK (`@stream-io/feeds-client`) with reactive `StateStore` subscriptions. Do **not** use legacy v2 (`getstream`); Feeds v3 is headless (no prebuilt UI).

## Install & Setup

```bash
npm install @stream-io/feeds-client
```

```ts
import { FeedsClient } from "@stream-io/feeds-client";
```

## Client Init & Auth

Create a `FeedsClient` with your API key and connect the user with a backend-minted JWT or async token provider.

```ts
const client = new FeedsClient("<API key>", { timeout: 5000 });

const tokenProvider = async () => {
  const res = await fetch("/api/stream-token");
  return (await res.json()).token as string;
};

await client.connectUser({ id: "john", name: "John" }, tokenProvider);

// Observe client connection state and unhandled errors
const unsubClient = client.state.subscribe((state) => {
  console.log(state.connected_user?.id, state.is_ws_connection_healthy);
});
client.on("errors.unhandled", (err) => console.error(err));

// On logout / app teardown:
unsubClient();
await client.disconnectUser();
```

## Feeds & Watching State

Built-in feed groups: `user`, `timeline`, `foryou`, `notification`, `story`, `stories`. Call `getOrCreate({ limit: 20, watch: true })` to load activities and subscribe to real-time WebSocket updates.

```ts
const feed = client.feed("timeline", "john");
await feed.getOrCreate({ limit: 20, watch: true });

// Read current snapshot synchronously
const { activities, is_loading_activities } = feed.state.getLatestValue();

// Subscribe to a narrow slice (or use feed.state.subscribe for full state)
const unsub = feed.state.subscribeWithSelector(
  (s) => ({ activities: s.activities, next: s.next }),
  (slice) => renderActivities(slice.activities ?? []),
);

// Pagination
if (feed.state.getLatestValue().next) {
  await feed.getNextPage();
}

// Raw WebSocket events on a feed (optional)
const unsubEvent = feed.on("feeds.activity.added", (e) => console.log(e.activity.id));

// Cleanup when leaving the view
unsub();
unsubEvent();
await feed.stopWatching();
```

`feed.state` also tracks `aggregated_activities`, `notification_status`, `followers`, `following`, `own_follows`, `members`, `pinned_activities`, and `own_capabilities`. For a standalone activity view, use `const act = client.activityWithStateUpdates(id); await act.get({ comments: { limit: 10, depth: 2 } });` and call `act.dispose()` on teardown.

## Activities, Follows, Reactions & Comments

```ts
// Add, partially update, or delete an activity
const userFeed = client.feed("user", "john");
const { activity } = await userFeed.addActivity({ type: "post", text: "Hello, Stream Feeds!" });
await client.updateActivityPartial({ id: activity.id, set: { text: "Edited" }, unset: ["custom.draft"] });
await client.deleteActivity({ id: activity.id, hard_delete: false });

// Follow / unfollow feeds (prefer idempotent getOrCreateFollows for retries/setup)
const timeline = client.feed("timeline", "john");
await timeline.follow("user:tom");
await timeline.unfollow("user:tom");
await client.getOrCreateFollows({
  follows: [
    { source: "timeline:john", target: "user:john" },
    { source: "timeline:john", target: "user:tom" },
  ],
});

// Reactions
await client.addActivityReaction({ activity_id: activity.id, type: "like", enforce_unique: true });
await client.deleteActivityReaction({ activity_id: activity.id, type: "like" });

// Comments and threaded replies
const { comment } = await client.addComment({
  object_id: activity.id,
  object_type: "activity",
  comment: "Great post!",
});
await client.addComment({ parent_id: comment.id, comment: "Agreed!" });

// Stateful comment pagination (stored in feed.state.getLatestValue().comments_by_entity_id)
await feed.loadNextPageActivityComments(activity, { limit: 20, sort: "best" });
await feed.loadNextPageCommentReplies(comment, { limit: 10 });

// Stateless comment query
const { comments, next } = await client.getComments({
  object_type: "activity",
  object_id: activity.id,
  limit: 20,
  depth: 2,
  sort: "best",
});
```

## Common Pitfalls

- **Legacy v2 `getstream` vs v3 `@stream-io/feeds-client`**: v2 (`stream.connect`, `actor`/`verb`/`object`) is maintenance-only and incompatible with v3 (`FeedsClient`, `type`/`text`).
- **Missing `watch: true` & leaked listeners**: Without `watch: true` on `getOrCreate`, state never receives live updates or post-reconnect refetches. Always call `unsubscribe()`, `feed.stopWatching()`, and `act.dispose()` on teardown.
- **Empty `timeline` & duplicate `follow()` errors**: `timeline:<id>` does not auto-follow `user:<id>`. Plain `follow()` / `unfollow()` error on duplicates/missing pairs; use `getOrCreateFollows` / `getOrCreateUnfollows` for idempotent writes.
- **`onNewActivity` default on watched feeds**: Only the current user's new activities auto-insert at the top. Pass `{ onNewActivity }` to `client.feed(group, id, opts)` to insert others or show a "New posts" banner.
- **Full replace vs partial update**: `client.updateActivity` replaces the entire activity (clearing omitted fields); use `client.updateActivityPartial` with `set`/`unset` for partial edits.
- **Token security & activity size**: Mint user tokens server-side (never ship the API secret). Keep each activity payload under 10KB (use Collections for large objects).

## Deeper Docs

```bash
d=$(getstream docs activity-feeds/javascript)
cat "$d/INDEX.md"
# Note: activity-feeds/javascript is v3 (latest); activity-feeds/javascript/v2 is legacy v2.
```
