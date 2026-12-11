# Stream Chat - JavaScript Quick Reference

Headless vanilla JS/TS client (`stream-chat` v10 Latest) for browser, custom frameworks, or client-mode Node.

## Install & Setup

Requires Node >= 22.18 for install/build and TypeScript >= 5.2:

```bash
npm install stream-chat
```

Note: Starting with `stream-chat` v10, this package is **client-side only**. For server-side operations (token minting, user sync, moderation policies, webhooks), install `@stream-io/node-sdk` instead. Never ship your Stream API secret in client code.

## Client Init & Connect User

Use the singleton `StreamChat.getInstance(apiKey)` so the app shares one WebSocket and state cache:

```ts
import { StreamChat } from "stream-chat";

const client = StreamChat.getInstance("YOUR_API_KEY", {
  client: { axiosRequestConfig: { timeout: 6000 }, wsConnection: { enableWSFallback: true } },
});

// Production: pass a tokenProvider function so expired tokens refresh automatically
const tokenProvider = async (): Promise<string> => {
  const res = await fetch("/api/stream-token", { credentials: "include" });
  return (await res.json()).token;
};

// Always await connectUser before any API call (acts as user upsert)
await client.connectUser(
  { id: "jane", name: "Jane Doe", image: "https://example.com/jane.png", custom: { plan: "pro" } },
  tokenProvider, // or a server-minted JWT string
);

await client.disconnectUser(); // on logout / teardown
```

## Core Client Wiring (Headless State & Paginators)

`stream-chat` v10 ships no UI components; wire your own views to its reactive stores (`subscribeWithSelector`), `ChannelPaginator`, and `channel.messagePaginator`:

```ts
import { ChannelPaginator, nsToDate, type SortParamRequest } from "stream-chat";

// 1. Live channel list controller registered on client.channelManager
const paginator = new ChannelPaginator({
  client, id: "inbox",
  filters: { type: "messaging", members: { $in: ["jane"] } },
  sort: [{ field: "last_message_at", direction: -1 }] as SortParamRequest[],
});
client.channelManager.insertPaginator({ paginator });
await paginator.queryFirstPage();

const unsubList = paginator.state.subscribeWithSelector(
  (s) => ({ channels: s.channels, hasNextPage: s.hasNextPage }),
  ({ channels }) => renderChannelList(channels),
);

// 2. Watch a channel and subscribe to its message paginator (TimestampNS -> Date via nsToDate)
const channel = client.channel("messaging", "general");
await channel.watch();
const unsubMsgs = channel.messagePaginator.state.subscribeWithSelector(
  (s) => ({ items: s.items }),
  ({ items }) => items.forEach((m) => renderMessage(m.id, m.text, nsToDate(m.created_at))),
);

// 3. Socket health store (v10 replaces "connection.changed" event)
const unsubWs = client.wsConnection.state.subscribeWithSelector(
  ({ isHealthy }) => ({ isHealthy }),
  ({ isHealthy }) => setBanner(isHealthy ? null : "Reconnecting..."),
);
```

Clean up subscriptions (`unsubList()`, `unsubMsgs()`, `unsubWs()`) and `client.channelManager.removePaginator(paginator)` when views unmount.

## Channels, Messages & Events

```ts
// Create or watch by ID (omit ID for distinct DM hashed by members; cannot add members later)
const group = client.channel("messaging", "travel", {
  members: [{ user_id: "jane" }, { user_id: "bob" }], custom: { name: "Travel Crew" },
});
await group.watch();

// One-off hydrated query (auto-watches unless watch: false)
const channels = await client.queryChannelsAndHydrate({
  filter_conditions: { type: "messaging", members: { $in: ["jane"] } },
  sort: [{ field: "last_message_at", direction: -1 }], limit: 20,
});

// Send message with attachment, mentions, custom data (v10 wraps in { message })
const res = await group.sendMessage({
  message: {
    text: "Look at this @bob",
    attachments: [{ type: "image", asset_url: "https://example.com/pic.png", custom: { w: 800 } }],
    mentioned_users: ["bob"], custom: { priority: "high" },
  },
});

// Update / react / delete (v10 parameter shapes) & realtime events
await client.updateMessagePartial({ id: res.message.id }, { set: { text: "Updated" } });
await group.sendReaction({ id: res.message.id }, { reaction: { type: "like" } });
await client.deleteMessage({ id: res.message.id }, { hard: false });

const onNew = group.on("message.new", (e) => console.log(e.message?.text));
const onRec = client.on("connection.recovered", () => console.log("Back online"));
onNew.unsubscribe(); onRec.unsubscribe();
```

## Common Pitfalls

- **v10 API vs v9 memory**: in v10, use `queryChannelsAndHydrate({ filter_conditions, sort: [{ field, direction }] })` (not `queryChannels(filter, sortObj, opts)`), `sendMessage({ message: { ... } })`, `members: [{ user_id }]`, and put all custom fields under `custom` (and `"custom."` prefix in filters).
- **Messages live on `channel.messagePaginator`**: `channel.state.messages` was removed in v10; read `channel.messagePaginator.items` or subscribe to `channel.messagePaginator.state`.
- **Nanosecond timestamps**: all API dates are `TimestampNS` (unix nanoseconds). Convert with `nsToDate()` before passing to `new Date()` or date libraries.
- **`No connection id is available`**: `watch()` and presence queries need an open WebSocket; always `await client.connectUser()` first, or pass `watch: false, presence: false` for stateless queries.
- **Error handling**: v10 throws `StreamAPIError` (not `ErrorFromResponse`) with `.status`, `.code`, `.message`, `.response`.
- **AI assistants / bots**: use Stream Agents (`@stream-io/stream-agents`), not raw Chat channels, for LLM conversations and voice agents.

## Deeper Docs

```bash
d=$(getstream docs chat/javascript)     # stream-chat v10 client API, queries, events, auth
n=$(getstream docs chat/node)           # Server-side @stream-io/node-sdk (tokens, admin ops)
```
