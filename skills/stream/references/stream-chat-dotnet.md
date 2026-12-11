# Stream Chat - .NET (Server) Quick Reference

Uses the official multi-product generated NuGet package `getstream-net` (namespace `GetStream`, replacing legacy `stream-chat-net`).

## Install & Imports

```bash
dotnet add package getstream-net
```

```csharp
using GetStream;
using GetStream.Models;
```

## Client Init & Token Generation

`StreamClient` (Root) has no `.Chat` property. Build both `StreamClient` and `ChatClient` from the same `ClientBuilder` (or `new ChatClient(client)`) so they share one HTTP pool.

```csharp
// Reads STREAM_API_KEY and STREAM_API_SECRET (+ .env in cwd unless .SkipEnvLoad() is called)
var builder = new ClientBuilder(); // or .ApiKey(apiKey).ApiSecret(apiSecret).SkipEnvLoad()

var client = builder.Build();            // Root: users, tokens, app, tasks, webhooks
var chat   = builder.BuildChatClient();  // Chat: channels, messages (or new ChatClient(client))
// Moderation: builder.BuildModerationClient();

// User token with TimeSpan duration (defaults to 1 hour if omitted; iat added automatically)
var token = client.CreateUserToken("john", expiration: TimeSpan.FromHours(24));
```

## Users

Every generated operation is async (`*Async`) and returns `Task<StreamResponse<T>>` with nullable `.Data`.

```csharp
var userResp = await client.UpdateUsersAsync(new UpdateUsersRequest
{
    Users = new Dictionary<string, UserRequest> { ["john"] = new() { ID = "john", Name = "John", Role = "admin", Custom = new Dictionary<string, object> { ["plan"] = "pro" } } },
});
var users = userResp.Data?.Users;

// Partial update (set / unset specific fields or revoke tokens)
await client.UpdateUsersPartialAsync(new UpdateUsersPartialRequest
{
    Users = new List<UpdateUserPartialRequest>
    {
        new() { ID = "john", Set = new Dictionary<string, object> { ["role"] = "admin" }, Unset = new List<string> { "old_field" } },
    },
});

// Soft delete (async, returns task ID) and restore
await client.DeleteUsersAsync(new DeleteUsersRequest { UserIds = new List<string> { "john" } });
await client.RestoreUsersAsync(new RestoreUsersRequest { UserIds = new List<string> { "john" } });
```

## Channels & Members

There is no channel object in `getstream-net`: every channel method sits on `ChatClient` and takes `(channelType, channelId, request)` as leading arguments.

```csharp
await chat.GetOrCreateChannelAsync("messaging", "general", new ChannelGetOrCreateRequest
{
    Data = new ChannelInput
    {
        CreatedByID = "john",
        Members = new List<ChannelMemberRequest> { new() { UserID = "john" }, new() { UserID = "jane" } },
        Custom = new Dictionary<string, object> { ["name"] = "General" },
    },
});

// Distinct channel (ID hashed from members)
await chat.GetOrCreateDistinctChannelAsync("messaging", new ChannelGetOrCreateRequest
{
    Data = new ChannelInput { CreatedByID = "john", Members = new List<ChannelMemberRequest> { new() { UserID = "john" } } },
});

// Add / remove members and moderators (up to 100 per call)
await chat.UpdateChannelAsync("messaging", "general", new UpdateChannelRequest
{
    AddMembers = new List<ChannelMemberRequest> { new() { UserID = "thierry" } },
    RemoveMembers = new List<string> { "tommaso" },
    AddModerators = new List<string> { "thierry" },
});

// Query channels
var queryResp = await chat.QueryChannelsAsync(new QueryChannelsRequest
{
    FilterConditions = new Dictionary<string, object>
    {
        ["type"] = "messaging",
        ["members"] = new Dictionary<string, object> { ["$in"] = new[] { "john" } },
    },
    Sort = new List<SortParamRequest> { new() { Field = "last_message_at", Direction = -1 } },
    Limit = 10,
});
```

## Messages & Webhooks

Server-side `SendMessageAsync` requires `UserID` on `MessageRequest`. Webhook verification handles gzip automatically when passed raw `byte[]` body bytes.

```csharp
// Send server message (set ForceModeration = true on SendMessageRequest to moderate)
var sendResp = await chat.SendMessageAsync("messaging", "general", new SendMessageRequest
{
    Message = new MessageRequest { Text = "Hello, @jane!", UserID = "john", MentionedUsers = new List<string> { "jane" }, Custom = new Dictionary<string, object> { ["priority"] = "high" } },
});
var msgId = sendResp.Data!.Message.ID;

// Full update, partial update, and delete (soft / hard)
await chat.UpdateMessageAsync(msgId, new UpdateMessageRequest { Message = new MessageRequest { Text = "Edited", UserID = "john" } });
await chat.UpdateMessagePartialAsync(msgId, new UpdateMessagePartialRequest
{
    Set = new Dictionary<string, object> { ["text"] = "Edited again" }, Unset = new List<string> { "color" }, UserID = "john",
});
await chat.DeleteMessageAsync(msgId);
await chat.DeleteMessageAsync(msgId, new { hard = "true" });

// Verify and parse webhook (raw byte[] + X-Signature header). Throws StreamInvalidWebhookException.
var ev = client.VerifyAndParseWebhook(rawBodyBytes, signature);
// Stateless helper: GetStream.Webhook.VerifyAndParseWebhook(rawBodyBytes, signature, apiSecret);
```

## Common Pitfalls

- **Separate group clients & no channel object**: `StreamClient` has no `.Chat` property; hold `StreamClient` and `ChatClient` separately (built from the same `ClientBuilder`) and pass `(type, id)` to every channel call.
- **Nullable `StreamResponse<T>.Data`**: Check `resp.Data` for null (CS8602 under nullable reference types), and always `await` every `*Async` call.
- **`object request` query methods**: Methods declared `MethodAsync(..., object request = null)` (e.g. `DeleteMessageAsync`, `GetPinnedMessagesAsync`) reflect and lowercase property names (not snake_case), silently dropping multi-word or dictionary properties. Use exact lowercase wire names on an anonymous object (`new { hard = "true" }`); payload queries like `QueryUsersAsync` accept typed `*Payload` models.
- **Token expiration type & default**: `CreateUserToken` takes a `TimeSpan?` duration (not `DateTimeOffset?`) and defaults to 1 hour if omitted.
- **Auto `.env` load & default value types**: `ClientBuilder` loads `.env` from cwd unless `.SkipEnvLoad()` is called. Non-nullable value-type fields (`int`, `bool`) on request models serialize their defaults when unset.

## Deeper Docs

```bash
d=$(getstream docs chat/dotnet-csharp)  # $d/backend.md, $d/creating-channels.md, $d/query-channels.md, $d/send-message.md
p=$(getstream docs platform)            # $p/authentication.md, $p/users.md, $p/webhooks.md
```
