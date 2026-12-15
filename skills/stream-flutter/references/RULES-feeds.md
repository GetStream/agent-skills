# RULES - Feeds

Part of [`RULES.md`](../RULES.md).

## Feeds

- **The package is `stream_feeds` (plural, v3).** `stream_feed` and `stream_feed_flutter_core` are the deprecated v2 SDK with a different API (`StreamFeedClient`, `setUser`, `FlatFeed`, `FeedBloc`) - never use or suggest them.
- Most calls return `Result<T>` - check it (`fold` / `getOrThrow()`); a failed like must not leave an optimistic count behind. The connected user is `client.user`.
- The built-in feed groups (`user`, `timeline`, `notification`, `foryou`, `story`, `stories`) already exist - do not create them.
- A user's timeline does not show their own posts unless the timeline follows their own `user` feed - set this up unconditionally on first connect (see [`setup.md`](../setup.md)).
- Comments are a real Comments API (`addComment`, threaded), not a reaction with a text payload.
- **`state.following` / `followers` stay empty, and `members` holds only the first 10, unless the query asks for more.** Read the feed through `client.feedFromQuery(FeedQuery(fid: ..., followingLimit: / followerLimit: / memberLimit: ...))` before relying on those lists (e.g. to show a Follow / Unfollow button or guard a follow). Each limit is at most 100.
- **Who follows whom:** who a user follows is the `following` of `timeline:<me>`; their followers are the `followers` of `user:<me>`.
- **Notifications:** follows (`feed.follow(..., createNotificationActivity: true)`), comments (`ActivityAddCommentRequest(createNotificationActivity: true)`) and reactions (`AddReactionRequest` / `AddCommentReactionRequest(createNotificationActivity: true)`) add an activity to the followed user's / content author's `notification` feed. Reaction notifications are created asynchronously, a moment after the call returns.
- `StateNotifierBuilder` comes from `flutter_state_notifier`, a separate dependency.
- **No pre-built UI.** Build every feed screen with Flutter widgets. Default to **Twitter-style** (home timeline, activity card with avatar / name / @handle / time / text / comment + like row, compose, profile with follow button, notifications) without asking; deviate only when the user explicitly asks (Instagram grid, Reddit-style votes, photo-first). The style changes widget composition only - SDK calls are the same.
- Never trigger `queryMore*` from `itemBuilder` on every rebuild - gate it on scroll position and a loading flag.
