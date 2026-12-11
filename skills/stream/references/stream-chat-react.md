# Stream Chat - React Quick Reference

Prebuilt React web UI components (`stream-chat-react` v15 Latest) on top of the `stream-chat` v10 JS client.

## Install & Setup

Install matching majors (`stream-chat-react` v15 requires `stream-chat` >= 10.0.0, React 17/18/19):

```bash
npm install stream-chat stream-chat-react
```

Import the stylesheet once at app entry (CSS path is `dist/css/index.css` in v15; v14 used `dist/css/v2/index.css`):

```ts
import "stream-chat-react/dist/css/index.css";
// Optional stylesheets: channel-detail.css (channel-detail), emoji-picker.css (emojis: emoji-mart + @emoji-mart/data)
```

Set `html, body, #root { height: 100%; }` and `--str-chat__channel-list-width: 320px;` on `.str-chat`. In Next.js App Router, place Stream components and hooks inside `'use client'` modules.

## Client Init & Connect User

Use `useCreateChatClient` once at the app shell (Strict Mode safe; disconnects on unmount):

```tsx
import { useCallback } from "react";
import { Chat, useCreateChatClient } from "stream-chat-react";

const App = ({ userId }: { userId: string }) => {
  // Memoize tokenProvider so the client is not recreated on every render.
  const tokenProvider = useCallback(async () => {
    const res = await fetch("/api/stream-token");
    return (await res.json()).token as string;
  }, []);

  const client = useCreateChatClient({
    apiKey: import.meta.env.VITE_STREAM_API_KEY,
    tokenOrProvider: tokenProvider, // or a server-minted JWT string
    userData: { id: userId, name: "Jane Doe" },
    config: { messageComposer: { drafts: { enabled: true } } },
  });

  if (!client) return <div>Connecting...</div>;
  return <Chat client={client}>{/* workspace */}</Chat>;
};
```

For manual lifecycle outside the hook, use `StreamChat.getInstance(apiKey)`, `await client.connectUser(user, tokenProvider)`, and `await client.disconnectUser()` on logout only (never in a child screen cleanup).

## Drop-In UI

In v15, register a `ChannelPaginator` on `client.channelManager` and compose `ChannelNavigation`, `ChatView`, `ChannelSlot`, `ThreadSlot`, `ChannelHeader`, `MessageList`, and `MessageComposer` (v14 used `ChannelList`, `Window`, `MessageInput`, `Thread`):

```tsx
import { useEffect } from "react";
import { ChannelPaginator, type ChannelFilters, type SortParamRequest } from "stream-chat";
import {
  ChannelHeader, ChannelNavigation, Chat, MessageComposer, MessageList, ThreadHeader,
} from "stream-chat-react";
import { ChannelSlot, ChatView, ThreadSlot, type LayoutDescriptor } from "stream-chat-react/slot-layout";

// Declare layouts at module scope; a new array resets ChatView and closes open slots.
const layouts: LayoutDescriptor[] = [{ id: "channels", slots: ["channel", "thread"] }];

const ChannelsView = () => (
  <>
    <ChannelNavigation />
    <ChannelSlot slot="channel"><ChannelHeader /><MessageList /><MessageComposer /></ChannelSlot>
    <ThreadSlot slot="thread"><ThreadHeader /><MessageList /><MessageComposer /></ThreadSlot>
  </>
);

function Workspace({ client, userId }: { client: StreamChat; userId: string }) {
  useEffect(() => {
    const filters: ChannelFilters = { type: "messaging", members: { $in: [userId] } };
    const sort: SortParamRequest[] = [{ field: "last_message_at", direction: -1 }];
    const paginator = new ChannelPaginator({ client, id: "my-channels", filters, sort });
    client.channelManager.insertPaginator({ paginator });
    return () => { client.channelManager.removePaginator(paginator); };
  }, [client, userId]);

  return <Chat client={client}><ChatView layouts={layouts} views={{ channels: <ChannelsView /> }} /></Chat>;
}
```

Single channel without `ChatView`: call `await channel.watch()` first, then render `<Channel channel={channel}><ChannelHeader /><MessageList /><MessageComposer /></Channel>`. Customize slots with `<WithComponents overrides={overrides}>` (declare `overrides` at module scope).

## Channels, Messages & Events

```ts
// Create/watch (v10: members use { user_id }, custom fields under custom)
const channel = client.channel("messaging", "general", {
  members: [{ user_id: userId }], custom: { name: "General" },
});
await channel.watch();

// Query channels (returns hydrated Channel instances, watched by default)
const channels = await client.queryChannelsAndHydrate({
  filter_conditions: { type: "messaging", members: { $in: [userId] } },
  sort: [{ field: "last_message_at", direction: -1 }], limit: 20,
});

// Send message with attachment and custom data (v10 wraps payload in { message })
await channel.sendMessage({
  message: {
    text: "Check this out",
    attachments: [{ type: "image", asset_url: "https://example.com/a.png", custom: {} }],
    custom: { priority: "high" },
  },
});

// Events (omit type for all; never pass "all")
const sub = channel.on("message.new", (e) => console.log(e.message?.text));
const rec = client.on("connection.recovered", () => { /* refresh app state */ });
sub.unsubscribe(); rec.unsubscribe();
```

For reactive UI state, use `useStateStore(channel.state, selector)` with a module-scoped selector returning a plain object (`(s) => ({ typing: s.typing })`). Timestamps are unix nanoseconds (`TimestampNS`); convert with `nsToDate(message.created_at)`.

## Common Pitfalls

- **Wrong CSS import or missing height**: v15 uses `stream-chat-react/dist/css/index.css` (not `v2/index.css`), and `#root` needs `height: 100%` or the list collapses.
- **Strict Mode / inline `tokenProvider`**: never initialize `StreamChat` in an unguarded `useEffect`; use `useCreateChatClient` and memoize `tokenProvider` with `useCallback`.
- **Unwatched channel or unregistered paginator**: `<Channel>` does not call `watch()` on its own (renders empty if unwatched), and a `ChannelPaginator` not inserted into `client.channelManager` never updates after page 1.
- **Dates show "Invalid Date"**: `stream-chat` v10 timestamps are nanoseconds, not ms; always wrap in `nsToDate()` before passing to `Date` or `dayjs`.
- **Custom reaction types**: use ASCII slugs (`[A-Za-z0-9_.-]`), not emoji characters, and register them in `reactionOptions`.
- **AI assistants / bots**: do not use `stream-chat-react/ai-components` or `@stream-io/chat-react-ai` for AI apps; use Stream Agents (`@stream-io/stream-agents` + `@stream-io/stream-agents-react`).

## Deeper Docs

```bash
d=$(getstream docs chat-sdk/react)      # Latest React UI SDK (v15); or chat-sdk/react/v14
c=$(getstream docs chat/react)          # Low-level Chat API concepts, filters, permissions
```
