# design-matching - Attachments

Part of [`design-matching.md`](../design-matching.md).

### Attachments
| Design region | Slot(s) / token | Docs page |
|---|---|---|
| Image/photo grid (collage is **already default**) | `makeImageAttachmentView` (default `MessageMediaAttachmentsContainerView`) | `message-components/attachments.md` |
| Video + media viewer | `makeVideoAttachmentView`, `makeMediaViewer`, `makeMediaViewerFooterView`, `makeMediaViewerToolbarModifier` | attachments |
| File / giphy / link / custom | `makeFileAttachmentView`, `makeGiphyAttachmentView`+`makeGiphyBadgeViewType`, `makeLinkAttachmentView`, `makeCustomAttachmentViewType` | attachments |
| Attachment tint | theming: `chatBackgroundAttachmentOutgoing`/`Incoming` | theming |

### Composer (inspect every sub-slot - it usually differs)

**Know the actual structure before picking slots (verified in `MessageComposerView.swift`).** The composer is a single `HStack`:

```
[ makeLeadingComposerView ] [ makeComposerInputView ] [ makeTrailingComposerView ]
                                      |
                          rounded field, and INSIDE it on the trailing edge:
                          makeComposerInputTrailingView  ->  TrailingInputComposerView
                          which IS the send / voice-record / confirm-edit / slow-mode button
                          (it switches by state: .creating(hasContent)->send, .allowAudioRecording->mic,
                           .editing->confirm, .slowMode->cooldown)
```

