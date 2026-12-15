# sendbird-migration - 2. Initialization & authentication

Part of [`sendbird-migration.md`](../sendbird-migration.md).

## 2. Initialization & authentication

This is the biggest conceptual shift.

| Sendbird | Stream |
|---|---|
| `SendbirdChat.initialize(params:)` / `SendbirdUI.initialize(applicationId:)` | `ChatClient(config: ChatClientConfig(apiKey: .init(apiKey)))` |
| **Two UI layers each init separately** (`SendbirdUIKit.SendbirdUI` + `SendbirdSwiftUI.SendbirdUI`) | **One `ChatClient`** for SwiftUI *and* UIKit. SwiftUI also needs the `StreamChat` wrapper object created once before any view renders. |
| `SBUGlobals.currentUser = SBUUser(userId:)` then `SendbirdUI.connect { }` | `chatClient.connectUser(userInfo: UserInfo(id:name:imageURL:), token: token) { }` |
| **Test mode**: connecting with any userId auto-creates that user, no token | **Always token-authed**: `Token` (dev token from CLI/`getstream token <id>` for local; backend-issued in production). No "anyone can be anyone". |
| App ID is the only credential | API **key** (client-safe) + per-user **token**. Never ship the API **secret**. |

The two Sendbird bootstraps usually **collapse into one** Stream stack object:

```swift
@MainActor
final class StreamChatStack {
    static let shared = StreamChatStack()
    let chatClient: ChatClient
    private var streamChat: StreamChat?
    private var connectTask: Task<Void, Error>?

    private init() {
        var config = ChatClientConfig(apiKey: .init(Config.apiKey))
        config.isLocalStorageEnabled = true
        chatClient = ChatClient(config: config)
    }
    // Create the SwiftUI wrapper before any Stream view renders (App.init).
    func setUp(appearance: Appearance? = nil) {
        guard streamChat == nil else { return }
        streamChat = StreamChat(chatClient: chatClient, appearance: appearance ?? Appearance())
    }
    func connect() async throws {
        if let connectTask { try await connectTask.value; return }
        let task = Task<Void, Error> { [chatClient] in
            let token = try Token(rawValue: Config.userToken)
            try await withCheckedThrowingContinuation { c in
                chatClient.connectUser(userInfo: .init(id: Config.userId, name: Config.userName), token: token) {
                    if let e = $0 { c.resume(throwing: e) } else { c.resume() }
                }
            }
        }
        connectTask = task
        try await task.value
    }
}
```

If the app had separate SwiftUI/UIKit bootstraps, point both at this single stack; the
integration-specific connect call sites (`X.connect()`) keep the same shape.

---

## 3. UI components

### SwiftUI

| Sendbird (`SendbirdSwiftUI`) | Stream (`StreamChatSwiftUI`) |
|---|---|
| `GroupChannelListView()` | `ChatChannelListView(channelListController:title:embedInNavigationView:)` |
| `GroupChannelView(provider: GroupChannelViewProvider(channelURL:))` | `ChatChannelView(channelController: chatClient.channelController(for: cid))` |
| built-in nav + `NavigationView(.stack)` host required | `ChatChannelListView` **embeds its own** nav - pass `embedInNavigationView: false` to host it in your own navigation. Never wrap it in `NavigationStack`/`NavigationView`. |
| `.headerItem { .init().titleView { } }` / `.listItem { .init().channelName { } }` view converters | a custom `ViewFactory` (see Sec. 6) |
| channel-list filtered by member implicitly | `ChannelListQuery(filter: .containMembers(userIds: [currentUserId]))` |

### UIKit

| Sendbird (`SendbirdUIKit`) | Stream (`StreamChatUI`) |
|---|---|
| `SBUGroupChannelListViewController()` / `(channelListQuery:)` | `ChatChannelListVC.make(with: chatClient.channelListController(query:))` |
| `SBUGroupChannelViewController(channelURL:)` / `(channel:)` | `let vc = ChatChannelVC(); vc.channelController = chatClient.channelController(for: cid)` |
| `SBUOpenChannelListViewController()` (open channels) | `ChatChannelListVC` with `ChannelListQuery(filter: .equal(.type, to: .livestream))` |
| `SBUOpenChannelViewController(channelURL:)` | `ChatChannelVC` on a `livestream` channel |
| `vc.leftBarButton` / `headerComponent?.leftBarButton` | standard `vc.navigationItem.leftBarButtonItem` |
| wrap in `UINavigationController` for a representable | same - `UINavigationController(rootViewController: vc)` |

