# Stream Chat - React (Web)

**Docs lead:** Pin the installed major of `stream-chat-react` first, read that major's start page, write the code from it, then verify what it does not show in ONE search (v15 path below; `--outline` lists another major's):

```bash
cat "$(getstream docs chat-sdk/react/v<major> getting-started/quick-start.md)"   # install, CSS, client, channel, list, threads, v14 -> v15 changes
getstream docs search chat-sdk/react/v<major> "<A> <B> <C>" --limit 6
```

## Non-Negotiable React Chat Pitfalls

1. **Pin the installed major:** Read `package.json` (or `node_modules/stream-chat-react/package.json`) and verify `stream-chat` satisfies its `peerDependencies['stream-chat']` range. Never mix v12/v13/v14/v15 APIs or bump an existing project's major unasked.
2. **Focused v15+ doc reads:** Read `getting-started/quick-start.md` whole; read `getting-started/installation.md --section "Entry points and CSS files"` only for optional entry points and stylesheets. For an upgrade, read `release-guides/upgrade-to-v15.md --section "Quick migration checklist"`, rewrite the app shell from the quick start, then read only the checklist sections your code uses in ONE call (repeat `--section`). Projects older than v14 apply `chat-sdk/react/v14` `release-guides/upgrade-to-v14.md` first (renamed `MessageInput` -> `MessageComposer` and moved CSS). Never `curl` GitHub when `getstream docs` answers it.
3. **Client lifecycle & v15 types:** Use `useCreateChatClient({ apiKey, tokenOrProvider, userData })` at app root (never `StreamChat.getInstance()` + `connectUser` in render, and never `disconnectUser()` in a child screen's cleanup). In v15 (`stream-chat` v10):
   - Type `userData` as `ClientUser` (not `OwnUserResponse | UserResponse`).
   - Nest channel metadata (`name`, `image`) under `custom` (`client.channel(type, id, { custom: { name } })` and when reading back), and watch a channel before rendering it.
   - Customize `<ChannelHeader>` via slot components (`Title`, `Subtitle`, `Avatar`, `StartContent`, `EndContent` - v14 `overrideTitle`/`title`/`live` props were removed; `release-guides/upgrade-to-v15.md --section "Headers"`).
4. **Capabilities & UI defaults:** Gate optional features (polls, threads, uploads) via `own_capabilities` (e.g. `send-poll`), not hardcoded role names. Keep reactions, threads, replies, attachments, typing, and read receipts enabled unless asked otherwise. In v15, an empty channel pane is rendered via the slot's fallback (`ui/layout/workspace-with-chatview.md`).
5. **Design matching & Sendbird migration:** See [`../design-matching/react.md`](../design-matching/react.md) and [`../migrations/sendbird/react.md`](../migrations/sendbird/react.md).
