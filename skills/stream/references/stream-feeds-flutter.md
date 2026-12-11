# Stream Activity Feeds (v3) - Flutter Quick Reference

Stream Activity Feeds **v3** Dart/Flutter SDK (`stream_feeds`, plural). Pure Dart headless client and reactive state layer (no prebuilt UI widgets); do **not** use deprecated v2 packages (`stream_feed`, `stream_feed_flutter_core`).

## Install & Setup

Requires Dart `^3.12.0` (Flutter 3.44+). Optional `flutter_state_notifier` for `StateNotifierBuilder`.

```bash
flutter pub add stream_feeds
# Optional, for StateNotifierBuilder:
flutter pub add flutter_state_notifier
```

```dart
import 'package:stream_feeds/stream_feeds.dart';
```

## Client Init & Auth

Initialize `StreamFeedsClient` once (before `runApp` or in an owned service) with a backend-minted token provider and call `connect()`. Unlike most SDK calls, `connect()` **throws** on failure.

```dart
final client = StreamFeedsClient(
  apiKey: const String.fromEnvironment('STREAM_API_KEY'),
  user: const User(id: 'john', name: 'John'),
  tokenProvider: TokenProvider.dynamic((userId) async {
    return UserToken(await fetchTokenFromBackend(userId));
  }),
);

try {
  await client.connect();
} on StreamFeedsException catch (e) {
  debugPrint('Connect failed: ${e.message}');
}
```

Static token: `TokenProvider.static(UserToken(jwt))`. Guest: `User.guest('john')` (read server-assigned `client.user.id` after `connect()`). Anonymous: `const User.anonymous()` (no WebSocket; pass `watch: false`). Cleanup: `await client.disconnect()` keeps the client reusable; `await client.dispose()` is **terminal** (use only on sign-out, never inside a widget's `dispose()`).

## Feeds & Watching State

Built-in feed groups: `user`, `timeline`, `foryou`, `notification`, `story`, `stories`. Every stateful object (`Feed`, `Activity`, `*List`) exposes three accessors: `state` (sync), `stream` (`Stream<T>` for `StreamBuilder`), and `notifier` (`StateNotifier<T>` for `StateNotifierBuilder`).

```dart
final feed = client.feedFromQuery(
  const FeedQuery(
    fid: FeedId.timeline('john'),
    activityLimit: 20,
    followingLimit: 100, // required to populate feed.state.following
    watch: true,
  ),
);

final result = await feed.getOrCreate(); // returns Result<FeedData>
if (result case Failure(:final error)) debugPrint('Load failed: $error');

// Observe in Flutter with StreamBuilder:
StreamBuilder<FeedState>(
  initialData: feed.state,
  stream: feed.stream,
  builder: (context, snapshot) {
    final activities = snapshot.data?.activities ?? const [];
    return ListView.builder(
      itemCount: activities.length,
      itemBuilder: (_, i) => Text(activities[i].text ?? ''),
    );
  },
);

// Pagination (call from ScrollController listener, never inside itemBuilder)
if (feed.state.canLoadMoreActivities) await feed.queryMoreActivities(limit: 20);

// In State.dispose() of the screen owning this feed:
await feed.dispose();
```

## Activities, Follows, Reactions & Comments

Most SDK calls return `Result<T>` (`Success` or `Failure`); handle via `switch`, `isFailure`, `getOrNull()`, or `getOrThrow()`.

```dart
// Add, partially update, or delete an activity
final userFeed = client.feed(group: 'user', id: 'john');
final created = (await userFeed.addActivity(
  request: const FeedAddActivityRequest(type: 'post', text: 'Hello, Stream Feeds!'),
)).getOrThrow();
await userFeed.updateActivityPartial(id: created.id, request: const UpdateActivityPartialRequest(set: {'text': 'Edited'}));
await userFeed.deleteActivity(id: created.id, hardDelete: false);

// Follow / unfollow feeds (or idempotent getOrCreateFollows for setup/retries)
final timeline = client.feed(group: 'timeline', id: 'john');
await timeline.follow(targetFid: const FeedId.user('tom'));
await timeline.unfollow(targetFid: const FeedId.user('tom'));
await client.getOrCreateFollows(
  FollowBatchRequest(follows: [
    FollowRequest(
      source: const FeedId.timeline('john').rawValue,
      target: const FeedId.user('john').rawValue,
      createNotificationActivity: false,
    ),
  ]),
);

// Reactions
await feed.addActivityReaction(activityId: created.id, request: const AddReactionRequest(type: 'like', enforceUnique: true));
await feed.deleteActivityReaction(activityId: created.id, type: 'like');

// Comments and threaded replies
final comment = (await feed.addComment(
  request: ActivityAddCommentRequest(comment: 'Great post!', activityId: created.id, activityType: 'activity'),
)).getOrThrow();
await feed.addComment(
  request: ActivityAddCommentRequest(comment: 'Agreed!', activityId: created.id, activityType: 'activity', parentId: comment.id),
);

// Observe and paginate comments on an Activity handle
final activity = client.activity(activityId: created.id, fid: const FeedId.user('john'));
await activity.get();
if (activity.state.canLoadMoreComments) await activity.queryMoreComments(limit: 10);
await activity.dispose(); // call in State.dispose()
```

## Common Pitfalls

- **`stream_feeds` (v3) vs `stream_feed` (v2)**: Install plural `stream_feeds`; singular `stream_feed` / `stream_feed_flutter_core` are deprecated v2 packages with an incompatible API.
- **`Result<T>` vs throwing `connect()`**: Almost all methods return `Result<T>` instead of throwing, whereas `connect()` throws `StreamFeedsException` (and `StateError` if already connected or after `client.dispose()`).
- **Widget teardown vs client disposal**: Call `feed.dispose()` / `activity.dispose()` in `State.dispose()` to prevent leaks, and reserve terminal `client.dispose()` for sign-out.
- **Empty `following`/`followers` & self-follows**: `feed.state.following` / `followers` stay empty unless `followingLimit` / `followerLimit` (max 100) are set on `FeedQuery`. `timeline:<me>` must explicitly follow `user:<me>` to show own posts.
- **Extension-type enum fields**: Fields like `visibility`, `restrictReplies`, and `status` are `extension type`s over `String`, not Dart `enum`s -- always include a default `_` arm in `switch` expressions.
- **Pagination & token security**: Trigger `queryMoreActivities()` from scroll listeners guarded by a loading flag (never from `itemBuilder`), and supply backend-minted tokens via `TokenProvider.dynamic`.

## Deeper Docs

```bash
d=$(getstream docs activity-feeds/flutter)
cat "$d/INDEX.md"
```
