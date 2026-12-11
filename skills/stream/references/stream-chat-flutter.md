# Stream Chat - Flutter Quick Reference

Prebuilt Flutter UI widgets (`stream_chat_flutter` v10 Latest) re-exporting `stream_chat_flutter_core` and `stream_chat`.

## Install & Setup

Add `stream_chat_flutter` (v10; requires Flutter >= 3.44 / Dart >= 3.12 for recent 10.x). Do not also add `stream_chat_flutter_core` or `stream_chat` -- both are re-exported:

```bash
flutter pub add stream_chat_flutter
# Optional (not re-exported; import explicitly):
# flutter pub add stream_chat_persistence stream_chat_localizations
```

Platform setup:
- **iOS**: set deployment target >= 15.0 in `ios/Runner.xcodeproj/project.pbxproj`, and add `NSCameraUsageDescription`, `NSPhotoLibraryUsageDescription`, `NSPhotoLibraryAddUsageDescription`, `NSMicrophoneUsageDescription`, `NSDocumentsFolderUsageDescription` to `ios/Runner/Info.plist`.
- **Web**: add `oncontextmenu="return false;"` on `<body>` in `web/index.html`.
- **macOS**: add `com.apple.security.network.client` and `com.apple.security.files.user-selected.read-write` entitlements.
- **Flutter 3.50+**: import `package:flutter/material.dart` (not `material_ui.dart`) so Stream widgets find `Material` and `MaterialLocalizations`.

## Client Init & Connect User

Create `StreamChatClient` once before `runApp`, await `connectUser` / `connectUserWithProvider`, and wrap the app tree in `StreamChat`:

```dart
import 'package:flutter/material.dart';
import 'package:stream_chat_flutter/stream_chat_flutter.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  const apiKey = String.fromEnvironment('STREAM_API_KEY');
  final client = StreamChatClient(apiKey, logLevel: Level.INFO);

  // Production: connectUserWithProvider auto-refreshes expiring backend JWTs
  await client.connectUserWithProvider(
    User(id: 'jane', name: 'Jane Doe'),
    (userId) => AuthApi.fetchStreamToken(userId),
  );
  // Static token alternative: await client.connectUser(user, userToken);

  runApp(MyApp(client: client));
}

class MyApp extends StatelessWidget {
  const MyApp({super.key, required this.client});
  final StreamChatClient client;

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      builder: (context, child) => StreamChat(client: client, child: child!),
      home: const ChannelListPage(),
    );
  }
}
```

On logout, call `await client.disconnectUser(flushChatPersistence: true)` (if using offline persistence, attach `client.chatPersistenceClient` **before** `connectUser`) and wait for completion before connecting another user.

## Drop-In UI

Store `StreamChannelListController` as a `late final` field on `State` and dispose it in `dispose()`. Use `StreamChannelListView` -> `StreamChannel` -> `StreamChannelPage` (or compose `StreamChannelHeader` + `StreamMessageListView` + `StreamMessageComposer`):

```dart
class ChannelListPage extends StatefulWidget {
  const ChannelListPage({super.key});
  @override
  State<ChannelListPage> createState() => _ChannelListPageState();
}

class _ChannelListPageState extends State<ChannelListPage> {
  late final _controller = StreamChannelListController(
    client: StreamChat.of(context).client,
    filter: Filter.in_('members', [StreamChat.of(context).currentUser!.id]),
    channelStateSort: const [SortOption<ChannelState>.desc('last_message_at')],
  );

  @override
  void dispose() { _controller.dispose(); super.dispose(); }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: const StreamChannelListHeader(),
    body: StreamChannelListView(
      controller: _controller,
      onChannelTap: (channel) => Navigator.push(
        context,
        MaterialPageRoute(
          builder: (_) => StreamChannel(channel: channel, child: const StreamChannelPage()),
        ),
      ),
    ),
  );
}
```

For composed channel + thread pages, pass `threadBuilder: (_, parent) => StreamChannel(channel: channel, child: StreamThreadPage(parent: parent!))` to `StreamMessageListView`. Theme via `StreamTheme` in `MaterialApp.theme.extensions` (`StreamColorScheme.light()` / `.dark()`).

## Channels, Messages & Events

```dart
// Create and watch channel (watch() creates if missing and subscribes to realtime events)
final channel = client.channel('messaging', id: 'general', extraData: {'name': 'General', 'members': ['jane', 'bob']});
await channel.watch();

// Send message with attachment, mentions, extraData, and react (v10 takes Reaction object)
final res = await channel.sendMessage(Message(
  text: 'Check this out @bob',
  attachments: [Attachment(type: 'image', assetUrl: 'https://example.com/a.png', extraData: {'width': 800})],
  mentionedUsers: [User(id: 'bob')],
  extraData: {'priority': 'high'},
));
await channel.sendReaction(res.message, Reaction(type: 'like'));

// Listen to events (always cancel StreamSubscription in dispose())
final sub = channel.on(EventType.messageNew).listen((e) => debugPrint(e.message?.text));
final connSub = client.on(EventType.connectionRecovered).listen((_) { /* re-query standalone channels */ });
await sub.cancel();
await connSub.cancel();
```

## Common Pitfalls

- **Controller created in `build()`**: always keep `StreamChannelListController` / `StreamMessageComposerController` in `State` (`late final`) and call `dispose()`; creating one in `build()` loops network calls.
- **`Filter.in_` and `channelStateSort`**: filter uses trailing underscore (`Filter.in_('members', [id])`) and sort uses `channelStateSort:`; `channel.state` is `null` before `watch()` / `query()`.
- **Reconnect recovery**: `StreamChat` wraps `StreamChatCore` which sets `recoverStateOnReconnect = false`; re-query standalone watched channels on `EventType.connectionRecovered`.
- **Slot override recursion**: in `StreamComponentBuilders` overrides, wrap `DefaultStreamMessageItem` / `DefaultStreamMessageBubble` / `DefaultStreamMessageComposer` -- returning the public widget causes infinite recursion.
- **Permissions vs CLI seeding**: client calls enforce channel-type permissions (`read-channel`, `add-own-channel-membership`), while server/CLI calls bypass them; ensure the token user is a channel member.
- **AI assistants / bots**: do not use `stream_chat_flutter_ai`'s `AIConversationView` for the agent session; use Stream Agents (`stream_agents_ui`, `stream_agents_voice`).

## Deeper Docs

```bash
d=$(getstream docs chat-sdk/flutter)    # Latest Flutter UI SDK (v10); or chat-sdk/flutter/v9
c=$(getstream docs chat/flutter-dart)   # Low-level Dart Chat API, filters, events
```
