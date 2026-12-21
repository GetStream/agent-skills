# Stream Chat - React (Web)

**Docs lead:** Pin the installed major of `stream-chat-react` first, read that major's start page, write the code from it, then verify what it does not show in ONE search (v15 path below; `--outline` lists another major's):

```bash
cat "$(getstream docs chat-sdk/react/v<major> getting-started/quick-start.md)"   # install line, CSS import, client, channel, list, threads, what differs from v14
getstream docs search chat-sdk/react/v<major> "<A> <B> <C>" --limit 6
```

## Non-Negotiable React Chat Pitfalls

1. **Pin the installed major:** Read `package.json` (or `node_modules/stream-chat-react/package.json`) and verify the installed `stream-chat` satisfies its peer dependency range. Never mix v12/v13/v14/v15 APIs or bump an existing project's major unasked.
2. **Focused v15+ doc reads:** The quick start is the one page to read whole. `getting-started/installation.md` is only for the optional entry points and their stylesheets (`--section "Entry points and CSS files"`). For an upgrade, read `--section "Quick migration checklist"` of `release-guides/upgrade-to-v15.md` (135 KB whole), rewrite the app's shell from the quick start, then read the sections the checklist names for the APIs the code uses in ONE call (repeat `--section`). A project older than v14 applies `chat-sdk/react/v14` `release-guides/upgrade-to-v14.md` first, by section: it renamed the message input and moved the stylesheet. Never `curl` GitHub or run `npm view` when the docs answer it.
3. **Client lifecycle and v15 types:** Create the client with the SDK's client hook at the app root: never fetch an instance and connect inside render, and never disconnect in a child screen's cleanup. What v15 changed from the code in memory is the quick start's last table: channel fields such as name and image sit under the channel's custom data (when you create a channel and when you read it back), the channel must be watched before it is rendered, and lists, threads and the layout moved. Two more: the channel header is customized through slot components, not the v14 props (`release-guides/upgrade-to-v15.md --section "Headers"`), and the user data passed to the client hook has its own type, named on the quick start.
4. **Capabilities and UI defaults:** Gate optional features (polls, threads, uploads) on the channel's own capabilities, not on hardcoded role names. Keep reactions, threads, replies, attachments, typing, and read receipts enabled unless asked otherwise. In v15 the empty state of a channel pane is the fallback of its slot (`ui/layout/workspace-with-chatview.md`).
5. **Design matching and Sendbird migration:** See [`../design-matching/react.md`](../design-matching/react.md) and [`../migrations/sendbird/react.md`](../migrations/sendbird/react.md).
