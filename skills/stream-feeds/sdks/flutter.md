# Stream Activity Feeds v3 - Flutter (Dart)

**Docs lead:** Read the start pages first, write the code from them, then verify what they do not show in ONE search:

```bash
cat "$(getstream docs activity-feeds/flutter installation.md)"   # package, creating the client
cat "$(getstream docs activity-feeds/flutter _index.md)"         # quick start: feeds, activities, follows
getstream docs search activity-feeds/flutter "<A> <B> <C>" --limit 6
```

## Non-Negotiable Flutter Feeds v3 Pitfalls

1. **Exact v3 package (`stream_feeds`, plural):** Always install `stream_feeds` (v3). Never use deprecated v2 packages `stream_feed` or `stream_feed_flutter_core` (`StreamFeedClient`, `setUser`, `FlatFeed`, `FeedBloc`).
2. **Client lifecycle & `Result<T>`:** Construct `StreamFeedsClient(apiKey: ..., user: ..., tokenProvider: ...)` once outside `build()` (`UserToken(...)` is NOT `const`) and `await client.connect()` (throws on failure). Most other calls return `Result<T>` - always handle it (`result.fold(onSuccess: (data) => ..., onFailure: (error, stackTrace) => ...)` with 2-arg `onFailure`, or `getOrThrow()`) so a failed like/comment never leaves stale optimistic UI behind (`installation.md`). Dispose feed instances when their screen is disposed.
3. **Self-follow & follow limits:**
   - Unconditionally follow `user:<me>` from `timeline:<me>` on connect so users see their own posts in their timeline (use idempotent follow so relaunches do not fail on an existing follow; `follows.md --section "Idempotent follow & unfollow"`).
   - **`state.following` and `state.followers` stay empty (and `members` holds only 10) unless requested in the query.** Use `client.feedFromQuery(FeedQuery(fid: ..., followingLimit: ..., followerLimit: ...))` (max 100 each) before rendering Follow/Unfollow state (`feeds.md --section "Reading a Feed"`).
   - Who a user follows is `following` of `timeline:<me>`; their followers are `followers` of `user:<me>`. Compare follow source/target as `FeedId`, never raw `String` (`state.md`).
4. **Headless UI, comments & pagination:**
   - No prebuilt UI - build clean Flutter widgets (default Twitter-style timeline with visible Follow button, composer, activity cards, threaded comments via `addComment`, notifications via `createNotificationActivity: true`). Prefer Flutter's built-in `StreamBuilder<FeedState>(initialData: feed.state, stream: feed.notifier.stream, ...)` (no extra package); `StateNotifierBuilder` requires adding `flutter_state_notifier` (`state.md --section "Using state in Flutter"`).
   - Built-in feed groups (`user`, `timeline`, `notification`, `foryou`, `story`, `stories`) already exist - do not recreate them.
   - Never trigger `queryMore*` unconditionally inside `itemBuilder` - gate pagination on scroll threshold + loading flag. Check `FeedQuery` pagination fields (`feeds.md --section "Feed Pagination"`) and comment deletion argument style (`comments.md --section "Removing Comments"`).
