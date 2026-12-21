# Stream Chat - Swift / iOS (SwiftUI & UIKit)

**Docs lead:** Read the start pages first, write the code from them, then verify what they do not show in ONE search:

```bash
cat "$(getstream docs chat-sdk/ios basics/installation.md)"       # SPM package, Info.plist keys
cat "$(getstream docs chat-sdk/ios swiftui/getting-started.md)"   # setup, connect user, channel list (UIKit: uikit/getting-started.md)
getstream docs search chat-sdk/ios "<A> <B> <C>" --limit 6
```

## Non-Negotiable Swift / iOS Pitfalls

1. **Packages and UI layer:** Use the SwiftUI or the UIKit UI package for standard messaging apps, with their channel list and channel views. Use the low-level client and its state layer only for livestream, overlay or bespoke chat (`client/livestream-chat.md`; see [`../design-matching/swift.md`](../design-matching/swift.md)).
2. **One client at app root:** Create the chat client and the SDK's UI context once at app launch (the app delegate, or state of the app root) - never in a SwiftUI view body or a computed property. Keep the default channel list -> tap -> pushed message screen navigation unless asked otherwise.
3. **No wrapper abstractions:** Use the SDK's types directly; do not invent manager or adapter wrappers around them.
4. **Auth and account switching:** Use backend-issued tokens through a token provider (or `getstream token` for local demos). Never ship development tokens or `STREAM_API_SECRET`. On account switch, **wait for logout to complete** before connecting the next user, to avoid offline database corruption.
5. **Swift 6 concurrency:** Hop to the main actor before mutating UI state from callbacks. Do not silence Swift 6 sendability errors with unchecked or unsafe annotations - isolate state on the main actor or pass sendable values.
6. **Channel types and livestream tuning:** Match built-in channel types (`messaging`, `team`, `livestream`, `gaming`). For read-only livestream viewers, connect an anonymous or a guest user and disable offline storage, typing and read events on high-volume channels.
7. **Design matching:** For pixel-exact reference designs, read [`../design-matching/swift.md`](../design-matching/swift.md).
