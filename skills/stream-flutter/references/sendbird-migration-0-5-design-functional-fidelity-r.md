# sendbird-migration - 0.5 Design & functional fidelity (read this every time - it's the part that's always wrong)

Part of [`sendbird-migration.md`](../sendbird-migration.md).

## 0.5 Design & functional fidelity (read this every time - it's the part that's always wrong)

Swapping the SDK so the app *builds and connects* is the easy 80%. The migration is judged on the
**last 20%: does each screen look and behave like the Sendbird original?** Those gaps almost never show
in the channel **list** - they live **inside the chat** (bubbles, alignment, composer buttons, custom
cards). A green build and a correct channel list are **not** "done". Four habits prevent this:

**0. The source SDK IS the spec - running the source only *confirms* it.** Never design a migrated
screen from scratch or against Stream's defaults. The spec exists **without running anything**: the
app's Sendbird theme/config (`SBUColors` / `SBUThemeProvider` overrides) applied through the **Sendbird
UIKit's default rendering** - both open source (`github.com/sendbird/sendbird-uikit-flutter`; theme
under `lib/src/public/resource/`, layout in the `SBU...` widgets' `build()`) - so you can read what
*would* render for every in-scope screen: the list **and** the chat, incoming **and** outgoing. **If the
source is runnable, run it and screenshot to confirm** - the render is the tiebreaker when a theme
constant and the SDK's actual output disagree (habit 1). **If it isn't** (no creds, dead backend, won't
build - the common production case), derive the spec from the source read and **mark every value you
couldn't confirm against a render as unverified**, never as matched. Either way you verify your *Stream*
render against this spec (habit 3) - the target is usually runnable even when the source isn't. (A
screen with no Sendbird involvement gets no fidelity pass - the migration doesn't touch it; the one
app-wide check is that a shared edit such as `MaterialApp.theme` didn't bleed into non-chat screens. For
a *new* use-case with no Sendbird original, read the same source defaults, or build a throwaway Sendbird
reference in a git worktree if you need to see it.) To run the source when you can, get past its login
(`SendbirdChat.connect(userId, accessToken: token)`) via the platform automation tool (`adb shell input
tap`), an integration-test harness, or connecting in code at launch - Sendbird auto-creates the user on
`connect(userId)` unless access tokens are enforced.

**1. Derive every value from the source - never guess, never accept Stream's default.** Each region's
value comes from the app's Sendbird theme (`SBUColors` / `SBUThemeProvider` - read the actual values in
`lib/src/public/resource/` of `github.com/sendbird/sendbird-uikit-flutter`; a per-app override or a
newer default makes any constant baked in here wrong) applied through the SDK's default rendering.
Sendbird encodes **emphasis tiers** in the alpha channel (high/mid/low ~ 88/50/38% opacity) - match the
tier per element, and pull fonts/sizes/paddings per element too, **text included**, keeping the source's
hierarchy (a quieter author over a brighter message; full-strength everything inverts it). **Read the
SDK's *rendering*, not just the theme constant - the constant can lie** (a value set in the theme may
never reach the widget). **When the source is runnable, pixel-sample it to settle disagreements** (method
in [`design-matching.md`](../design-matching.md) Step 1); **when it isn't, the source read is the spec -
flag any value a render would have confirmed as unverified.** If a value *contradicts the app's own
accent*, that's likely an SDK quirk: prefer brand consistency, and when ambiguous **ask rather than
guess**.

Then **classify the *kind* of difference** - it tells you which knob to reach for, and using the wrong
one is why a screen "looks migrated" but is still off:
- **Recolored / restyled** (same layout, different color/font/size/padding/radius) -> **theming**
  (`StreamTheme` for the message row/leaf widgets, `StreamChatThemeData` for the chat composite widgets, section 6).
- **Restructured** (a widget moved/added/removed/reshaped - flat rows, author-on-top, no bubble - *or* a
  message **realigned** off its default side) -> **widget replacement** (`streamChatComponentBuilders` /
  `StreamComponentBuilders` / per-widget builders). Message side is set inside the row widget by sender,
  so *realigning* - e.g. an open-channel all-left layout - is a row override (`messageBuilder` / the
  `messageItem` slot). **Reaching for a theme token when the change is structural is the single most
  common "still looks like Stream, not Sendbird" miss.**
