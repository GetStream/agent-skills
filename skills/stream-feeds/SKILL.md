---
name: stream-feeds
description: "Build, customize, debug, and migrate Stream Activity Feeds v3 across all 5 Client SDKs (React, React Native, Swift/iOS, Kotlin/Android, Flutter) and all 7 Server SDKs (Node/TS, Go, Python, Java, Ruby, PHP, .NET). Covers feeds, timelines, activities, follows, reactions, threaded comments, notifications, ranking, and full Feeds v2 to v3 migrations."
license: See LICENSE in repository root
metadata:
  author: GetStream
---

# Stream Activity Feeds (v3)

**Official documentation is the source of truth.** Never guess Stream Activity Feeds v3 packages, hooks, or method signatures from memory (and never confuse v3 with the deprecated Feeds v2 packages and their APIs). Verify via `getstream docs` first.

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
| **React (Web)** | `@stream-io/feeds-react-sdk` | `activity-feeds/react` | No guide: `installation.md` is the one start page |
| **React Native / Expo** | `@stream-io/feeds-react-native-sdk` | `activity-feeds/react-native` | No guide: `installation.md` is the one start page |
| **Swift / iOS** | `GetStream/stream-feeds-swift` (SPM) | `activity-feeds/ios` | No guide: start at `installation.md`, then `_index.md` |
| **Kotlin / Android** | `io.getstream:stream-feeds-android-client` | `activity-feeds/android` | [`sdks/android.md`](sdks/android.md) |
| **Flutter** | `stream_feeds` (plural - NEVER deprecated `stream_feed`) | `activity-feeds/flutter` | [`sdks/flutter.md`](sdks/flutter.md) |
| **Unity / Unreal** | *No Unity or Unreal Feeds SDK* | - | Use server-side REST / server SDK instead |

### Server SDKs (Unified OpenAPI SDKs)

Read `stream` -> `backend-sdks.md` first: it says which start pages hold the package, the client, tokens, responses and errors. Doc IDs: `activity-feeds/node`, `activity-feeds/go`, `activity-feeds/python`, `activity-feeds/java`, `activity-feeds/ruby`, `activity-feeds/php`, `activity-feeds/dotnet`. Report doc gaps with `getstream docs --feedback "<what was wrong or missing>"`.

## 2. Non-Negotiable Rules

1. **Headless SDK (no prebuilt UI components):** All Activity Feeds v3 client SDKs are headless. Build clean native/web UI (default Twitter-style timeline: composer, activity card with author/time/text/like/comment counts, threaded comments, profile, and notifications) wired directly to SDK hooks/state.
2. **Self-follow & visible Follow control (mandatory for social timelines):**
   - A user's `timeline:<me>` feed does **not** show their own posts unless `timeline:<me>` follows `user:<me>`. Set up that self-follow unconditionally on connect/signup.
   - Always include a **visible Follow / Unfollow control** in social timeline apps and follow and unfollow through the **timeline feed instance** so reactive hooks update immediately.
3. **Built-in feed groups already exist:** `user`, `timeline`, `notification`, `foryou`, `story`, `stories` are pre-provisioned. Do not recreate them; confirm before creating custom feed groups (`stream` -> `cli-shared-rules.md`).
4. **Real Comments API & notifications:** Use the comments API (first-class threaded comments, `comments.md`), never comments stored as reactions. A follow, comment or reaction creates a notification only when the request asks for a notification activity (`notification-feeds.md`).
5. **Platform lifecycle specifics:**
   - **React / RN:** `installation.md` holds the install command, the client hook and its provider, and one complete timeline: the user's own feed, the self-follow, a composer, a follow control, and activities with likes and comments. Write the app from that sample: for a timeline app it and the one search are all the reading there is. Add the package with the install command of that page, never with a version number written from memory. What the sample shows and memory gets wrong: every list a hook returns is empty until loaded, loading the next page of activities takes no argument, and timestamps are date objects. Open another page only for what the task names and the sample does not show, by section: an attachment on a new activity needs its custom object, even when empty (`activities.md`); the next page of followers, following and members takes a request with a limit, and their loading flag has another name than the one of the activities hook (`contexts-and-hooks.md`, the section of that hook).
   - **Swift / iOS:** A token held in a string variable is wrapped in the token type explicitly; only a string literal converts by itself (`_index.md`). A feed's own id and a follow's source and target feed are feed id values: compare them with a feed id, never with a string. The object that reads one activity is not the activity's data: its id and its data have their own properties. A threaded comment is the comment itself, with its replies. All three are in `state.md`.
   - **Android / Flutter:** Read `sdks/android.md` or `sdks/flutter.md` before writing code; their client lifecycle, result and follow-list traps are not repeated here.

## 3. CLI & Debugging

```bash
getstream status                                                  # verify linked app before app-wide writes
getstream token <user_id> --ttl 2h                                # dev user JWT
getstream api ListFeedGroups                                      # inspect configured feed groups
getstream api QueryActivities --request '{"limit":10}'            # inspect recent activities
```

## 4. Specialized Workflows

- **Migrating Feeds v2 -> v3:** Read [`migration.md`](migration.md) for the workflow, the safe 4-step cutover order, and what goes wrong with the sync-mapping keys, alongside the `activity-feeds/<sdk>` docs.
