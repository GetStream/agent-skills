# Stream Chat - Java (Server) Quick Reference

Uses the official multi-product generated SDK `io.getstream:stream-sdk-java` (client API with builders, replacing legacy static-method `stream-chat-java`).

## Install & Imports

Published to the Stream Maven repository (`https://stream-io-repo.com`).

```groovy
// Gradle (Maven: add <repository> https://stream-io-repo.com and same GAV)
repositories { mavenCentral(); maven { url "https://stream-io-repo.com" } }
dependencies { implementation 'io.getstream:stream-sdk-java:11.0.0' }
```

```java
import io.getstream.models.*;
import io.getstream.services.Chat;
import io.getstream.services.framework.StreamSDKClient;
import java.util.List;
import java.util.Map;
```

## Client Init & Token Generation

Share one `StreamSDKClient` per process. Root ops live on `client`; product namespaces are `client.chat()` and `client.moderation()`.

```java
// Reads STREAM_API_KEY and STREAM_API_SECRET (+ STREAM_BASE_URL, STREAM_API_TIMEOUT)
var client = new StreamSDKClient(); // or new StreamSDKClient(apiKey, apiSecret)
Chat chat = client.chat();

// User token with validity in seconds (omitting validity creates a non-expiring token; iat backdated 5s)
String token = client.tokenBuilder().createToken("john", 3600);
```

## Users

Calls on `client` and `chat` return a lazy `StreamRequest<T>` -- you **must** call `.execute()`, then read `.getData()`. Upsert up to 100 users per call.

```java
// Upsert users (roles can only be set server-side; custom attributes go under custom)
client.updateUsers(UpdateUsersRequest.builder()
    .users(Map.of("john", UserRequest.builder().id("john").name("John").role("admin").custom(Map.of("plan", "pro")).build()))
    .build()).execute();

// Partial update (set / unset specific fields or revoke tokens)
client.updateUsersPartial(UpdateUsersPartialRequest.builder()
    .users(List.of(UpdateUserPartialRequest.builder()
        .id("john").set(Map.of("role", "admin", "meta.tier", 2)).unset(List.of("old_field")).build()))
    .build()).execute();

// Soft delete (async, returns task ID) and restore
client.deleteUsers(DeleteUsersRequest.builder().userIds(List.of("john")).build()).execute();
client.restoreUsers(RestoreUsersRequest.builder().userIds(List.of("john")).build()).execute();
```

## Channels & Members

Methods on `chat.channel(type, id)` execute immediately (one-step, no `.execute()`). Methods directly on `chat` are two-step and require `.execute()`.

```java
// Get-or-create channel on channel object (one-step: returns StreamResponse directly)
chat.channel("messaging", "general").getOrCreate(GetOrCreateChannelRequest.builder()
    .data(ChannelInput.builder()
        .createdByID("john")
        .members(List.of(ChannelMemberRequest.builder().userID("john").build(), ChannelMemberRequest.builder().userID("jane").build()))
        .custom(Map.of("name", "General"))
        .build())
    .build());

// Distinct channel (two-step on chat: call .execute())
chat.getOrCreateDistinctChannel("messaging", GetOrCreateDistinctChannelRequest.builder()
    .data(ChannelInput.builder().createdByID("john").members(List.of(ChannelMemberRequest.builder().userID("john").build())).build())
    .build()).execute();

// Add / remove members and moderators (one-step on channel object; up to 100 per call)
chat.channel("messaging", "general").update(UpdateChannelRequest.builder()
    .addMembers(List.of(ChannelMemberRequest.builder().userID("thierry").build()))
    .removeMembers(List.of("tommaso")).addModerators(List.of("thierry")).hideHistory(true)
    .build());

// Query channels (two-step on chat: call .execute())
var resp = chat.queryChannels(QueryChannelsRequest.builder()
    .filterConditions(Map.of("type", "messaging", "members", Map.of("$in", List.of("john"))))
    .sort(List.of(SortParamRequest.builder().field("last_message_at").direction(-1).build()))
    .limit(10)
    .build()).execute();
var channels = resp.getData().getChannels();
```

## Messages & Webhooks

Server-side `sendMessage` requires `.userID(...)` on `MessageRequest`. Webhook verification handles gzip automatically when passed raw `byte[]` body bytes.

```java
// Send server message (one-step on channel object; set forceModeration(true) to moderate)
var sendResp = chat.channel("messaging", "general").sendMessage(SendMessageRequest.builder()
    .message(MessageRequest.builder()
        .text("Hello, @jane!").userID("john").mentionedUsers(List.of("jane")).custom(Map.of("priority", "high"))
        .build())
    .build());
String msgId = sendResp.getData().getMessage().getId();

// Full update, partial update, and delete (two-step on chat: call .execute())
chat.updateMessage(msgId, UpdateMessageRequest.builder()
    .message(MessageRequest.builder().text("Edited").userID("john").build()).build()).execute();
chat.updateMessagePartial(msgId, UpdateMessagePartialRequest.builder()
    .set(Map.of("text", "Edited again")).unset(List.of("color")).userID("john").build()).execute();
chat.deleteMessage(msgId, DeleteMessageRequest.builder().Hard(true).build()).execute();

// Verify and parse webhook (raw byte[] + X-Signature header). Throws io.getstream.Webhook.InvalidWebhookError.
var event = client.verifyAndParseWebhook(rawBodyBytes, signature);
// Stateless helper: io.getstream.Webhook.verifyAndParseWebhook(rawBodyBytes, signature, apiSecret);
```

## Common Pitfalls

- **Forgetting `.execute()`**: Calls on `client`, `client.chat()`, and `client.moderation()` return a lazy `StreamRequest<T>` that compiles and silently sends nothing unless `.execute()` is called. Calls on `chat.channel(type, id)` are one-step and already executed.
- **Builder field casing**: ID suffixes use uppercase `ID` (`.userID()`, `.createdByID()`, `.parentID()`), and query-parameter builder methods are Capitalized (e.g. `DeleteMessageRequest.builder().Hard(true)`, `GetReactionsRequest.builder().Limit(10)`), while body fields are `lowerCamelCase`.
- **Stream Maven repository**: Add `https://stream-io-repo.com` to Maven/Gradle repositories or `io.getstream:stream-sdk-java` will fail to resolve.
- **No-request overloads**: Many `chat.*` methods have an overload without the request object that silently drops options if called by mistake.
- **Token validity is seconds**: `client.tokenBuilder().createToken(userId, seconds)` takes seconds (not a `Date` like legacy `User.createToken`); omitting it creates a non-expiring token.

## Deeper Docs

```bash
d=$(getstream docs chat/java)  # $d/backend.md, $d/creating-channels.md, $d/query-channels.md, $d/send-message.md
p=$(getstream docs platform)   # $p/authentication.md, $p/users.md, $p/webhooks.md
```
