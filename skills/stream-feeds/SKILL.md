---
name: stream-feeds
description: "Build, customize, debug, and migrate Stream Activity Feeds v3 across all 5 Client SDKs (React, React Native, Swift/iOS, Kotlin/Android, Flutter) and all 7 Server SDKs (Node/TS, Go, Python, Java, Ruby, PHP, .NET). Covers feeds, timelines, activities, follows, reactions, threaded comments, notifications, ranking, and full Feeds v2 to v3 migrations."
license: See LICENSE in repository root
metadata:
  author: GetStream
---

# Stream Activity Feeds (v3)

**Official documentation is the source of truth.** Never guess Stream Activity Feeds v3 packages, hooks, or method signatures from memory (and never confuse v3 with deprecated Feeds v2 APIs like `stream_feed`, `FlatFeed`, or `getstream.connect`). Verify via `getstream docs` first.

## 1. Quickstart & Docs Lookup

Read your platform guide (table below) and the start pages it names, write the code from them, then verify what they do not show in ONE search. `<id>` is ALWAYS the first positional argument:

```bash
cat "$(getstream docs <id> <page>)"                              # a start page, whole
getstream docs <id> <page> --section "<heading>" --lang <lang>   # sections (repeat --section), one language
getstream docs search <id> "<A> <B> <C>" --limit 6               # several symbols, one call
getstream docs <id> --outline                                    # start pages, then the page list
```

Read whole only the start pages named for your SDK. Never browse the docs cache directory, read whole multi-language files, or fetch `getstream.io` over HTTP when the CLI is available.

### Client SDKs (Activity Feeds v3)

| Platform | v3 Package (NEVER use v2) | CLI Doc ID | Deep Guide (read ONLY for your SDK) |
|---|---|---|---|
| **React (Web)** | `@stream-io/feeds-react-sdk` | `activity-feeds/react` | Start page: `installation.md` |
| **React Native / Expo** | `@stream-io/feeds-react-native-sdk` | `activity-feeds/react-native` | Start page: `installation.md` |
| **Swift / iOS** | `GetStream/stream-feeds-swift` (SPM) | `activity-feeds/ios` | Start pages: `installation.md`, then `_index.md` |
| **Kotlin / Android** | `io.getstream:stream-feeds-android-client` | `activity-feeds/android` | [`sdks/android.md`](sdks/android.md) |
| **Flutter** | `stream_feeds` (plural - NEVER deprecated `stream_feed`) | `activity-feeds/flutter` | [`sdks/flutter.md`](sdks/flutter.md) |
| **Unity / Unreal** | *No Unity or Unreal Feeds SDK* | - | Use server-side REST / server SDK instead |

### Server SDKs (Unified OpenAPI SDKs)

Read `stream` -> `backend-sdks.md` first for packages, client init, JWT minting, responses, and errors. Doc IDs: `activity-feeds/node`, `activity-feeds/go`, `activity-feeds/python`, `activity-feeds/java`, `activity-feeds/ruby`, `activity-feeds/php`, `activity-feeds/dotnet`. Report doc gaps with `getstream docs --feedback "<what was wrong or missing>"`.

## 2. Non-Negotiable Rules

1. **Headless SDK (no prebuilt UI components):** All Activity Feeds v3 client SDKs are headless. Build clean native/web UI (default Twitter-style timeline: composer, activity card with author/time/text/like/comment counts, threaded comments, profile, and notifications) wired directly to SDK hooks/state.
2. **Self-follow & visible Follow control (mandatory for social timelines):**
   - A user's `timeline:<me>` feed does **not** show their own posts unless `timeline:<me>` follows `user:<me>`. Set up that self-follow unconditionally on connect/signup.
   - Always include a **visible Follow / Unfollow control** in social timeline apps and call `follow` / `unfollow` through the **timeline feed instance** so reactive hooks update immediately.
3. **Built-in feed groups already exist:** `user`, `timeline`, `notification`, `foryou`, `story`, `stories` are pre-provisioned. Do not recreate them; confirm before creating custom feed groups (`stream` -> `cli-shared-rules.md`).
4. **Real Comments API & notifications:** Use `addComment` (first-class threaded comments, `comments.md`), never comments stored as reactions. Set `createNotificationActivity` / `create_notification_activity: true` when notifications are wanted (`notification-feeds.md`).
5. **Platform lifecycle specifics:**
   - **React / RN:** `installation.md` holds a complete timeline sample (`useCreateFeedsClient({ apiKey, user, tokenOrProvider })` once at app root, `<StreamFeeds client={client}>`, self-follow, composer, follow control, reactions, comments). In TypeScript, `Attachment` objects on `addActivity` require `custom: {}` (`activities.md`), `useFeedActivities().loadNextPage()` takes 0 arguments (set page size on `feed.getOrCreate({ limit })`), timestamps are `Date` objects, and follower/following/member pagination takes `{ limit }` (`contexts-and-hooks.md`).
   - **Swift / iOS:** Construct `UserToken` from a `String` variable with `UserToken(rawValue: token)` (never unlabeled `UserToken(token)`; `_index.md`). `FollowResponse.targetFeed.feed` is a `FeedId` (compare `FeedId` values or `.rawValue`, never raw `String` against `FeedId`; `state.md`).
   - **Android / Flutter:** Read [`sdks/android.md`](sdks/android.md) or [`sdks/flutter.md`](sdks/flutter.md) for client lifetime, `Result<T>`, and follow-list traps.

## 3. CLI & Debugging

```bash
getstream status                                                  # verify linked app before app-wide writes
getstream token <user_id> --ttl 2h                                # dev user JWT
getstream api ListFeedGroups                                      # inspect configured feed groups
getstream api QueryActivities --request '{"limit":10}'            # inspect recent activities
```

## 4. Specialized Workflows

- **Migrating Feeds v2 -> v3:** Read [`migration.md`](migration.md) for the canonical sync-mapping keys, safe 4-step cutover order, and code porting workflow alongside `activity-feeds/<sdk>`.