---

## 4. Channels

| Sendbird concept | Stream concept |
|---|---|
| **Group channel** (members) | `messaging` channel type (membership-gated) |
| **Open channel** (public, large audience) | `livestream` channel type (public read/write, anonymous/guest viewers) |
| `channelURL` (string id) | `ChannelId(type: .messaging, id: "...")` (type + id) |
| `GroupChannelCreateParams` + `GroupChannel.createChannel(params:)` | `chatClient.channelController(createChannelWithId: cid, name:, members:, extraData:)` then `synchronize()` |
| distinct channel (`isDistinct = true`, hash of members) | `channelController(createDirectMessageChannelWith: Set<UserId>)` (auto-id) **or** a stable `createChannelWithId` |
| `GroupChannelListQuery` filters | `ChannelListQuery(filter:sort:pageSize:)` with `Filter<ChannelListFilterScope>` (`.containMembers`, `.equal(.type, to:)`, `$in`, ...) |
| empty channels excluded from list by default | Stream lists empty channels too (no starter-message workaround needed) |

Pick the channel **type** by vertical: `messaging` for DMs/support/team, `livestream`
for community/open/live-shopping, `team` for Slack-like. The type carries default
permissions - start from it instead of hand-rolling.

**Open-channel message *layout* (the Sendbird-open-channel look).** This is the trap that looks
done but isn't. Sendbird open channels don't just left-align the bubbles - the **message cell is
a different shape**: a small avatar, the author name in **bold** with a timestamp on top, and the
message text **plainly underneath with NO bubble**, the whole row left-aligned full width. There
are two levels of fix, and **a config flag is not enough**:

- **Config only moves the bubbles.** `MessageListConfig(messageListType: .livestream,
  messageListAlignment: .leftAligned)` (set via `InjectedValues[\.utils].messageListConfig`,
  restored on leave) makes every message left-aligned - but it still renders the **default
  bubbled cell** with the avatar *below* the text. If the original simply left-aligns normal
  bubbles, stop here.
- **A rearranged cell needs a custom item view.** When the cell layout itself is restructured
  (author-on-top, no bubble - the Sendbird open-channel cell), the config can't express that.
  **Override `makeMessageItemView(options:)`** and return your own row (avatar + bold author +
  timestamp, text below, no bubble background, `.frame(maxWidth: .infinity, alignment: .leading)`).
  This is the right call whenever *"the items are rearranged"* - reach for a custom item view, not
  a flag. (It intentionally drops the my-side/their-side split and the default bubble chrome,
  which open channels don't have. You also lose long-press/reactions on that cell - fine for an
  open channel; reproduce them only if the source had them.)

  **Build the custom row from the source SDK's *exact* cell theme - colors AND fonts - not the
  target's semantic palette or an eyeball guess.** Read the source's cell theme values. Sendbird's
  dark open-channel cell (`SBUMessageCellTheme.dark` + `SBUFontSet`) is, verbatim:
  - author name -> `ondark02` = **white @ 50%**, font `caption1` = **12pt bold**
  - message text -> `ondark01` = **white @ 88%**, font `body3` = 14pt regular
  - timestamp -> `ondark03` = **white @ 38%**, font `caption4` = 11pt regular
  - profile image 26pt.

  The point isn't these specific numbers - it's that the design has a deliberate **emphasis
  hierarchy** (message brightest, author muted, timestamp faintest). If you make the author as
  bright as the message (e.g. both `textPrimary`/white), the hierarchy inverts and it reads wrong
  even though every element is "present." Sendbird encodes this with `onDark/onLight` +
  High/Mid/Low-Emphasis tiers; pull the actual tier per element. Sendbird theme source lives at
  `github.com/sendbird/sendbird-uikit-ios` under `Sources/Theme/` (`SBUColorSet.swift`,
  `SBUFontSet.swift`, `SBUTheme.swift`).

  **Grouping gotcha when you build the custom row:** `options.showsAllInfo` marks the message
  Stream shows full info on, but Stream groups **avatar-at-bottom** - `showsAllInfo` (`firstMessageKey`)
  is true for the **newest** message of a same-author run, the *opposite* of Sendbird's
  author-on-top. Keying your author header off `showsAllInfo` tucks the *older* message of a run
  under the previous author (visible misattribution). Inverting it needs neighbour lookup the
  factory doesn't have, so the robust choice is to **show the author header on every message** -
  unambiguous, and a normal open-channel look.

