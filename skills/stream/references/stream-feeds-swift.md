# Stream Activity Feeds (v3) - Swift (iOS) Quick Reference

Stream Activity Feeds **v3** Swift SDK (`StreamFeeds` via `stream-feeds-swift`). Headless data and reactive state layer (no prebuilt SwiftUI/UIKit components) for Feeds v3, separate from legacy v2 Feeds.

## Install & Setup

Add via Swift Package Manager in Xcode or `Package.swift` and link the `StreamFeeds` product:

```swift
dependencies: [
    .package(url: "https://github.com/GetStream/stream-feeds-swift.git", from: "0.1.0")
]
```

```swift
import Combine
import StreamCore
import StreamFeeds
```

## Client Init & Auth

Initialize `FeedsClient` once at app launch (e.g., an owned app service or `@State` on `App`, never inside SwiftUI `View.body`) and call `connect()`.

```swift
let client = FeedsClient(
    apiKey: APIKey("<your_api_key>"),
    user: User(id: "john", name: "John"),
    token: UserToken("<user_token>"),
    tokenProvider: tokenProvider // optional async provider for expiring JWTs
)
try await client.connect()
```

Push cleanup on logout: remove registered APNs tokens with `try await client.deleteDevice(deviceId: savedToken)` before tearing down the session and creating a new `FeedsClient` for another user.

## Feeds & Watching State

Built-in feed groups: `user`, `timeline`, `foryou`, `notification`, `story`, `stories`. Pass a `FeedQuery` with `watch: true` to receive real-time WebSocket updates on `feed.state`.

```swift
let query = FeedQuery(
    group: "timeline",
    id: "john",
    activityLimit: 20,
    followerLimit: 10,
    followingLimit: 10,
    watch: true
)
let feed = client.feed(for: query)
try await feed.getOrCreate()

// Read current snapshot & paginate older activities
let current = feed.state.activities
if feed.state.canLoadMoreActivities {
    try await feed.queryMoreActivities(limit: 20)
}
```

`feed.state` (`FeedState`, `ObservableObject`) exposes `@Published` `feedData`, `activities`, `aggregatedActivities`, `followers`, `following`, `followRequests`, `members`, `pinnedActivities`, `notificationStatus`, `ownCapabilities`, and `canLoadMoreActivities`.

```swift
@MainActor
final class TimelineViewModel: ObservableObject {
    @Published var activities: [ActivityData] = []
    let feed: Feed

    init(client: FeedsClient, userId: String) {
        let query = FeedQuery(group: "timeline", id: userId, activityLimit: 20, watch: true)
        self.feed = client.feed(for: query)
        feed.state.$activities.receive(on: DispatchQueue.main).assign(to: &$activities)
    }

    func load() async throws { try await feed.getOrCreate() }
    func loadMore() async throws {
        guard feed.state.canLoadMoreActivities else { return }
        try await feed.queryMoreActivities(limit: 20)
    }
}
```

For raw WebSocket events, subscribe to `client.eventPublisher(for: ActivityAddedEvent.self)` or `client.eventPublisher`.

## Activities, Follows, Reactions & Comments

```swift
// Add, partially update, or delete an activity
let userFeed = client.feed(group: "user", id: "john")
let created = try await userFeed.addActivity(request: .init(text: "Hello, Stream Feeds!", type: "post"))
try await userFeed.updateActivityPartial(id: created.id, request: .init(set: ["text": .string("Edited")]))
try await userFeed.deleteActivity(id: created.id, hardDelete: false)

// Follow / unfollow feeds
let timeline = client.feed(group: "timeline", id: "john")
try await timeline.follow(FeedId(group: "user", id: "tom"))
try await timeline.unfollow(FeedId(group: "user", id: "tom"))

// Activity reactions
try await feed.addReaction(activityId: created.id, request: .init(enforceUnique: true, type: "like"))
try await feed.deleteReaction(activityId: created.id, type: "like")

// Comments and threaded replies
let comment = try await feed.addComment(
    request: .init(comment: "Great post!", objectId: created.id, objectType: "activity")
)
try await feed.addComment(
    request: .init(comment: "Agreed!", objectId: created.id, objectType: "activity", parentId: comment.id)
)

// Observe and paginate comments on a single activity
let activity = client.activity(for: created.id, in: FeedId(group: "user", id: "john"))
try await activity.get()
try await activity.queryComments() // populates activity.state.comments
if activity.state.canLoadMoreComments {
    try await activity.queryMoreComments(limit: 10)
}
```

## Common Pitfalls

- **Headless v3 SDK (no prebuilt UI)**: `StreamFeeds` exposes reactive state (`FeedState`, `ActivityState`), not UI views; build SwiftUI/UIKit views yourself and do not mix with legacy v2 Feeds concepts.
- **Creating `FeedsClient` or `Feed` in SwiftUI `body`**: Re-creating clients or feeds on re-renders drops state and refetches; own `FeedsClient` at app startup and hold `Feed` in a `@StateObject` / ViewModel.
- **Omitting `watch: true` on `FeedQuery`**: Calling `client.feed(group:id:)` without a watched `FeedQuery` will not subscribe `feed.state` to live WebSocket updates.
- **Empty `timeline` & self-follows**: `timeline:<me>` does not auto-follow `user:<me>`; follow your own `user` feed to see your own posts. `foryou` stays empty until `activity_selectors` are configured server-side.
- **Main-actor UI updates**: Route Combine subscriptions (`feed.state.$activities`, `client.eventPublisher`) via `.receive(on: DispatchQueue.main)` or update UI on `@MainActor`.
- **Token security & partial updates**: Mint user JWTs server-side (never bundle the API secret or dev tokens in Info.plist). Use `updateActivityPartial` instead of `updateActivity` for field-level edits.

## Deeper Docs

```bash
d=$(getstream docs activity-feeds/ios)
cat "$d/INDEX.md"
```
