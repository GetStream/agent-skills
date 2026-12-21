# Stream Chat - Design Matching Methodology

Use this workflow ONLY when the user gives a **target visual reference** (screenshot, Figma frame, mockup, or explicit layout spec). For a loose style cue ("a Slack-like chat") with no reference, apply broad layout/colors on prebuilt components without pixel-exact overrides.

## 1. Prebuilt Components vs Custom UI Decision

- **Default to prebuilt components** (theme + narrowest slot overrides) for standard messaging apps (Slack/workplace, WhatsApp/DMs, marketplace, support). Rebuilding from scratch silently drops reactions, threads, replies, attachments, typing indicators, read receipts, and composer pickers.
- **Choose low-level client + State Layer (custom UI)** ONLY for livestream overlays (Twitch/YouTube), live-shopping tickers, or surfaces where you would replace the row, list, header, and composer all at once.

## 2. Decompose Every Region Before Writing Code

Setting accent colors + background and stopping is the #1 failure mode. Inspect and match ALL 6 regions:

1. **Shell & Navigation:** Split pane vs pushed screen, sidebar background/width, section dividers.
2. **Channel List Rows (often missed):** Leading element is **type-dependent** (public `#`, private lock, DM = member avatar - never put `#` on a DM), unread font-weight/badge, timestamp, last-message preview.
3. **Channel Header (often missed):** Leading back/icon, title/subtitle, and **trailing actions** (default SDK headers often render an avatar/facepile - override the trailing slot when the design shows search/call/info icons).
4. **Message Rows:** Bubble vs flat workplace row (avatar + author + timestamp on top line, full-width body underneath), grouping/spacing, reactions pill bar, thread reply count, read receipts.
5. **Composer (often missed):** Single-row pill vs multi-row workplace box (input on top, formatting/attach/send toolbar underneath), border/radius, vertical alignment, and attachments/emoji/poll controls.
6. **Thread & Modals:** Thread panel/sheet header, parent message styling, divider.

## 3. Override Rules & Verification

- **Separate theming from structure:** Route colors/typography to theme tokens; route layout, corner radius, row arrangement, and slot contents to component overrides.
- **Use the narrowest slot:** Overriding a composite wrapper (the message container, the channel header, the composer) drops its child features unless you re-render them. Inspect the SDK default component in `getstream docs` or installed source before overriding.
- **Preserve app navigation & core features:** Never hardcode a single channel as the app root (throw away any temporary screenshot harness before finishing) and keep threads, reactions, replies, typing, and attachments working unless the spec omits them.
- **Verify visually** with realistic seed data covering every region (public channel, private channel, DM, unread badge, grouped messages, reactions, thread replies, attachments).