Gotcha: Stream only shows the **author name** (in the *default* bubbled cell) when
`channel.memberCount > 2` (`MessageViewModel.authorAndDateShown`). A public open channel seeded
with **0 members** shows avatars but no names - add several members when seeding community
channels. (A custom `makeMessageItemView` renders the author yourself, so it's unaffected - but
seed members anyway so the header member count looks real.) List open channels with a query
**not** scoped to your membership: `ChannelListQuery(filter: .equal(.type, to: .livestream))`.

---

## 5. Messages & custom attachments

| Sendbird | Stream |
|---|---|
| `channel.sendUserMessage("text")` | `channelController.createNewMessage(text: "text")` |
| `UserMessageCreateParams` + `customType` + `data` (JSON **string**) | `createNewMessage(text:extraData:)` where `extraData: [String: RawJSON]` (structured), or a **custom attachment** (`AnyAttachmentPayload`) |
| read `message.customType` / `message.data` | read `message.extraData["key"]` (a `RawJSON`), or `message.attachments(payloadType:)` |
| file/image via `sendFileMessage` | `createNewMessage(attachments: [try .init(localFileURL:)])` |

**Custom attachment / structured payload.** This is the part most likely to *look* migrated
but render as plain text. Do it as a real **custom attachment**, and mind three traps:

1. Define a custom `AttachmentPayload` and send it as an attachment (NOT message `extraData`):
   ```swift
   struct SupportCard: AttachmentPayload {
       static var type: AttachmentType { .init(rawValue: "support_card") }
       let kind: String; let title: String; let subtitle: String
   }
   channelController.createNewMessage(text: card.title, attachments: [AnyAttachmentPayload(payload: card)])
   ```
   Why not `extraData` + `makeMessageTextView`? Because **`makeMessageTextView` only fires for
   messages with no attachments**; and the message pipeline routes attachments elsewhere.

2. **Register a resolver or the custom slot is never called.** Custom attachments only reach
   `makeCustomAttachmentViewType` if `MessageTypeResolving.hasCustomAttachment` returns true.
   `MessageTypeResolver` is **not subclassable** - conform to the protocol and delegate the
   standard checks to a `MessageTypeResolver()` instance, overriding only `hasCustomAttachment`.
   Register it at init: `StreamChat(chatClient:utils: Utils(messageTypeResolver: MyResolver()))`.
   Then render: `func makeCustomAttachmentViewType(options:) -> some View { ... options.message.attachments(payloadType: SupportCard.self) ... }`.

3. **The server strips unknown custom fields** (both message `extraData` and attachment
   custom fields come back as `custom: {}`). Only KNOWN attachment fields survive - so map your
   payload's fields onto `title` / `text` via `CodingKeys` (`case subtitle = "text"`) and make
   `init(from:)` resilient (defaults for anything that may be dropped). Verify with
   `getstream api QueryChannels --request '{"filter_conditions":{"cid":"..."},"state":true}'`.

4. **Don't send right after `synchronize()`** - it races the local store (`ChannelDoesNotExist`
   / `ChannelNotCreatedYet`). For an **existing** channel use `channelController(for: cid)` (NOT
   `createChannelWithId`, which leaves an existing channel "not created"); let it settle before
   the first programmatic send. User-initiated sends are fine (channel is loaded by then).

> Client `createNewMessage` is the reliable write path for custom data; server-side CLI/REST
> seeding drops custom fields, so seed cross-user/agent demo content but post custom-attachment
> messages from the client.

---

## 6. Theming & view customization

| Sendbird | Stream |
|---|---|
| `SBUColorSet.primaryMain` (global, mutable) | `Appearance.colorPalette.accentPrimary` (+ `navigationBarTintColor`, `chatBackgroundIncoming/Outgoing`) |
| `SBUFontSet.body3` | `Appearance.fontsSwiftUI.body` (SwiftUI) / `Appearance.fonts` (UIKit) |
| `SBUIconSet.iconCreate` | `Appearance.images.composerSend` etc. |
| `SBUTheme.set(theme:)` / `set(colorScheme:)` to regenerate | set the palette on the `Appearance` (no regenerate step) |
| `ColorSet.restoreDefaultColors()` | re-assign a fresh palette |

