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

`<id>` is ALWAYS the first positional argument; `search` is case-insensitive and auto-caches `<id>`. Never fetch `getstream.io` over HTTP when the CLI is available. Use `--outline`, `--section`, and `--lang` to read only the slice you need:

```bash
getstream docs <id> --outline
getstream docs <id> <page> --section "<heading>" --lang <lang>
getstream docs search <id> "<symbol or topic>" --limit 6
```

### Client SDKs (Activity Feeds v3)

| Platform | v3 Package (NEVER use v2) | CLI Doc ID | Deep Guide (read ONLY for your SDK) |
|---|---|---|---|
| **React (Web)** | `@stream-io/feeds-react-sdk` | `activity-feeds/react` | (use `$d`) |
| **React Native / Expo** | `@stream-io/feeds-react-native-sdk` | `activity-feeds/react-native` | (use `$d`) |
| **Swift / iOS** | `StreamFeeds` | `activity-feeds/ios` | (use `$d`) |
| **Kotlin / Android** | `io.getstream:stream-feeds-android-client` | `activity-feeds/android` | [`sdks/android.md`](sdks/android.md) |
| **Flutter** | `stream_feeds` (plural - NEVER deprecated `stream_feed`) | `activity-feeds/flutter` | [`sdks/flutter.md`](sdks/flutter.md) |
| **Unity / Unreal** | *No Unity or Unreal Feeds SDK* | - | Use server-side REST / server SDK instead |

### Server SDKs (Unified OpenAPI SDKs)

| Language | Package | CLI Doc ID |
|---|---|---|
| **Node / TS** | `@stream-io/node-sdk` | `activity-feeds/node` |
| **Go** | `github.com/GetStream/getstream-go/v8` | `activity-feeds/go` |
| **Python** | `getstream` | `activity-feeds/python` |
| **Java** | `io.getstream:stream-sdk-java` | `activity-feeds/java` |
| **Ruby** | `getstream-ruby` | `activity-feeds/ruby` |
| **PHP** | `getstream/getstream-php` | `activity-feeds/php` |
| **.NET / C#** | `getstream-net` | `activity-feeds/dotnet` |

For shared server init & JWT minting, read `stream` -> `backend-sdks.md`. Report doc gaps with `getstream docs --feedback "<what was wrong or missing>"`.

## 2. Non-Negotiable Rules

1. **Headless SDK (no prebuilt UI components):** All Activity Feeds v3 client SDKs are headless. Build clean native/web UI (default Twitter-style timeline: composer, activity card with author/time/text/like/comment counts, threaded comments, profile, and notifications) wired directly to SDK hooks/state.
2. **Self-follow & visible Follow control (mandatory for social timelines):**
   - A user's `timeline:<me>` feed does **not** show their own posts unless `timeline:<me>` follows `user:<me>`. Set up that self-follow unconditionally on connect/signup.
   - Always include a **visible Follow / Unfollow control** in social timeline apps and call `follow` / `unfollow` through the **timeline feed instance** so reactive hooks update immediately.
3. **Built-in feed groups already exist:** `user`, `timeline`, `notification`, `foryou`, `story`, `stories` are pre-provisioned. Do not recreate them; confirm before creating custom feed groups (`stream` -> `cli-shared-rules.md`).
4. **Real Comments API & notifications:** Use `addComment` (first-class threaded comments), never comments stored as reactions. Set `createNotificationActivity` / `create_notification_activity: true` when notifications are wanted.
5. **Platform lifecycle specifics:**
   - **React / RN:** Use `useCreateFeedsClient({ apiKey, user, tokenOrProvider })` once at app root and wrap in `<StreamFeeds client={client}>`. In TypeScript, `Attachment` objects passed to `addActivity` require `custom: {}` alongside `type` / `image_url`, and `useFeedActivities().loadNextPage()` takes 0 arguments (set page size on `feed.getOrCreate({ limit })`).
   - **Swift / iOS:** Construct `UserToken` from a `String` variable with `UserToken(rawValue: token)` (never unlabeled `UserToken(token)`). `FollowResponse.targetFeed.feed` is a `FeedId` (compare `FeedId` values or `.rawValue`, not raw `String` against `FeedId`).
   - **Android:** `FeedsClient` is bound to **one user for its lifetime** (no `instance()` singleton, no `connectUser` swap) - hold it in `Application`/DI and `disconnect()` + rebuild to switch users (`sdks/android.md`).
   - **Flutter:** Package is `stream_feeds` (v3); check `Result<T>` on every call; pass `followingLimit`/`followerLimit` in `FeedQuery` before reading follow lists; never trigger `queryMore*` unconditionally in `itemBuilder` (`sdks/flutter.md`).

## 3. CLI & Debugging

```bash
getstream status                                                  # verify linked app before app-wide writes
getstream token <user_id> --ttl 2h                                # dev user JWT
getstream api ListFeedGroups                                      # inspect configured feed groups
getstream api QueryActivities --request '{"limit":10}'            # inspect recent activities
```

## 4. Specialized Workflows

- **Migrating Feeds v2 -> v3:** Read [`migration.md`](migration.md) for the canonical sync-mapping keys, safe 4-step cutover order, and code porting rules alongside `getstream docs activity-feeds/<sdk>`.
