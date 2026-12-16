# design-matching - Grounding greps - per-slot source inventories

Part of [`design-matching.md`](../design-matching.md).

## Grounding greps - per-slot source inventories

Run these against the `$CHAT` / `$CORE` roots resolved in **Step 3** to enumerate every slot, prop, and theme field - and read the two caveats below **before concluding any member is missing**.

```bash
# $CHAT and $CORE = the two resolved <package>/lib/src roots (Step 3).

# every slot on StreamChatThemeData
grep -nE "^\s+final \w+" "$CHAT/theme/stream_chat_theme.dart"

# every prop on StreamMessageItem + StreamMessageItemProps
grep -nE "this\." "$CHAT/message_widget/stream_message_item.dart" | head -80

# every prop on StreamMessageComposer
grep -nE "this\." "$CHAT/message_input/stream_message_composer.dart" | head -80

# every per-slot MessageComposer*Props (leading / trailing / input / inputLeading / inputCenter / inputTrailing / inputHeader)
grep -nE "^class Message|^  final " "$CHAT/components/message_composer/message_composer_component_props.dart" | head -80

# CHAT composite slots - every registration slot on streamChatComponentBuilders(...)
grep -nE "StreamComponentBuilder<" "$CHAT/components/stream_chat_component_builders.dart" | head -40

# CORE leaf slots - every named slot on the StreamComponentBuilders factory (messageBubble / messageText / reactions / reactionPicker / mediaViewer / jumpToUnreadButton / textInput / avatar / ...)
grep -nE "StreamComponentBuilder<" "$CORE/factory/stream_component_factory.dart"

# every builder / config field on StreamMessageListView
grep -nE "this\." "$CHAT/message_list_view/message_list_view.dart" | head -60
grep -nE "this\." "$CHAT/message_list_view/stream_message_list_view_builders.dart" | head -40
grep -nE "this\." "$CHAT/message_list_view/stream_message_list_view_configuration.dart" | head -40

# StreamTheme (foundation layer) - messageItemTheme + all component themes
grep -nE "^  final " "$CORE/theme/stream_theme.dart" | head -40
grep -nE "^  final |this\." "$CORE/theme/components/stream_message_item_theme.dart" | head -40
```

> **Do NOT conclude "no `copyWith` / no such field" from grepping the hand-written `.dart` alone - much of the theming API is CODE-GENERATED into a sibling part file.** `StreamTheme`, `StreamColorScheme`, the `*ThemeData` classes, and the `*Props` classes are typically declared `with _$ClassName` and pull their `copyWith`, `lerp`, and per-field constructor params from a generated `part` file (`*.g.theme.dart` / `*.g.dart`) - those members are **not** in the file you grepped above. Before deciding a method/field is missing, check for a `part '...g.theme.dart';` (or `part '...g.dart';`) directive at the top of the hand-written file and read that part file too (look for `mixin _$ClassName`). This is exactly how `StreamTheme.light().copyWith(...)` and `StreamColorScheme.light().copyWith(...)` are valid despite `copyWith` being absent from `stream_theme.dart` / `stream_color_scheme.dart`. **Confirm the actual member/param list against the generated part file in the pinned version rather than assuming** - the codegen convention is common here but verify it per class.

> **Verify a widget is EXPORTED, not merely present in `src/`, before you `import` and use it.** Reading the SDK source surfaces widgets that live under `lib/src/` and are used *internally* - e.g. `StreamMessageAttachments`, and the chat-level `StreamMessageText(message: ...)` - but are **not re-exported by the package barrel**, so app code can't import them. Confirm every widget **against the barrel exports**, not just the source: `grep -n "export" .../lib/stream_chat_flutter.dart`.
>
> **One caveat from reading source: ignore the `core.` prefix you'll see on foundation widgets there.** The SDK internally aliases `import 'package:stream_core_flutter/chat.dart' as core;`, so its own files write `core.StreamMessageText`, `core.StreamReactions`, etc. **App code never does this.** `stream_chat_flutter` re-exports those foundation widgets, so import only `package:stream_chat_flutter/stream_chat_flutter.dart` and use them **unprefixed** - `StreamMessageText(text)`, not `core.StreamMessageText(text)`. Copying the prefix into app code is a compile error (`Undefined name 'core'`), and adding a `stream_core_flutter` import to make it resolve trips `depend_on_referenced_packages` (it's a transitive-only dep). There's no ambiguity to prefix around: the internal chat `StreamMessageText(message: ...)` isn't exported, so the only `StreamMessageText` in app scope is the core one, which takes a raw markdown string positionally.

Read the **default widget** the slot returns before overriding - for the message row that's `DefaultStreamMessageItem` in `stream_message_item.dart` and its message-content composition (in `message_widget/components/`); for the composer, the default composer state in `stream_message_composer.dart` and each `Default*` in the `components/message_composer/*.dart` files. Then reuse the SDK's public sub-widgets, or reconstruct the whole row with `StreamMessageItem.fromProps(props: defaultProps.copyWith(...))` - that keeps grouping, deleted-state, ephemeral messaging, and read receipts intact. See the **Composite-override inventory** above for the principal composed parts and how to reuse them - but treat that list as a starting point, not an inventory: enumerate the rest from the default's `build()` as above.