Where to set it:
- **At init**: `StreamChat(chatClient:appearance:)` (SwiftUI) / `Appearance.default` (UIKit).
- **Per-screen at runtime** (the analog of Sendbird's global mutable `SBUColorSet`, e.g. a
  different accent per integration):
  - SwiftUI: write through the injected palette -
    `var c = InjectedValues[\.colors]; c.accentPrimary = color; InjectedValues[\.colors] = c`
  - UIKit: `Appearance.default.colorPalette.accentPrimary = color` (read when a VC is created).
  - Keep SwiftUI vs UIKit `Appearance` in **separate files** - both modules export an
    `Appearance` type; importing both in one file is ambiguous.

**View customization** - Sendbird's view-converter closures map to Stream's `ViewFactory`:

| Sendbird converter | Stream `ViewFactory` slot |
|---|---|
| channel-list `headerItem.titleView` | `makeChannelListHeaderViewModifier` (or `ChatChannelListView(title:)` for a plain title) |
| channel-list `listItem.channelName/.channelPreview/.coverImage` | `makeChannelListItem` (composite - read the default first, see below) |
| channel `headerItem.titleView` | `makeChannelHeaderViewModifier` *(applied to a divider above the composer - customize the header with `.toolbar`, not inside this modifier)* |
| message `listItem.userMessageView` (text/content only) | `makeMessageTextView` - **delegate to `DefaultViewFactory.shared.makeMessageTextView(options:)` for the non-custom case** so you don't lose default formatting |
| message cell **fully rearranged** (e.g. open-channel author-on-top, no bubble) | `makeMessageItemView(options:)` - replace the whole row. Use this, not a config flag, whenever the *layout* differs (see Sec. 4). |
| input `addButton` (custom attachment menu) | `makeLeadingComposerView` (the leading "+"), **or** a `.toolbar` menu that calls `createNewMessage(extraData:)` |
| input **quick-reply / suggestion chips** | **inside the composer** -> `makeComposerInputView` (rebuild `ComposerInputView` with the chips in a `VStack` above it). A wrap via `makeMessageComposerViewType` puts them *outside/above* the whole bar - usually wrong; chips belong attached to the input. |
| `senderProfileImage` | `makeMessageAvatarView` / custom-avatar guide |

Minimal `ViewFactory`:
```swift
final class SupportFactory: ViewFactory {
    @Injected(\.chatClient) var chatClient
    var styles = RegularStyles()
    static let shared = SupportFactory()
    private init() {}

    @ViewBuilder
    func makeMessageTextView(options: MessageTextViewOptions) -> some View {
        if let card = SupportCard(extraData: options.message.extraData) {
            SupportCardView(card: card)                                   // custom
        } else {
            DefaultViewFactory.shared.makeMessageTextView(options: options) // default
        }
    }
}
// pass it in: ChatChannelView(viewFactory: SupportFactory.shared, channelController: ...)
```
**Composite-slot warning:** overriding `makeMessageItemView` / `makeChannelListItem` / the
composer drops every sub-feature the default rendered (avatar, grouping, reactions, status...).
Read the default view's `body` in the SDK source and reproduce them, or override a narrower slot.

### Composer parity - inventory the source composer button-by-button

The composer is where Stream's defaults differ most from Sendbird's, and the gaps are obvious to
anyone comparing screens. **Don't accept Stream's default composer** - make its button set match
the source's exactly, per integration:

- **Leading button.** Sendbird's is a **"+"** tinted with the accent (the attachment/menu trigger).
  Stream defaults to a **paperclip** - swap it for a "+" (`makeLeadingComposerView`) and tint it.
- **Remove what the source doesn't have.** Sendbird (default config) shows **no GIF/giphy** and
  **no slash-command** button. Stream may show a commands/attachment affordance you must strip.
  Set `Components.default.messageComposerVC`/composer options or override the composer view to drop
  trailing command/giphy buttons.
