# Stream Activity Feeds (v3) - React Native Quick Reference

Stream Activity Feeds **v3** headless React Native SDK (`@stream-io/feeds-react-native-sdk`) with hooks and reactive state stores. Do **not** use legacy v2 (`getstream`, `react-native-activity-feed`) or web `@stream-io/feeds-react-sdk`.

## Install & Setup

Supports React >= 17, React Native >= 0.73, Expo >= 51. `@react-native-community/netinfo` is a **mandatory peer dependency**.

```bash
# Bare React Native
npm install @stream-io/feeds-react-native-sdk @react-native-community/netinfo
# Expo
npx expo install @stream-io/feeds-react-native-sdk @react-native-community/netinfo
```

## Client Init & Auth

Create the client once at the app root above your navigator with `useCreateFeedsClient` (returns `undefined` while connecting; rethrows irrecoverable errors to an error boundary). Wrap your app in `<StreamFeeds>`.

```tsx
import { useCallback } from "react";
import { Text } from "react-native";
import { StreamFeeds, useCreateFeedsClient } from "@stream-io/feeds-react-native-sdk";

export function App({ apiKey, userId }: { apiKey: string; userId: string }) {
  const tokenProvider = useCallback(async () => {
    const res = await fetch("https://api.example.com/stream-token");
    return (await res.json()).token as string;
  }, []);

  const client = useCreateFeedsClient({
    apiKey,
    userData: { id: userId, name: "John" },
    tokenOrProvider: tokenProvider,
    options: { timeout: 5000 },
  });

  if (!client) return <Text>Connecting...</Text>;
  return <StreamFeeds client={client}>{/* Navigator */}</StreamFeeds>;
}
```

Manual lifecycle / logout: `new FeedsClient(apiKey)` -> `await client.connectUser({ id }, tokenOrProvider)`. Register native FCM/APNs tokens (not Expo push tokens) via `await client.createDevice({ id: token, push_provider: "firebase" })`; on logout call `await client.deleteDevice({ id: token })` before `await client.disconnectUser()`.

## Feeds & Watching State

Built-in feed groups: `user`, `timeline`, `foryou`, `notification`, `story`, `stories`. Call `getOrCreate({ limit: 20, watch: true })` and drive a `FlatList` from `useFeedActivities`.

```tsx
import { useEffect, useState } from "react";
import { FlatList, Text } from "react-native";
import { Feed, StreamFeed, useFeedActivities, useFeedsClient } from "@stream-io/feeds-react-native-sdk";

export function TimelineScreen({ userId }: { userId: string }) {
  const client = useFeedsClient();
  const [feed, setFeed] = useState<Feed>();

  useEffect(() => {
    if (!client) return;
    const f = client.feed("timeline", userId);
    f.getOrCreate({ limit: 20, watch: true }).then(() => setFeed(f));
    return () => { f.stopWatching(); };
  }, [client, userId]);

  if (!feed) return null;
  return <StreamFeed feed={feed}><TimelineList /></StreamFeed>;
}

function TimelineList() {
  const { activities, loadNextPage, is_loading, has_next_page } = useFeedActivities();
  return (
    <FlatList
      data={activities ?? []}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => <Text>{item.text}</Text>}
      onEndReached={() => { if (has_next_page && !is_loading) loadNextPage(); }}
      onEndReachedThreshold={0.4}
    />
  );
}
```

Additional hooks: `useAggregatedActivities`, `useNotificationStatus`, `useFollowers`, `useFollowing`, `useOwnFollows`, `useOwnCapabilities`, `useClientConnectedUser`, `useWsConnectionState`, `useStateStore(feed.state, stableSelector)`.

## Activities, Follows, Reactions & Comments

```tsx
// Add, partially update, or delete an activity
const userFeed = client.feed("user", userId);
const { activity } = await userFeed.addActivity({ type: "post", text: "Hello from RN!" });
await client.updateActivityPartial({ id: activity.id, set: { text: "Updated" } });
await client.deleteActivity({ id: activity.id, hard_delete: false });

// Follow / unfollow through the timeline feed instance so hooks update
const timeline = client.feed("timeline", userId);
await timeline.follow("user:tom");
await timeline.unfollow("user:tom");
await client.getOrCreateFollows({
  follows: [{ source: `timeline:${userId}`, target: `user:${userId}` }],
});

// Reactions
await client.addActivityReaction({ activity_id: activity.id, type: "like", enforce_unique: true });
await client.deleteActivityReaction({ activity_id: activity.id, type: "like" });

// Comments and replies
const { comment } = await client.addComment({
  object_id: activity.id,
  object_type: "activity",
  comment: "Great post!",
});
await client.addComment({ parent_id: comment.id, comment: "Thanks!" });

// Detail screen outside a feed: request comments in get() and call dispose() on unmount
const act = client.activityWithStateUpdates(activity.id);
await act.get({ comments: { limit: 10, depth: 2 } });
// Wrap in <StreamActivityWithStateUpdates activityWithStateUpdates={act}>
// Read comments with useActivityComments({ activity: act.state.getLatestValue().activity })
// Cleanup: act.dispose();
```

## Common Pitfalls

- **Wrong package or missing `netinfo`**: Always import from `@stream-io/feeds-react-native-sdk` (never web `@stream-io/feeds-react-sdk` or legacy v2 `getstream`/`react-native-activity-feed`) and install `@react-native-community/netinfo`.
- **Empty `timeline` / `foryou` feeds**: `timeline:<me>` does not auto-follow `user:<me>` (use `getOrCreateFollows` to self-follow), and call `timeline.follow()` rather than `client.follow()` so feed hooks stay reactive. `foryou` stays empty until `activity_selectors` are configured server-side.
- **One-off queries vs watched state**: Pass `watch: true` to `getOrCreate` and render from `useFeedActivities`, not `queryActivities` (one-off results never update). Gate `FlatList` `onEndReached` with `has_next_page && !is_loading`.
- **`activityWithStateUpdates` comments & leaks**: Calling `act.get()` without `{ comments: { limit, depth } }` leaves `useActivityComments` empty; always call `act.dispose()` on screen unmount.
- **Navigation params & client lifecycle**: Pass IDs (`activity.id`, feed group/id) in navigation params, never `Feed` or activity objects. Never call `client.disconnectUser()` in screen cleanup; disconnect only on logout.
- **Token & push security**: Mint user tokens on your backend (never bundle the API secret). Pass native FCM/APNs tokens to `createDevice()`, not Expo push tokens.

## Deeper Docs

```bash
d=$(getstream docs activity-feeds/react-native)
cat "$d/INDEX.md"
```
