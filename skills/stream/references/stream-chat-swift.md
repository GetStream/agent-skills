# Stream Chat - Swift (iOS) Quick Reference

SwiftUI (`StreamChatSwiftUI`) and UIKit (`StreamChatUI`) chat components on `StreamChat` v5 Latest.

## Install & Setup

Pin **v5.x** explicitly in Swift Package Manager (GitHub "Latest" can resolve v4; v5 is required for `Styles`, modern State Layer, and `LiquidGlassStyles`). Link **both** `StreamChat` and `StreamChatSwiftUI` products to your app target:

```swift
// Package.swift (SwiftUI) -- use same 5.x version line for both packages
dependencies: [
    .package(url: "https://github.com/GetStream/stream-chat-swift.git", from: "5.0.0"),
    .package(url: "https://github.com/GetStream/stream-chat-swiftui.git", from: "5.0.0"),
]
// UIKit-only apps need only stream-chat-swift (products: StreamChat, StreamChatUI).
```

Add usage descriptions to `Info.plist` for attachments/voice: `NSCameraUsageDescription`, `NSPhotoLibraryUsageDescription`, `NSPhotoLibraryAddUsageDescription`, `NSMicrophoneUsageDescription`.

## Client Init & Connect User

Initialize `ChatClient` and the SwiftUI `StreamChat` wrapper **once** at launch (`App` `@State` or `AppDelegate`) before any SDK view renders. Never create a client in a SwiftUI `View` `body`:

```swift
import SwiftUI
import StreamChat
import StreamChatSwiftUI

@main
struct MyChatApp: App {
    @State private var streamChat: StreamChat
    private let chatClient: ChatClient

    init() {
        let config = ChatClientConfig(apiKey: .init(Config.apiKey))
        let client = ChatClient(config: config)
        self.chatClient = client
        // Must exist before any StreamChatSwiftUI view renders (otherwise fatalError).
        _streamChat = State(wrappedValue: StreamChat(chatClient: client))
    }

    var body: some Scene {
        WindowGroup {
            ChatChannelListView()
                .task {
                    let user = UserInfo(id: Config.userId, name: "Leia Organa")
                    // Production: use tokenProvider for expiring backend JWTs
                    let tokenProvider: TokenProvider = { completion in
                        AuthService.fetchToken(for: user.id, completion: completion)
                    }
                    try? await chatClient.connectUser(userInfo: user, tokenProvider: tokenProvider)
                }
        }
    }
}
```

Disconnect when pausing chat (`await chatClient.disconnect()`). On sign-out or account switch, always await `await chatClient.logout()` to wipe offline storage before connecting the next user. (UIKit apps have **no** `StreamChat` wrapper -- hold `ChatClient`, configure `@MainActor` `Appearance.default` / `Components.default`, and present `ChatChannelListVC` directly.)

## Drop-In UI

`ChatChannelListView` includes its own `NavigationStack` and pushes `ChatChannelView` on tap (pass `embedInNavigationView: false` to use your own stack). Store custom controllers on `@State` / `ObservableObject`, never a computed var:

```swift
@MainActor
final class InboxViewModel {
    @Injected(\.chatClient) var chatClient
    lazy var controller = chatClient.channelListController(
        query: .init(
            filter: .containMembers(userIds: [chatClient.currentUserId!]),
            sort: [.init(key: .pinnedAt, isAscending: false), .init(key: .default)]
        )
    )
}
// ChatChannelListView(title: "Messages", channelListController: viewModel.controller)
```

For a single channel directly, use `ChatChannelView(viewFactory: DefaultViewFactory.shared, channelController: chatClient.channelController(for: cid, messageOrdering: .topToBottom))`. Custom `ViewFactory` classes must declare both `@Injected(\.chatClient) var chatClient` and `var styles = RegularStyles()` (or `LiquidGlassStyles()` on iOS 26+).

## Channels, Messages & Events

```swift
import Combine
import StreamChat

// Create / watch channel (State Layer async/await)
let cid = ChannelId(type: .messaging, id: "general")
let chat = try chatClient.makeChat(with: cid, name: "General", memberIds: ["leia", "luke"])
try await chat.get(watch: true)

// Send message with attachment, mentions, and extraData via ChannelController
let controller = chatClient.channelController(for: cid)
let attachment = try AnyAttachmentPayload(localFileURL: fileURL, attachmentType: .image)
controller.createNewMessage(
    text: "Check this out",
    attachments: [attachment],
    mentionedUserIds: ["luke"],
    extraData: ["priority": .string("high")]
) { result in /* handle Result<MessageId, Error> */ }

// Subscribe to events (retain the returned AnyCancellable)
var cancellables = Set<AnyCancellable>()
chatClient.subscribe(toEvent: MessageNewEvent.self) { event in
    print("New message: \(event.message.text)")
}.store(in: &cancellables)

chat.subscribe(toEvent: TypingStartEvent.self) { event in
    print("\(event.user.name ?? event.user.id) is typing")
}.store(in: &cancellables)
```

## Common Pitfalls

- **Missing `StreamChat` wrapper or `StreamChat` module link**: rendering SwiftUI views before `StreamChat(chatClient:)` crashes with `fatalError`. Always link both `StreamChat` and `StreamChatSwiftUI` products and import both in files using `ChatClient` + views.
- **Double `NavigationStack`**: never wrap `ChatChannelListView` in a `NavigationStack` unless you pass `embedInNavigationView: false`.
- **Chat + Video symbol collisions**: `ViewFactory`, `@Injected`, `InjectedValues`, `Token`/`UserToken` collide across `StreamChatSwiftUI` and `StreamVideoSwiftUI`. Never import both SDKs in the same Swift file -- isolate each in its own service file.
- **Logout race**: always `await chatClient.logout()` to completion before calling `connectUser` for another account or offline storage corrupts.
- **Custom `ViewFactory` missing `var styles`**: `styles` is a required protocol requirement with no default; omitting it fails compilation. Configure `Appearance` on `@MainActor`.
- **AI assistants / bots**: do not use `StreamChatAI` or `stream-chat-swift-ai` for AI apps; use Stream Agents (`StreamAgentsUI`, `StreamAgentsVoice`).

## Deeper Docs

```bash
d=$(getstream docs chat-sdk/ios)        # Latest iOS UI SDK (v5); or chat-sdk/ios/v4
c=$(getstream docs chat/ios-swift)      # Low-level Chat API concepts, filters, permissions
```
