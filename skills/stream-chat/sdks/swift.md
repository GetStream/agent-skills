# Stream Chat - Swift / iOS (SwiftUI & UIKit)

**Docs lead:** Read the start pages first, write the code from them, then verify what they do not show in ONE search:

```bash
cat "$(getstream docs chat-sdk/ios basics/installation.md)"       # SPM package, Info.plist keys
cat "$(getstream docs chat-sdk/ios swiftui/getting-started.md)"   # setup, connect user, channel list (UIKit: uikit/getting-started.md)
getstream docs search chat-sdk/ios "<A> <B> <C>" --limit 6
```

## Non-Negotiable Swift / iOS Pitfalls

1. **Packages & UI layer:** Use `StreamChat` + `StreamChatSwiftUI` (SwiftUI) or `StreamChatUI` (UIKit) for standard messaging apps (`ChatChannelListView`, `ChatChannelView`, `ChatChannelListVC`). Use low-level `StreamChat` + State Layer (`client/livestream-chat.md`) only for livestream/overlay/bespoke chat (see [`../design-matching/swift.md`](../design-matching/swift.md)).
2. **One `StreamChat` instance at app root:** Initialize `ChatClient` and `StreamChat(chatClient:)` once at app launch (`AppDelegate` / `UIApplicationDelegateAdaptor` or `@StateObject` app root) - never inside a SwiftUI `View.body` or computed property. Keep default channel list -> tap -> pushed message screen navigation unless asked otherwise.
3. **No wrapper abstractions:** Use SDK types directly (`ChatClient`, `ChatChannelListView`, `ChatChannelView`) rather than inventing `ChatManager` or `SDKAdapter` wrappers.
4. **Auth & account switching:** Use backend-issued tokens with `TokenProvider` (or `getstream token` for local demos). Never ship `devToken()` or `STREAM_API_SECRET`. On account switch, **wait for `logout` completion** before connecting the next user to avoid offline DB corruption.
5. **Swift 6 concurrency:** Hop to `@MainActor` before mutating UI state from callbacks. Do not silence Swift 6 `Sendable` errors with `@unchecked Sendable` or `nonisolated(unsafe)` - isolate state on `@MainActor` or pass `Sendable` values.
6. **Channel types & livestream tuning:** Match built-in channel types (`messaging`, `team`, `livestream`, `gaming`). For read-only livestream viewers, use `connectAnonymousUser()` or `connectGuestUser()` and disable offline storage/typing/read events for high-volume channels.
7. **Design matching:** For pixel-exact reference designs, read [`../design-matching/swift.md`](../design-matching/swift.md).
