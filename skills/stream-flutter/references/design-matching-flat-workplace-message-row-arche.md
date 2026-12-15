# design-matching - Flat workplace message-row archetype (avatar-top, author|status|timestamp header, bottom reactions, thread summary)

Part of [`design-matching.md`](../design-matching.md).

## Flat workplace message-row archetype (avatar-top, author|status|timestamp header, bottom reactions, thread summary)

Flat **workplace** chat (left-aligned rows, no bubbles) is **still a components job** (channel list -> message list -> composer - stay on `stream_chat_flutter`, not `stream_chat_flutter_core`), but the message **row** is a structurally different shape from a messenger bubble, so you override the `messageItem` component builder (or the top-level `messageBuilder` on `StreamMessageListView`) and reproduce its sub-features (the "composite widget" rules below apply in full - read `StreamMessageItem` + `DefaultStreamMessageItem` in the pinned source and reuse its sub-widgets; the most-dropped element is the incoming avatar + grouping). The canonical workplace row, leading->trailing / top->bottom:

- **No incoming/outgoing split, no bubbles.** Every message renders **identically, left-aligned, full-width**, regardless of sender - do **not** mirror the current user's messages to the right or draw a bubble fill. This is the biggest departure from the messenger archetype: **ignore `message.user!.id == currentUser.id` for layout.**
- **Avatar: rounded-square (not a circle), top-leading**, aligned to the **first text line** - not vertically centered on the whole row. `StreamUserAvatar` renders **circular** and its size is a fixed `StreamAvatarSize` bucket, so a rounded-square avatar at a measured size needs a small custom widget - a `ClipRRect(borderRadius: BorderRadius.circular(6))` around the user's image (`CachedNetworkImage` / `NetworkImage`) with an initials fallback. Match the measured size exactly.
- **Header line (one row):** **author name** (bold) | optional **custom status** (emoji/badge, usually from `user.extraData`) | **timestamp** (compact, e.g. "9:41 AM"). Workplace shows it on the **first message of each grouped run**, inline with the name. Measure each role's weight separately (name `FontWeight.w600`/`w700`, time light/secondary) per "Weight is its own dimension."
- **Body + attachments** below the header, **indented to align under the name** (not under the avatar). Render the body with `StreamMessageText` (re-exported unprefixed by `stream_chat_flutter`) - it handles markdown, mentions, and links; it takes a raw markdown string as its positional argument - `StreamMessageText(text)` (see the reuse note in the Composite-override inventory below for building that string), so don't hand-roll the text spans. **Attachments: render via the SDK default pipeline (see "Attachments" below), overriding only the one type the reference restyles - never hand-roll every type or drop one.**
- **Reactions row at the BOTTOM** as attached pill chips (emoji + count), left-aligned under the body -> build a `Wrap` of pills reading from `message.reactionGroups`, and use `StreamTheme.reactionsTheme` for pill fill/border/text style. **Keep the emoji -> reaction-type mapping in one place** - the `reactionIconResolver` on `StreamChatConfigurationData`, which the stock row, picker and detail sheet read; custom pills resolve through `StreamChatConfiguration.of(context).reactionIconResolver`.
- **Thread-reply summary** under the message (participant avatars + "N replies" [+ last-reply time]) -> reuse `StreamMessageReplies`, which already renders a participant avatar stack + count; pass your own rounded-square avatar widgets as `avatars`, set `maxAvatars`, and `showConnector: false`, aligned under the body (not double-indented). `message.threadParticipants` carries all participants. Open the thread the same way the default does - Flutter's clean path is to call `Navigator.push(context, MaterialPageRoute(builder: (_) => StreamChannel(channel: channel, child: StreamThreadPage(parent: message))))` (matches the `threadBuilder` you wire on `StreamMessageListView`).
- **Grouping:** consecutive messages from the same author in a short window render **compact** - avatar + name + status hidden, body only. Inside a `messageItem` builder, read `StreamMessageLayout.of(context)` to get the alignment + placement info the default row uses (re-exported unprefixed by `stream_chat_flutter`). Use its `stackPosition` to drive your row's avatar/name visibility (the default row uses `messageItemTheme.avatarVisibility` / `metadataVisibility`) and to indent grouped messages.

Measure the row exactly like any other region (avatar size + corner radius, header font weights/sizes, body indent, reaction-pill size, vertical rhythm) - "a left-aligned name + text" is not the spec.

**Threads are first-class in workplace apps - wire and match them, don't leave them default-styled.** The reply summary on the row, the thread screen's chrome (`StreamThreadHeader(parent: parent)`), and, if in scope, the thread list are all part of the workplace design. Decompose and match each; shipping the SDK default thread UI while the rest is themed is the same "known gap" failure the composer usually is.

**The header is custom too** (typically a workspace/channel title + member-count subtitle + trailing actions) -> build your own `AppBar` in `Scaffold(appBar: ...)`.

## Attachments

**Default-first.** Render attachments through the SDK's default builder pipeline and override only the one type the reference restyles. "Match every region" (Step 1) does NOT mean hand-building every type - for attachments, *the default IS the match*. Hand-rolling per-type widgets and returning nothing for the types you skipped is a silent drop that ships unnoticed unless your seed data has every type (Step 5). **Never render an unhandled type as an empty widget.**

Works for a keep-default row AND a fully custom row - prepend a custom builder for the one type you're restyling; the rest fall back to defaults:

