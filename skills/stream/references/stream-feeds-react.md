# Stream Activity Feeds (v3) - React Quick Reference

Stream Activity Feeds **v3** headless React SDK (`@stream-io/feeds-react-sdk`) with reactive hooks and state stores. Do **not** use legacy v2 (`getstream`, `react-activity-feed`); Feeds v3 has no prebuilt UI components.

## Install & Setup

Supports React 17, 18, and 19. Browser-only (no SSR).

```bash
npm install @stream-io/feeds-react-sdk
```

Next.js: put Feeds hooks/components in `'use client'` modules (App Router) or load via `next/dynamic(..., { ssr: false })` (Pages Router).

## Client Init & Auth

Initialize once at the app shell with `useCreateFeedsClient` (Strict Mode safe; returns `undefined` while connecting and rethrows irrecoverable `connectUser` errors to an `ErrorBoundary`). Wrap your app in `<StreamFeeds>`.

```tsx
import { useCallback } from "react";
import { StreamFeeds, useCreateFeedsClient } from "@stream-io/feeds-react-sdk";

export function App({ apiKey, userId }: { apiKey: string; userId: string }) {
  const tokenProvider = useCallback(async () => {
    const res = await fetch("/api/stream-token");
    return (await res.json()).token as string;
  }, []);

  const client = useCreateFeedsClient({
    apiKey,
    userData: { id: userId, name: "John" },
    tokenOrProvider: tokenProvider,
    options: { timeout: 5000 },
  });

  if (!client) return <div>Connecting...</div>;
  return <StreamFeeds client={client}>{/* routes */}</StreamFeeds>;
}
```

Manual lifecycle / logout: `const client = new FeedsClient(apiKey); await client.connectUser({ id }, tokenOrProvider);` and `await client.disconnectUser();` on sign-out. Status hooks: `useClientConnectedUser()`, `useWsConnectionState()`.

## Feeds & Watching State

Built-in feed groups: `user`, `timeline`, `foryou`, `notification`, `story`, `stories`. Pass `watch: true` in `getOrCreate` for real-time WebSocket updates and post-reconnect auto-refetching.

```tsx
import { useEffect, useState } from "react";
import { Feed, StreamFeed, useFeedActivities, useFeedsClient } from "@stream-io/feeds-react-sdk";

export function Timeline({ userId }: { userId: string }) {
  const client = useFeedsClient();
  const [feed, setFeed] = useState<Feed>();

  useEffect(() => {
    if (!client) return;
    const f = client.feed("timeline", userId);
    f.getOrCreate({ limit: 20, watch: true }).then(() => setFeed(f));
    return () => { f.stopWatching(); };
  }, [client, userId]);

  if (!feed) return null;
  return <StreamFeed feed={feed}><ActivityList /></StreamFeed>;
}

function ActivityList() {
  const { activities, loadNextPage, is_loading, has_next_page } = useFeedActivities();
  return (
    <div>
      {activities?.map((a) => <p key={a.id}>{a.text}</p>)}
      {has_next_page && <button disabled={is_loading} onClick={() => loadNextPage()}>Load more</button>}
    </div>
  );
}
```

Other hooks: `useAggregatedActivities`, `useNotificationStatus`, `useFollowers`, `useFollowing`, `useOwnFollows`, `useOwnFollowings`, `useMembers`, `useOwnCapabilities`, `useStateStore(feed.state, stableSelector)`. Standalone activity: `const act = client.activityWithStateUpdates(id); await act.get({ comments: { limit: 10, depth: 2 } });` (call `act.dispose()` on unmount).

## Activities, Follows, Reactions & Comments

```tsx
// Add, partially update, or delete an activity
const userFeed = client.feed("user", userId);
const { activity } = await userFeed.addActivity({ type: "post", text: "Hello, Stream Feeds!" });
await client.updateActivityPartial({ id: activity.id, set: { text: "Edited" } });
await client.deleteActivity({ id: activity.id, hard_delete: false });

// Follow / unfollow through the timeline feed instance so feed hooks update
const timeline = client.feed("timeline", userId);
await timeline.follow("user:tom");
await timeline.unfollow("user:tom");
// Idempotent batch follow (also use to self-follow timeline:<me> -> user:<me>)
await client.getOrCreateFollows({
  follows: [{ source: `timeline:${userId}`, target: `user:${userId}` }],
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

// Query comments reactively: useActivityComments({ feed, activity }) -> { comments, loadNextPage }
// Or stateless:
const page = await client.getComments({ object_type: "activity", object_id: activity.id, limit: 10, sort: "best" });
```

## Common Pitfalls

- **Legacy v2 packages**: Do not install `getstream` or `react-activity-feed` for Feeds v3; v2 (`stream.connect`, `actor/verb/object`) is incompatible with `@stream-io/feeds-react-sdk`.
- **Empty `timeline` & self-follows**: `timeline:<me>` does not auto-follow `user:<me>`. Follow `user:<me>` via `getOrCreateFollows`, and call `timeline.follow()` (not `client.follow()`) so `useFollowing` / `useFeedActivities` update.
- **Unstable selectors & `tokenOrProvider`**: Define `useStateStore` selectors outside components or memoize them (flat, constant-key output) to avoid re-render loops; memoize `tokenOrProvider` in `useCreateFeedsClient` to avoid reconnect loops.
- **Missing `watch: true` & `onNewActivity` default**: Without `watch: true` on `getOrCreate`, state never receives live updates. On watched feeds, only the current user's new posts auto-insert unless you pass `onNewActivity` to `client.feed(group, id, { onNewActivity })`.
- **SSR & disconnect lifecycle**: Never run SDK hooks during SSR (`'use client'` or `{ ssr: false }`). Never call `client.disconnectUser()` in screen cleanup; disconnect only on sign-out, and call `act.dispose()` on `activityWithStateUpdates`.
- **Token security & activity size**: Mint user JWTs server-side (never ship the API secret). Activities are capped at 10KB (use Collections for larger payloads).

## Deeper Docs

```bash
d=$(getstream docs activity-feeds/react)
cat "$d/INDEX.md"
```