Two facts this implies, and the mistakes they cause:
- **The send button and the voice-record mic live *inside* the field** (`makeComposerInputTrailingView`), **not** in `makeTrailingComposerView` (which is `EmptyView` by default). So if the target puts the mic/camera/send to the **right of the field** (WhatsApp/iMessage), overriding only `makeTrailingComposerView` leaves the real send/mic in the wrong place (in-field) - you get a duplicate or a misplaced control. To move them, **either** override `makeComposerInputTrailingView` (replace the in-field control) **or** override `makeMessageComposerViewType` and lay out `leading | input | trailing` yourself. **Whichever you override, reproduce ALL of `TrailingInputComposerView`'s states** (send / voice / confirm-edit / slow-mode) - dropping them silently breaks sending, voice notes, editing, or slow mode.
- **Defaults are NOT automatically the target's design.** The leading `+` is the SDK's `composerAdd` glyph and the in-field mic is the SDK voice button - compare each glyph, size, and **placement** against the screenshot. Restyle glyphs via `Appearance.images` (e.g. `composerSendButton`, `composerAdd`), button chrome via `styles.makeComposerButtonViewModifier`, the field container via `styles.makeComposerInputViewModifier`, and rearrange via the slots above. An **emoji/sticker button inside the field** (common in WhatsApp/Telegram) is *not* a default - add it by overriding the input view (`makeComposerInputView`) so the text field, the sticker glyph, and the in-field send/voice all coexist.
- **The closures you need to move send/voice are not in every slot - check the Options first, then reuse the public input view.** A recurring trap: `makeTrailingComposerView` (right of the field) often receives only `enabled`/`cooldownDuration`/`onTap` - it has **no** `startRecording`/`stopRecording`/recording-state bindings, and the view-model's record/send methods are not public - so you **cannot** build a functional voice/camera button there. The send/voice closures (`sendMessage`, `startRecording`, `stopRecording`, `hasContent`, recording state) live on **`makeComposerInputView`'s Options** (and `makeComposerInputTrailingView`'s). So the clean recipe to put a functional camera/mic/send cluster to the **right of the field on the background** (not inside it):
  1. Override `makeComposerInputView` and return `HStack { ComposerInputView(factory: self, <all options fields>); YourRightCluster(...) }` - **reuse the public `ComposerInputView` verbatim** so text entry, quoted/edited banners, attachment + voice-recording previews and drafts keep working; you only add the cluster beside it.
  2. Override `makeComposerInputTrailingView` to return just the in-field glyph the design shows there (e.g. a sticker), which removes the default in-field send/voice so it isn't duplicated.
  3. Build `YourRightCluster` from the options' closures: `hasContent ? sendButton(onTap: sendMessage) : (camera + holdToRecordMic(startRecording/stopRecording))`. Reproduce **all** the states the default carried (send / voice / confirm-edit / slow-mode) - confirm them against `TrailingInputComposerView` in the pinned source.
  Verify the exact slot->closure mapping in the source for the pinned version (the Options structs move between versions); the principle - *find which slot actually carries the send/record closures, then host your custom layout there and reuse the SDK input view* - is what generalizes.

**The composer is the highest-detail region - budget real attention to it and pass a literal pixel checklist, because users inspect it closely.** A composer that is "recognizably a messenger composer" but off on these points is a FAIL, not done:
- [ ] **Container background** of the whole composer bar - did you actually apply it? If you wrote a custom `Styles` and skipped `makeComposerViewModifier`, the bar is **white** (the #1 composer miss). Set it to match the reference.
- [ ] **Input-field background, border, corner radius, height - MEASURED, set via config.** Extract the field's real height + glyph sizes from the reference (script above) - the field is usually **shorter than the default `inputViewMinHeight = 40`** (~30-34pt for WhatsApp; leaving it 40 makes the composer too tall and the controls look oversized), and the controls are **smaller** than you'd guess (~18-22pt) and often **thinner-stroked**. Set the height via `utils.composerConfig.inputViewMinHeight`/`inputViewCornerRadius` (see the dimensions section), keep the field border **subtle** (the reference's is barely visible), size buttons to the measured glyph sizes + match their weight, and frame buttons to the field height so they vertically center.
- [ ] **Every glyph is the EXACT one in the reference - do not substitute a lookalike.** A sticker (peeling-square) is **not** `face.smiling`; a paper-plane send is not an up-arrow. If no SF Symbol matches, use `Appearance.images` or a bundled asset. Match each glyph's **size, weight, and color** too.
- [ ] **Vertical alignment / centering of each button against the field.** The composer HStack is `alignment: .bottom`, so fixed-size glyphs sit on the field's baseline unless you align them - a `+` that looks too low/high or off-center is a classic miss. Center each button to the field (match the reference's optical alignment), not just `.padding(.bottom, n)`.
- [ ] **Horizontal spacing/order** of `+`, field, in-field glyph, and the right-side cluster.
- [ ] **Both states render correctly** - at rest (camera/mic) and typing (send), plus edit/quote/slow-mode/voice-recording.
- [ ] **Glassy / floating designs (workplace, iOS 26):** is the composer using `LiquidGlassStyles` (floating glass field + glass buttons, no opaque bar)? Or - if the reference composer is **docked** - is glass applied selectively while keeping `composerPlacement = .docked`? Don't ship a flat opaque bar when the reference is glass (see the Liquid Glass section). Verify the glass actually renders on an **iOS 26** simulator (it's a no-op on older OS).

Decompose the composer in BOTH states - **at rest** (no text: leading `+`, field, any in-field/right-side buttons, mic) and **typing** (send replaces mic) - they render different sub-views. Then route each region:

| Design region | Slot | Default behavior | Docs page |
|---|---|---|---|
| Leading button(s) (e.g. WhatsApp `+`) | `makeLeadingComposerView` | attachment picker trigger | `chat-channel-components/message-composer-overview.md` |
| Input field container | `makeComposerInputView`, `makeComposerTextInputView` | rounded input + inline attachments | message-composer-overview |
| Icons inside field, trailing (e.g. sticker) + **send/voice/edit/slow-mode** | `makeComposerInputTrailingView` | **carries send + voice-record + confirm-edit + slow-mode** (composite - reproduce all states) | message-composer-overview |
| Buttons right of field (e.g. camera + mic) | `makeTrailingComposerView` | **empty by default** | message-composer-overview |
| Send button | `makeSendMessageButton` | send arrow | message-composer-overview |
| Whole composer (relayout: mic outside field, etc.) | `makeMessageComposerViewType` | full composer | `swiftui-cookbook/custom-composer.md` |
| Voice recording | `makeComposerVoiceRecordingInputView`, `makeVoiceRecordingView` | voice UI | `voice-recording.md` |
| Edit / quote states | `makeComposerEditedMessageView`, `makeConfirmEditButton`, `makeComposerQuotedMessageView` | edit/quote banners | message-composer-overview |
| Attachment pickers | `makeAttachmentPickerView`, `makeAttachmentTypePickerView`, `makeAttachmentMediaPickerView`, `makeAttachmentFilePickerView`, `makeAttachmentCameraPickerView`, `makeAttachmentCommandsPickerView`, `makeAttachmentPollPickerView`, `makeCustomAttachmentPickerView`, `makeCustomAttachmentPreviewView` | system pickers | `chat-channel-components/message-composer.md`, `composer-commands.md` |
| Command suggestions | `makeSuggestionsContainerView` | slash-command list | composer-commands |

### Channel list
| Design region | Slot | Docs page (`.../swiftui/channel-list-components`) |
|---|---|---|
| Header / top | `makeChannelListHeaderViewModifier`, `makeChannelListTopView` | `channel-list-header.md` |
| Item / background / divider | `makeChannelListItem`, `makeChannelListItemBackground`, `makeChannelListDividerItem` | `channel-list-item.md` |
| Avatar | `makeChannelAvatarView` | `channel-list-item.md` |
| Swipe actions | `makeLeadingSwipeActionsView`, `makeTrailingSwipeActionsView` | `swipe-actions-channels.md` |
| Search results | `makeChannelListSearchResultItem`, `makeSearchResultsView` | `channel-list-search.md` |
| Footer / empty / loading | `makeChannelListFooterView`, `makeChannelListStickyFooterView`, `makeEmptyChannelsView`, `makeChannelLoadingView` | `helper-views.md` |

### Theming tokens worth knowing (Appearance.ColorPalette, "Chat" section)
`chatBackgroundIncoming/Outgoing`, `chatBackgroundAttachmentIncoming/Outgoing`, `chatBorderIncoming/Outgoing`, `chatBorderOnChatIncoming/Outgoing`, `chatTextIncoming/Outgoing`, `chatTextLink`, `chatTextSystem`, `chatTextTimestamp`, `chatTextUsername`. Plus `Appearance.Fonts`/`FontsSwiftUI` and `Appearance.Images` (icon glyphs - e.g. `composerAdd`, `composerSendButton`). Apply via `StreamChat(chatClient:appearance:)`.

### Styles modifiers worth knowing (the `Styles` protocol on `factory.styles`)
For **padding, insets, corner radius, border, and container chrome** - which theming and `ViewFactory` cannot touch:
`makeMessageViewModifier` (the message bubble: bg/corners), `makeMessageAttachmentsViewModifier` (**the bubble + insets around an attachment/photo-collage - the green-frame thickness; default inset `spacingXs`**), `makeMessageAttachmentItemViewModifier` (each attachment cell's corners/border), `makeComposerViewModifier` (**whole composer container background - default `ComposerBackgroundRegularViewModifier` = `.background(backgroundCoreElevation1)`**), `makeComposerInputViewModifier` (rounded input field container - default `RegularInputViewModifier` = bg + border), `makeComposerButtonViewModifier` (composer buttons). Each takes an `...Options`/`...ModifierOptions` value - confirm fields in `Styles.swift` for the pinned version.

> **WARN: How to supply a custom `Styles` (read before writing it - this is a common silent-failure).** `RegularStyles` is `public` but **not `open`**, so you **cannot subclass it** from your module (`error: cannot inherit from non-open class`). Conform a fresh class to `Styles` directly. But beware: the `extension Styles` defaults for the **non-defaulted** members are mostly `EmptyViewModifier` (no-op), so conforming directly and implementing only `makeMessageViewModifier` **silently drops RegularStyles' chrome** - most visibly the **composer container background and input-field background go white/unstyled**. You must **re-supply every member RegularStyles itself implements**, reusing the **public** `Regular*` modifiers:
> ```swift
> final class MyStyles: Styles {
>     var composerPlacement: ComposerPlacement = .docked
>     // your override(s):
>     func makeMessageViewModifier(for i: MessageModifierInfo) -> some ViewModifier { MyBubbleModifier(...) }
>     // re-supply RegularStyles' non-defaulted chrome (else white/unstyled defaults):
>     func makeComposerViewModifier(options: ComposerViewModifierOptions) -> some ViewModifier { ComposerBackgroundRegularViewModifier() }
>     func makeComposerInputViewModifier(options: ComposerInputModifierOptions) -> some ViewModifier { RegularInputViewModifier() }
>     func makeComposerButtonViewModifier(options: ComposerButtonModifierOptions) -> some ViewModifier { RegularButtonViewModifier() }
>     func makeScrollToBottomButtonModifier(options: ScrollToBottomButtonModifierOptions) -> some ViewModifier { RegularScrollToBottomButtonModifier() }
>     func makeSuggestionsContainerModifier(options: SuggestionsContainerModifierOptions) -> some ViewModifier { SuggestionsRegularContainerModifier() }
> }
> ```
> Confirm the exact non-defaulted set in `Styles.swift` for the pinned version (diff the protocol body against the `extension Styles` defaults; whatever `RegularStyles` implements but the extension does not is what you must re-supply). To **match** a design you may replace any of these with your own (e.g. a beige composer-bar background) - the point is **supply them, don't drop them**.

---
