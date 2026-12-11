# Stream Chat - Node.js (Server) Quick Reference

Uses the official multi-product generated SDK `@stream-io/node-sdk` (replaces `stream-chat@9` for server usage; `stream-chat@10+` is client-side only and removes server operations).

## Install & Imports

```bash
npm install @stream-io/node-sdk
```

```ts
import { StreamClient, InvalidWebhookError, verifyAndParseWebhook } from "@stream-io/node-sdk";
```

## Client Init & Token Generation

Reuse one `StreamClient` per process. Root ops live on `client`; product namespaces are `client.chat` and `client.moderation`.

```ts
const client = new StreamClient(process.env.STREAM_API_KEY!, process.env.STREAM_API_SECRET!);

// User token with validity in seconds (defaults to 1 hour if omitted; iat set automatically)
const token = client.generateUserToken({ user_id: "john", validity_in_seconds: 24 * 60 * 60 });

// Or explicit Unix expiry timestamp
const tokenExp = client.generateUserToken({ user_id: "john", exp: Math.floor(Date.now() / 1000) + 3600 });
```

## Users

`upsertUsers` accepts up to 100 users per call. User roles can only be changed server-side.

```ts
// Upsert users (custom attributes live under `custom`)
await client.upsertUsers([
  { id: "john", name: "John", role: "admin", custom: { plan: "pro" } },
]);

// Partial update (set / unset specific fields or revoke tokens)
await client.updateUsersPartial({
  users: [{ id: "john", set: { role: "admin", "meta.tier": 2 }, unset: ["old_field"] }],
});

// Soft delete (async, returns task_id) and restore
await client.deleteUsers({ user_ids: ["john"] });
await client.restoreUsers({ user_ids: ["john"] });
```

## Channels & Members

`client.chat.channel(type, id)` is a local handle. Omit `id` (`client.chat.channel("messaging")`) with `members` to create a distinct channel hashed from its member list.

```ts
// Get-or-create channel with members and custom data
const channel = client.chat.channel("messaging", "general");
await channel.getOrCreate({
  data: {
    created_by_id: "john",
    members: [{ user_id: "john" }, { user_id: "jane" }],
    custom: { name: "General" },
  },
});

// Add / remove members and moderators (up to 100 per call)
await channel.update({
  add_members: [{ user_id: "thierry", channel_role: "channel_moderator" }],
  remove_members: ["tommaso"],
});
await channel.update({ add_moderators: ["thierry"], demote_moderators: ["jane"] });

// Query channels (filter sits under `filter_conditions`)
const { channels } = await client.chat.queryChannels({
  filter_conditions: { type: "messaging", members: { $in: ["john"] } },
  sort: [{ field: "last_message_at", direction: -1 }],
  limit: 15,
});
```

## Messages & Webhooks

Server-side `sendMessage` requires `user_id` inside `message`. `verifyAndParseWebhook` transparently handles gzip payloads and checks `X-Signature`.

```ts
// Send server message (set force_moderation: true next to `message` to moderate)
const { message } = await channel.sendMessage({
  message: { text: "Hello, @jane!", user_id: "john", mentioned_users: ["jane"], custom: { priority: "high" } },
  skip_push: false,
});

// Full update, partial update, delete (soft / hard), and undelete
await client.chat.updateMessage({ id: message.id, message: { text: "Edited", user_id: "john" } });
await client.chat.updateMessagePartial({
  id: message.id, set: { text: "Edited again" }, unset: ["color"], user_id: "john",
});
await client.chat.deleteMessage({ id: message.id, hard: true });
await client.chat.undeleteMessage({ id: message.id, undeleted_by: "john" });

// Verify and parse webhook (pass raw Buffer/string, e.g. express.raw({ type: "application/json" }))
// Stateless alternative: verifyAndParseWebhook(rawBody, sig, process.env.STREAM_API_SECRET!)
try {
  const event = client.verifyAndParseWebhook(rawBody, req.headers["x-signature"] as string);
} catch (err) {
  if (err instanceof InvalidWebhookError) {
    // err.message identifies the failure mode (e.g. "signature mismatch")
  }
}
```

## Common Pitfalls

- **Wrong package on the server**: `stream-chat@10+` is client-side only. Use `@stream-io/node-sdk` (`new StreamClient(...)`), not `StreamChat.getInstance(...)`.
- **Default 1-hour token TTL**: `generateUserToken` defaults to 1 hour if neither `validity_in_seconds` nor `exp` is given (unlike Go/Python/Java which default to non-expiring).
- **Custom fields under `custom`**: Put custom user, channel, message, and attachment properties inside `custom: { ... }`; on attachments, `custom` is required (pass `{}` when empty).
- **`filter_conditions` & member shapes**: `queryChannels` takes `{ filter_conditions, sort, limit }` (not positional args). `add_members` takes `[{ user_id }]` objects, whereas `remove_members` takes string IDs `["id"]`.
- **Raw body for webhooks**: Passing a parsed JSON object instead of raw `Buffer`/string bytes causes signature verification to fail.
- **Server messages skip moderation**: Set `force_moderation: true` next to `message` if server-sent messages must be moderated.

## Deeper Docs

```bash
d=$(getstream docs chat/node)  # $d/_index.md, $d/creating-channels.md, $d/query-channels.md, $d/send-message.md, $d/channel-members.md
p=$(getstream docs platform)   # $p/authentication.md, $p/users.md, $p/webhooks.md
```
