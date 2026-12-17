# Stream Chat - Flutter (Dart)

**Docs lead:** Always fetch and search `getstream docs chat-sdk/flutter` before writing code:

```bash
d=$(getstream docs chat-sdk/flutter)
getstream docs search chat-sdk/flutter "<symbol or topic>" --limit 6
```

## Non-Negotiable Flutter Pitfalls

1. **Packages & exports:** Install `stream_chat_flutter` (v10+, which re-exports `stream_chat_flutter_core`, `stream_chat`, and `stream_core_flutter`). Import `stream_chat_persistence` and `stream_chat_localizations` explicitly if needed.
2. **Client lifetime & widget tree:** Create `StreamChatClient(apiKey)` **once** before `runApp` (or in app-scoped DI), never inside `build()`. `await client.connectUser(User(id: ...), token)` (or `connectUserWithProvider` for refreshable tokens) before showing chat UI, and wrap `MaterialApp` via `builder: (context, child) => StreamChat(client: client, child: child!)`.
3. **Controllers & disposal:** Store `StreamChannelListController` and other controllers as `late final` fields on `State` (never inside `build()`), and call `dispose()` on them and cancel stream subscriptions in `State.dispose()`. On account switch, `await client.disconnectUser()` before connecting the next user.
4. **Prebuilt UI & no wrappers:** Use `StreamChannelListView`, `StreamChannel`, `StreamMessageListView`, and `StreamMessageInput` (non-`const` widget - never prefix with `const`) directly (no `ChatManager` wrapper classes). Preserve existing navigation (`GoRouter`, `Navigator`) and state management (`Riverpod`, `Bloc`, `Provider`).
5. **Auth & isolates:** Never ship `STREAM_API_SECRET` or dev tokens in production. Stream callbacks and futures already complete on the main isolate - do not wrap Stream calls in `compute()` or `Isolate.spawn()`.
6. **Design matching & custom UI:** For pixel-exact reference designs or bespoke `stream_chat_flutter_core` UI, read [`../design-matching/flutter.md`](../design-matching/flutter.md).
