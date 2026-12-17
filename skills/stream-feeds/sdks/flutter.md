# Stream Activity Feeds v3 - Flutter (Dart)

**Docs lead:** Always fetch and search `getstream docs activity-feeds/flutter` before writing code:

```bash
d=$(getstream docs activity-feeds/flutter)
getstream docs search activity-feeds/flutter "<symbol or topic>" --limit 6
```

## Non-Negotiable Flutter Feeds v3 Pitfalls

1. **Exact v3 package (`stream_feeds`, plural):** Always install `stream_feeds` (v3). Never use deprecated v2 packages `stream_feed` or `stream_feed_flutter_core` (`StreamFeedClient`, `setUser`, `FlatFeed`, `FeedBloc`).
2. **Client lifecycle & `Result<T>`:** Construct `StreamFeedsClient(apiKey: ..., user: ..., tokenProvider: ...)` once outside `build()` (`UserToken(...)` is NOT `const`) and `await client.connect()` (throws on failure). Most other calls return `Result<T>` - always handle it (`result.fold(onSuccess: (data) => ..., onFailure: (error, stackTrace) => ...)` with 2-arg `onFailure`, or `getOrThrow()`) so a failed like/comment never leaves stale optimistic UI behind. Dispose feed instances when their screen is disposed.
3. **Self-follow & follow limits:**
   - Unconditionally follow `user:<me>` from `timeline:<me>` on connect so users see their own posts in their timeline.
   - **`state.following` and `state.followers` stay empty (and `members` holds only 10) unless requested in the query.** Use `client.feedFromQuery(FeedQuery(fid: ..., followingLimit: ..., followerLimit: ...))` (max 100 each) before rendering Follow/Unfollow state.
   - Who a user follows is `following` of `timeline:<me>`; their followers are `followers` of `user:<me>`.
4. **Headless UI, comments & pagination:**
   - No prebuilt UI - build clean Flutter widgets (default Twitter-style timeline with visible Follow button, composer, activity cards, threaded comments via `addComment`, notifications via `createNotificationActivity: true`). Prefer Flutter's built-in `StreamBuilder<FeedState>(initialData: feed.state, stream: feed.notifier.stream, ...)` (no extra package); `StateNotifierBuilder` requires adding the separate `flutter_state_notifier` dependency.
   - Built-in feed groups (`user`, `timeline`, `notification`, `foryou`, `story`, `stories`) already exist - do not recreate them.
   - Never trigger `queryMore*` unconditionally inside `itemBuilder` - gate pagination on scroll threshold + loading flag.
