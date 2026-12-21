# Stream Chat - Flutter (Dart)

**Docs lead:** Read the start pages first, write the code from them, then verify what they do not show in ONE search:

```bash
cat "$(getstream docs chat-sdk/flutter stream-chat-flutter/introduction.md)"   # dependency, client, widget tree, first two screens
cat "$(getstream docs chat-sdk/flutter basics/installation.md)"                # lower-level and optional packages
getstream docs search chat-sdk/flutter "<A> <B> <C>" --limit 6
```

## Non-Negotiable Flutter Pitfalls

1. **Packages and exports:** Install `stream_chat_flutter` (v10+, which re-exports the core and low-level packages). Add `stream_chat_persistence` and the localizations package explicitly if needed (`basics/installation.md`).
2. **Client lifetime and widget tree:** Create the chat client **once** before the app runs (or in app-scoped dependency injection), never in a build method. Connect the user (with a token provider for refreshable tokens) before showing chat UI, and wrap the app's widget tree in the SDK's root widget through the app builder (`guides/initialize-stream-chat-widget-tree.md`).
3. **Controllers and disposal:** Keep list controllers and other SDK controllers as fields of the widget's state (never created in a build method); dispose them and cancel stream subscriptions when the state is disposed. On account switch, disconnect the user before connecting the next one.
4. **Prebuilt UI and no wrappers:** Use the SDK's channel list, channel, message list and message composer widgets directly, with no manager classes around them. v10 renamed several of them: take widget names from the introduction page, not from memory. Preserve the project's navigation and state management.
5. **Auth and isolates:** Never ship `STREAM_API_SECRET` or dev tokens in production. Stream callbacks and futures already complete on the main isolate - do not move Stream calls to another isolate.
6. **Design matching and custom UI:** For pixel-exact reference designs or bespoke UI on the core package, read [`../design-matching/flutter.md`](../design-matching/flutter.md).