**Delegate the tap behavior to the SDK when you can.** A keep-default row (`StreamMessageItem.fromProps` / the `attachmentBuilders:` prop) renders through `StreamMessageContent` -> `StreamMessageAttachments`, which routes every tap for you - media opens the full-screen gallery, links/files open the URL. Prefer this whenever the row can stay default.

When you hand-build the row you reconstruct the pipeline (the SDK's `StreamMessageAttachments` / `AttachmentWidgetCatalog` are internal), so reconstruct its **tap routing** alongside its rendering. Route by type: `file`/`urlPreview` -> `launchURL`; `image`/`video`/`giphy` -> the full-screen gallery via the exported `StreamMediaGalleryPreview`:

```dart
// Route taps exactly as the default row does.
void onAttachmentTap(Message message, Attachment attachment) {
  final type = attachment.type;
  if (type == AttachmentType.file || type == AttachmentType.urlPreview) {
    final url = attachment.assetUrl ?? attachment.titleLink ?? attachment.ogScrapeUrl ?? '';
    launchURL(context, url);
    return;
  }
  // Image / video / giphy: open the full-screen media gallery.
  final media = message.toMediaGalleryAttachments(
    filter: (it) => const [
      AttachmentType.image,
      AttachmentType.video,
      AttachmentType.giphy,
    ].contains(it.type),
  );
  final index = media.indexWhere((it) => it.attachment.id == attachment.id);
  Navigator.of(context).push(
    MaterialPageRoute(
      builder: (_) => StreamChannel.value(
        channel: StreamChannel.of(context).channel,
        child: StreamMediaGalleryPreview(
          attachments: media,
          initialIndex: index < 0 ? 0 : index,
        ),
      ),
    ),
  );
}

final builders = StreamAttachmentWidgetBuilder.defaultBuilders(
  message: message,
  onAttachmentTap: onAttachmentTap,
  customAttachmentBuilders: [const MyLinkBuilder()], // override ONE type; rest stay default
);
final grouped = <String, List<Attachment>>{};
for (final attachment in message.attachments) {
  final type = attachment.type;
  if (type != null) (grouped[type] ??= <Attachment>[]).add(attachment);
}
for (final builder in builders) {
  if (builder.canHandle(message, grouped)) {
    return builder.build(context, message, grouped) ?? const SizedBox.shrink();
  }
}
return const SizedBox.shrink();
```

- The media builders render the media and invoke `onAttachmentTap` on tap - the gallery-open lives in the routing you supply (or, on a default row, in the SDK's wrapper). Pass the handler above to wire it, so images/videos open the gallery and links open the URL. **Confirm both by tapping: an image opens the gallery, a link opens the URL.**
- `defaultBuilders` covers **every** type (poll | mixed | gallery | file | giphy | image | video | voice | link | unsupported | fallback), so nothing drops.
- `customAttachmentBuilders` are **prepended**, so a custom `canHandle` must be **scoped** (e.g. url-only: `attachments.length == 1 && attachments.containsKey(AttachmentType.urlPreview)`) so it takes over only that one type and mixed messages keep the default media rendering. A builder is `class X extends StreamAttachmentWidgetBuilder` with `canHandle` + `build`.
- **Polls live on `message.poll`, not `message.attachments`** - gate the whole attachment block on `message.attachments.isNotEmpty || message.poll != null`. The poll still renders through the loop above even though `grouped` is built only from `message.attachments`: the `PollAttachmentBuilder`'s `canHandle` reads `message.poll` directly, so it matches on a poll-only message with an empty `grouped`.

Use the per-type slot table below only for a **global** restyle of one type.

| Design region | Entry point | Notes |
|---|---|---|
| Image/photo grid (1/2/3/4+ collage) | Handled by the default attachment rendering - this is already the correct layout for most designs. Restyle via `StreamTheme.messageItemTheme.attachment` (a `StreamMessageAttachmentStyle`) for tint/border/padding. To swap the rendering entirely: `streamChatComponentBuilders(imageAttachment: (context, props) => ..., galleryAttachment: (context, props) => ...)`. | - |
| Video + media viewer | In-message: `streamChatComponentBuilders(videoAttachment: ..., mediaGallery: ..., mediaGalleryPreview: ...)`. Full-screen viewer: the core `mediaViewer` slot. Theme the viewer chrome via `StreamTheme.mediaViewerTheme`. | - |
| File / giphy / link / voice / poll / unsupported (in-message) | One override per type: `streamChatComponentBuilders(fileAttachment: ..., giphyAttachment: ..., linkPreviewAttachment: ..., voiceRecordingAttachment: ..., pollAttachment: ..., unsupportedAttachment: ...)`. To restyle (not replace) the rendered attachment, use `StreamTheme.messageItemTheme.attachment` (as with the image grid above); the voice-recording bubble also has its own composite theme, `StreamChatThemeData.voiceRecordingAttachmentTheme`. | **Do NOT reach for the `StreamTheme.messageComposer*AttachmentTheme` tokens here** (`messageComposerFileAttachmentTheme`, `messageComposerLinkPreviewAttachmentTheme`, `messageComposerMediaAttachmentTheme`, ...) - those style the **composer-side previews** (the attachment chips shown *before* sending), not these received in-message attachments. |
| Per-message override (only some messages) | `StreamMessageListView.messageBuilder` -> construct `StreamMessageItem.fromProps(props: defaultProps.copyWith(attachmentBuilders: [MyBuilder()]))`. Use this when the swap is per-message; use component builders when it's global. | - |
