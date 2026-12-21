# Stream Activity Feeds v3 - Flutter (Dart)

**Docs lead:** Read the start pages first, write the code from them, then verify what they do not show in ONE search:

```bash
cat "$(getstream docs activity-feeds/flutter installation.md)"   # package, creating the client
cat "$(getstream docs activity-feeds/flutter _index.md)"         # quick start: feeds, activities, follows
getstream docs search activity-feeds/flutter "<A> <B> <C>" --limit 6
```

## Non-Negotiable Flutter Feeds v3 Pitfalls

1. **Exact v3 package (`stream_feeds`, plural):** Always install `stream_feeds` (v3). Never use the deprecated v2 packages `stream_feed` or `stream_feed_flutter_core`, or their classes.
2. **Client lifecycle and results:** Construct the client once, outside any build method (the user token is not a constant), and await its connect call, which throws on failure. Most other calls return a result: always handle it, by folding (the failure callback takes the error and a stack trace that can be null) or by unwrapping, so a failed like or comment never leaves stale optimistic UI behind (`installation.md`). Dispose feed instances when their screen is disposed.
3. **Self-follow and follow limits:**
   - Unconditionally follow `user:<me>` from `timeline:<me>` on connect so users see their own posts in their timeline. Use the idempotent follow, so the second launch does not fail on a follow that exists (`follows.md --section "Idempotent follow & unfollow"`).
   - **A feed's following and followers lists stay empty (and its members list holds only 10) unless the feed query asks for them**, at most 100 each. Ask before rendering Follow/Unfollow state (`feeds.md --section "Reading a Feed"`).
   - Who a user follows is the following list of `timeline:<me>`; their followers are the followers list of `user:<me>`. A follow's source and target feed are feed id values: compare them with a feed id, never with a string (`state.md`).
4. **Headless UI, comments and pagination:**
   - No prebuilt UI - build clean Flutter widgets (default Twitter-style timeline with a visible Follow button, composer, activity cards, threaded comments, notifications). Prefer Flutter's built-in stream builder over the feed's state (no extra package); the state notifier builder needs the separate `flutter_state_notifier` dependency (`state.md --section "Using state in Flutter"`).
   - Built-in feed groups (`user`, `timeline`, `notification`, `foryou`, `story`, `stories`) already exist - do not recreate them.
   - Never load the next page unconditionally from an item builder - gate pagination on scroll threshold + loading flag.
   - A feed query has its own page-size field for activities, not a generic limit (`feeds.md --section "Feed Pagination"`). Deleting a comment or a comment reaction takes named arguments on a feed and positional ones on an activity (`comments.md --section "Removing Comments"`).