- **Prefer the narrowest slot.** Stream v10 exposes fine-grained sub-slots (`messageHeader`,
  `messageFooter`, `messageContent`, `messageComposerLeading`, `messageComposerInputLeading`, `avatar`,
  the per-attachment builders, ...) that restructure **one region while the default composite keeps
  running** - reactions, threads, status, grouping, quoted messages, and attachments all survive.
  **"Custom row = lose the sub-features" is false** - and it is the exact rationalization behind the
  most-skipped restructure: **re-ordering the message row's metadata** (author name, timestamp, avatar,
  receipts) to the source's positions. Replicate the **original's** layout and behavior, never Stream's
  default (unless the user explicitly asks for Stream defaults). Overriding a **composite** slot drops
  the sub-features the default rendered - read its `build()` and reproduce them. Full procedure:
  [`design-matching.md`](../design-matching.md) (components - read its procedure half in full: everything
  above the `# Reference` divider, which may span two Reads; Grep its Reference half per region) or [`custom-ui.md`](../custom-ui.md) (bespoke/livestream).

**2. Inspect EVERY screen variant, and inside it walk this checklist** - each is a Sendbird->Stream
*default* gap a green build and a list-only screenshot hide:

| Check (inside the chat) | The gap a green build hides |
|---|---|
| **Outgoing bubble** | Left as Stream's pale brand shade (`colorScheme.brand.shade100`); a solid source bubble needs its fill **and** text color set (`StreamTheme.messageItemTheme`, color via `text.textColor`; section 6 -> *Message bubble fill & text*), or the text stays dark/illegible. |
| **Incoming bubble** | Not matched to the source's incoming fill + text. |
| **Row layout** | A restructured row (author-on-top, flat rows, no bubble) treated as a recolor - it's a **widget replacement** (the Restructured axis above), not a theme token. |
| **Bubble geometry & text scale** | Fill matched but geometry left at Stream defaults: the **tail corner squares** on the last message of a run (Sendbird rounds every corner uniformly, 16), the **body text is larger** (Sendbird body is 14) and the **item width caps at 272 lp** - so migrated bubbles wrap lines Sendbird fits on one. Fix via `messageItemTheme.bubble.shape` / `.text.textStyle` / `messageItem -> DefaultStreamMessageItem(props.copyWith(maxWidth:))` ([`design-matching.md`](../design-matching.md) -> Message row, bubble, metadata). |
| **Status bar** | Sendbird tints the status strip with the accent (white glyphs); a migration keeps the white-glyph style without the tinted strip -> **invisible clock**, or drops the tint entirely. Paint the inset + set `AnnotatedRegion` brightness ([`design-matching.md`](../design-matching.md) -> Header / chrome, incl. the `removePadding` trap). |
| **Metadata placement** | Author name / timestamp / receipts / avatar sitting at **Stream's default positions** instead of the source's - match the source's arrangement (wherever it puts them) per section 6 -> *Message-row metadata* (the `messageHeader` slot receives `props.message`; the core `messageContent` slot does not, so it needs a `messageItem` hand-off); a placement miss reads "matched" at a glance, so compare native-scale crops, never thumbnails. |
| **Header trailing** | `StreamChannelHeader` defaults its trailing edge to the channel avatar; the source header's actual actions not reproduced. |
| **Composer inventory** | Stream's default set shipped as-is instead of matched 1:1. Inventory the source composer left->right in **both** states and match every control, the placeholder, and the field container (section 6 *Composer parity*) - **including the send button**: its accent **tint** (not Stream's default **blue**) and its **rest<->typing presence** (Sendbird hides send on an empty field; Stream's default rests on a **mic**, becoming a persistent send when voice recording isn't wired - `voiceRecordingCallback == null`). No source mic -> `enableVoiceRecording: false`; an **added** affordance is a fail exactly like a dropped one. The signature of a skipped pass - **a stock trailing control (mic, or persistent blue send), the outlined `+` chip, the gray-bordered field** - is a FAIL even when sending works. |
| **Composer states** | The rest<->typing swap, and the **edit** and **quote/reply** states, never compared against the source. |
| **Composer chrome (bar + pill)** | **Behavior parity != chrome parity.** A pass that matches the placeholder and send-presence can still ship Stream's chrome - the bar top hairline, bar height, pill fill/border/radius, and the `+` glyph shape are all separate from behavior, and each reads as "unmigrated". Close each on a native-scale crop pair - a code comment naming the source shape is not evidence. Mechanisms + the exact tokens: section 6 -> *Composer parity*; full checklist: [`design-matching.md`](../design-matching.md) -> Composer. |
| **Composer-area extras** | Suggestion / quick-reply chips, banners, or any auxiliary UI the source renders around the input **dropped, or re-homed** away from the source's placement (inside vs above the field). Rebuild them at the source's exact position - e.g. via the composer's `messageComposerInputHeader` sub-slot ([`design-matching.md`](../design-matching.md) -> Composer). |
| **Avatars** | Stream's circular avatar left as-is; source shape/size not matched; an avatar shown where the source hides it (1:1 / bot chat); or an **invented** colorful/initials avatar where the source renders its default grey placeholder (section 6 -> *Avatars*). |
| **Reactions** | Left at Stream's default - overlay pills on the bubble's top edge, Stream's own emoji set and order - instead of the source's. Match what the **source actually renders**: **position** (in-bubble vs. overlay - read it off the baseline shot, don't assume), the **emoji set**, and the **order**. Sendbird's reaction set and ordering are app-configurable, so the running source is the only benchmark - never assume either SDK's default. Set the emoji set, order and position globally via `StreamChat(configData: StreamChatConfigurationData(reactionIconResolver:, reactionType:, reactionPosition:))`; relocate further via the `reactions` slot / `reactionsTheme` ([`design-matching.md`](../design-matching.md) -> Message row, bubble, metadata - the reactions rows; [`RULES.md`](../RULES.md)). |
| **Custom cards** | Rendered as plain text or nested in a default bubble instead of via a custom `Attachment` builder (section 5). |
| **Empty / loading / error strings** | A kept pre-built widget shows Stream's default English instead of the source's strings (section 6 localization row). |
| **Dark palette** | Migrated light-only when the source ships both (`SBUThemeProvider`) - build both variants - `StreamTheme(brightness: Brightness.light, colorScheme: StreamColorScheme.light(...))` on `MaterialApp.theme.extensions` and `StreamTheme(brightness: Brightness.dark, colorScheme: StreamColorScheme.dark(...))` on `darkTheme.extensions` (or `StreamColorScheme.fromSeed(brand: ..., brightness: ...)`) (section 6); how the switch triggers follows the source, but both palettes must exist. Toggle and verify **both** on the device - a built-but-unverified palette is unverified, not done. |

**Flutter realities to expect:** avatars are **circular-only** (Slack-style rounded squares need a
custom avatar widget); there's **no consolidated Styles axis** (insets/radii spread across theme
objects). A Sendbird app using either needs widget-level work.