- **Voice/mic is per-integration.** Sendbird only shows the mic when that integration enabled it
  (`SendbirdUI.config.groupChannel.channel.isVoiceMessageEnabled`). Check each one - e.g. a DM and a
  team channel may enable it while a support/bot/open channel does not - and show/hide Stream's
  voice recording affordance to match. Don't show a mic where the source has none (a common
  complaint), and don't drop it where the source has one.
- **Tint everything** (leading "+", send) with the integration accent, not Stream's default blue.
- **Match placement of extras**: quick-reply/suggestion chips go *inside* the composer (above the
  input), not floating above the whole bar.
- **A custom leading "+" must stay vertically centered with the text field.** The composer row is
  laid out `HStack(alignment: .bottom)`, so a fixed-size custom button (`.frame(width: 36, height:
  36)`) sinks to the bottom and reads as misaligned. Match the **default** button's box so it lands
  in the same place: `Image(...).frame(width: tokens.iconSizeMd, height: tokens.iconSizeMd)
  .padding(tokens.buttonPaddingYLg)` (pull `@Injected(\.tokens)`); the default's padding is exactly
  what centers it on a single line. Don't eyeball a frame.

Inventory the source composer left-to-right and right-to-left and reproduce exactly that set - no
more, no less.

### Avatars - match the source's style, don't invent

If the source app shows the **default grey person-circle** (no profile images uploaded), Stream
must show the same - not a colorful gradient/initials avatar you made up. Match shape (circle vs
rounded-square), size, and the default glyph. And where the source **hides** the avatar entirely
(1:1 support/concierge bot chats often do), hide it in Stream too.

### Message bubble colors - set background AND text, and know SwiftUI != UIKit

Set **four** values, not one (Stream derives nothing from the accent for bubbles):
`chatBackgroundOutgoing`, `chatTextOutgoing`, `chatBackgroundIncoming`, `chatTextIncoming`.
A solid Sendbird-style outgoing bubble needs `chatBackgroundOutgoing = <accent>` **and**
`chatTextOutgoing = .white` - set the background alone and the text stays dark/illegible.

**The UIKit trap:** SwiftUI's message view honors `chatTextOutgoing`, but **UIKit's
`ChatMessageContentView.messageTextColor` ignores it** - it returns `colorPalette.textPrimary`
(dark) for *both* directions. So in `StreamChatUI` the outgoing text is dark on your solid
bubble no matter what you set. Fix by subclassing and registering it:
```swift
final class BrandMessageContentView: ChatMessageContentView {
    override var messageTextColor: UIColor {
        content?.isSentByCurrentUser == true ? appearance.colorPalette.chatTextOutgoing : super.messageTextColor
    }
}
// Components.default.messageContentView = BrandMessageContentView.self
```

### Custom message cells (cards/widgets) in UIKit

To render a structured card in a message cell, subclass `ChatMessageContentView`, register it via
`Components.default.messageContentView`, and in `updateContent()` add your card view to
`bubbleContentContainer` and hide `textView`. Two details that look "off" if missed:
- **Don't nest the card in the default bubble.** Clear it so the card reads as a standalone card:
  `bubbleView?.backgroundColor = .clear; bubbleView?.layer.borderWidth = 0` (for card messages
  only), and give the card its own background/border/cornerRadius/padding.
- **SF Symbol icons won't show at a sane size by default.** Set
  `imageView.preferredSymbolConfiguration = .init(pointSize: 22, weight: .semibold)`, pin an
  explicit `width/height` frame, and raise content-hugging/compression-resistance so the icon
  isn't squeezed to zero by the surrounding stack.

---

## 7. Seeding / demo data

Sendbird's client-side multi-user seeding (connect as user A, then B, then C - test mode
auto-creates them) **does not map** to Stream: the client can only act as the connected
user and can't mint other users.

- **Create users / cross-user messages**: server-side - Stream CLI (`getstream api UpdateUsers`,
  `GetOrCreateChannel`, `UpdateChannel add_members`, `SendMessage` with `user_id`) or your backend.
- **Channels the current user owns + that user's own messages**: the client can do these
  (`channelController(createChannelWithId:)`, `createNewMessage`). Keep a thin client-side
  "ensure my channels exist" step if the original app self-seeded.

Document this in the migrated app; don't try to reproduce client-side impersonation.

---
