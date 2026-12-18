# Stream Chat - React (Web)

**Docs lead:** Pin the installed major of `stream-chat-react` first, then read that major's CLI docs:

```bash
d=$(getstream docs chat-sdk/react/v<major>)
getstream docs search chat-sdk/react/v<major> "<symbol>" --limit 6
```

## Non-Negotiable React Chat Pitfalls

1. **Pin the installed major:** Read `package.json` (or `node_modules/stream-chat-react/package.json`) and verify `stream-chat` satisfies its `peerDependencies['stream-chat']` range. Never mix v12/v13/v14/v15 APIs or bump an existing project's major unasked.
2. **Focused v15+ doc reads:** Read `$d/getting-started/quick-start.md` and `$d/reference/entry-points-and-css-files.md` once for the exact imports (`useCreateChatClient`, `MessageComposer` replacing deprecated `MessageInput`) and CSS entry point. For upgrades, grep `$d/release-guides/upgrade-to-v15.md` for specific breaking changes rather than reading it repeatedly in chunks, and never `curl` GitHub when `$d` answers the API.
3. **Client lifecycle & v15 TypeScript types:** Use `useCreateChatClient({ apiKey, tokenOrProvider, userData })` at app root (never `StreamChat.getInstance()` + `connectUser` in render, and never `disconnectUser()` inside a child screen's cleanup). In v15 (`stream-chat` v10), type `userData` as `ClientUser` (not `OwnUserResponse | UserResponse`), nest channel metadata like `name` under `custom` on `client.channel(type, id, { custom: { name } })` (not top-level `ChannelInput`), and customize `<ChannelHeader>` via slot components (`Title`, `Subtitle`, `Avatar`, `StartContent`, `EndContent` - v14 `overrideTitle`/`title`/`live` props were removed).
4. **Capabilities & UI defaults:** Gate optional features (polls, threads, uploads) via `own_capabilities` (e.g. `send-poll`) rather than hardcoded role names. Keep reactions, threads, replies, attachments, typing, and read receipts enabled unless asked otherwise.
5. **Design matching & Sendbird migration:** See [`../design-matching/react.md`](../design-matching/react.md) and [`../migrations/sendbird/react.md`](../migrations/sendbird/react.md).