**3. Verify on the real screens - rendering AND behavior; a green build is not "done".**
**Seed the chat first so every region is populated,** covering both sides: send an **outgoing** message
as the connected user (from the client, or server-side with `getstream api SendMessage --type messaging --id <id> --request
'{"message":{"text":"...","user_id":"<connected user>"}}'`),
and seed the cross-user **incoming** messages and any custom-card messages server-side (`getstream`
CLI, section 7). The outgoing message is the one to be sure of - it's where the bubble fill/text match shows.
Cover the channel shapes too: a **group** chat AND a **1:1** (the section 4 DM render check needs one), plus
extra members/watchers on any open/livestream surface so participant counts render.
Then open the list **and** each chat - including the 1:1: its list row and header must show the
**other member's single avatar and name**, not a two-avatar cluster (section 4) - on the app's **real
navigation path** and compare region-by-region
against the Sendbird baseline at native scale (crop both sides and measure - don't eyeball; iterate on
hot reload). Rendering is not behavior - a screen that paints can still be behaviorally dead, so
**drive every interaction the source has** and confirm its observed effect; when present, these are the
ones that get silently dropped: **send text | send an attachment via the picker | Reply -> quote preview
above the input (`onReplyTap -> controller.quotedMessage`) -> send -> quoted message renders | Edit ->
composer loads the text -> save -> edited message shows | long-press -> actions menu | react from the
picker | open a thread and reply | channel-row long-press | mark-read | navigate back (chat -> list,
thread -> chat).** The routing layer is migration-owned (section 3), so a broken pop - or a header with no
wired back affordance - is a migration defect. A rendered-but-inert affordance
is a fail. Run on a device you confirmed is booted (`flutter devices` -> `flutter run -d <deviceId>` -
never a device/OS you haven't confirmed). To reach a gated chat screen where tapping isn't available,
use a temporary env-gated re-route: launch with `--dart-define=AUDIT_CHANNEL=<cid>`, read it via
`String.fromEnvironment`, and when set point `home:` at the target screen wrapped in
`StreamChannel(channel: client.channel('messaging', id: cid.split(':').last))` - delete it after (same rules as the
throwaway scaffold), and beware the stale-define trap: an incremental build can reuse the previous
run's define values, so force the rebuild with a changing nonce define. If the device or run session
wedges mid-pass, recover via the ladder in [`design-matching.md`](../design-matching.md) Step 5 - an
environment failure never upgrades a region to
verified: regions you could not check are reported as **unverified**, never implied matched. Delete any
throwaway verification scaffold before delivery and re-verify on the real navigation path
([`RULES.md`](../RULES.md) -> "Project ownership"). Confirm Sendbird is fully removed
(`grep -ri sendbird lib/` is empty).

**When this pass applies.** Design fidelity is the default when migrating an existing app. If the user
instead accepts Stream's defaults, the *look-matching* half of this pass - and
[`design-matching.md`](../design-matching.md) - is out of scope; habit 3's **interaction pass is never
waived** - functional parity still gates "done".

**"Fidelity" means different things per the section 0 fork:**
- **Preserve path (own widgets kept):** you didn't touch the widgets, so *looks* is satisfied for free -
  fidelity here means **zero visual change** (any before/after difference is a regression to fix), and
  verification focuses on **behavior/functional parity** (the client swap didn't drop a feature).
- **Rebuild path (Sendbird UI widgets replaced):** the region-by-region matching above applies -
  reproduce the Sendbird look on the new Stream widgets.

**Functional parity - confirm each feature the source enables has its Stream equivalent wired:**
threads/replies, reactions, typing, read/delivery receipts, mentions, message search, edit/delete,
pinned messages, moderation/frozen channels, polls, voice messages, and **push** - separate concerns the
source often conflates:
- **Device registration** - `client.addDevice(token, PushProvider.firebase | PushProvider.apn)` at login,
  `client.removeDevice(token)` at logout. A push-enabled source goes silently pushless if skipped. These
  are permanent device ops - not a user's on/off toggle. Setup in
  [`push.md`](../push.md) ("Chat push").
- **Per-channel notifications toggle** (channel-info) -> `channel.mute()` / `channel.unmute()`. A muted
  channel stops push **and** stops counting toward unread; it stays in the list (mute is a flag on the
  user's `channelMutes`, not a removal). Read state via `channel.isMuted` / `isMutedStream`.
- **Global notifications toggle / do-not-disturb** (settings) -> `client.setPushPreferences([...])`:
  `PushPreferenceInput(chatLevel: ChatLevel.all | ChatLevel.none)` for global on/off, `disabledUntil`
  (clear with `removeDisable: true`) for DND/snooze. Push preferences filter *push only* (unread is
  untouched), so a push-only per-channel override is `PushPreferenceInput.channel(channelCid: cid,
  chatLevel: ChatLevel.none | ChatLevel.defaultValue)` - use this instead of `channel.mute()` when the
  source's toggle silences notifications but keeps the unread badge.

Where there's no clean 1:1 Stream equivalent, flag it and plan the custom work rather than assuming parity.

**No region ships at the Stream default as a "disclosed difference".** A region is matched, or it is
reported unmatched with the **specific blocker** - a named missing SDK API, verified against the pinned
source ([`RULES.md`](../RULES.md) -> "Never declare an API missing without evidence") - never skipped
because it is "risky" or "more effort" ([`design-matching.md`](../design-matching.md) Step 5's
no-known-gaps rule). On the preserve path the widgets are yours, so UI is never the blocker - a valid
gap there names a missing **data/API capability** (e.g. the section 3 moderation gaps).

---

## 1. Packages (pub.dev)

Remove Sendbird, add Stream. `stream_chat_flutter` re-exports the full stack.

| Remove (Sendbird) | Add (Stream) |
|---|---|
| `sendbird_chat_sdk` (core) | `stream_chat` (core, pure Dart) - transitively via the UI package |
| `sendbird_uikit` (widgets) | `stream_chat_flutter` (pre-built UI; re-exports `_flutter_core` + `stream_chat`) |
| - (custom-UI path) | `stream_chat_flutter_core` (headless controllers) instead of the UI package |
| offline (bundled in `sendbird_chat_sdk`) | `stream_chat_persistence` (**separate** package) |

Pin the Stream packages in lockstep to the same major (these skills target **v10** - see
[`setup.md`](../setup.md) -> "Version prerequisite"). State the lockstep rule; don't hard-code a patch.

- **Migrate to v10** - the current major these skills target; don't migrate onto an older Stream
  Flutter version. Ground your API usage against the pinned v10 source (or pub.dev).
- **Expect toolchain bumps in an existing app.** Adopting v10 often pulls newer transitive deps that
  require bumping the Android toolchain (Kotlin / Gradle / heap) before the build passes - budget for
  it; it's not migration logic but it blocks the build.
- **Offline persistence is opt-in - mirror the source.** Sendbird's local caching (`SendbirdChatOptions
  .useCollectionCaching` / the collection DB) maps to attaching a `StreamChatPersistenceClient`. If the
  source enables caching, attach it (before `connectUser`, section 8); if it opts out, **don't add the
  persistence client at all**. Don't hardcode persistence on - match the source's on/off choice.

---
