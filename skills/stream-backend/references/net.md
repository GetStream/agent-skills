# .NET

`stream-chat-net` to `getstream-net`.

Read with [`operations.md`](operations.md), which holds the operation mapping. This file covers only what is specific to .NET.

## Naming

Take the operation name from `operations.md` and append `Async`. `UpdateUsers` is `UpdateUsersAsync`, `QueryBannedUsers` is `QueryBannedUsersAsync`, `CheckSQS` is `CheckSQSAsync`. Every generated operation is async; there is no synchronous overload.

Legacy .NET names the operation after the client it hangs off, so the method name alone does not identify it: `UserClient.DeleteAsync`, `ChannelClient.DeleteAsync`, `BlocklistClient.DeleteAsync` and `CommandClient.DeleteAsync` are four unrelated operations. Use the table below to go from the legacy pair to the operation, then `operations.md` for what that operation does.

## Clients

The legacy SDK had one `StreamClient` handing out sub-clients (`GetUserClient()`, `GetChannelClient()`). The generated SDK has four independent clients, each built separately:

```csharp
using GetStream;

var builder = new ClientBuilder().ApiKey(apiKey).ApiSecret(apiSecret);

var client     = builder.Build();                  // StreamClient, the Root group
var chat       = builder.BuildChatClient();        // ChatClient
var moderation = builder.BuildModerationClient();  // ModerationClient
```

| Group | In .NET |
|---|---|
| Root | `builder.Build()`, a `StreamClient` |
| Chat | `builder.BuildChatClient()` |
| Moderation | `builder.BuildModerationClient()` |
| Video, Feeds | `BuildVideoClient()`, `BuildFeedsClient()`, not migration targets |

**`StreamClient` has no accessor for the other groups.** A migration that keeps a single client field and expects `client.Chat` will not compile. Hold each client you use as its own field, built from the same builder so they share the configured transport. `new StreamClient(apiKey, apiSecret)` also works for the Root group alone.

## There is no channel object

Every channel operation is a method on `ChatClient` taking the channel type and id as leading arguments, and it **keeps the noun** that `operations.md` says the channel object drops:

```csharp
await chat.TruncateChannelAsync("messaging", "general", new TruncateChannelRequest { });
await chat.UpdateChannelPartialAsync(type, id, request);
```

So the table's `Channel.Truncate` is `TruncateChannelAsync(type, id, ...)`, `Channel.Delete` is `DeleteChannelAsync(type, id, ...)`, and `Channel.SendFile` is `UploadChannelFileAsync(type, id, ...)`.

## Requests and responses

Operations take a single request object, built with an object initializer, plus an optional `CancellationToken`. Optional fields are omitted rather than set to null:

```csharp
var response = await client.UpdateUsersAsync(new UpdateUsersRequest
{
    Users = new Dictionary<string, UserRequest> { ["alice"] = new UserRequest { ID = "alice", Name = "Alice" } },
});
var users = response.Data?.Users;
```

The return is `Task<StreamResponse<T>>`, and **`StreamResponse<T>.Data` is nullable**. In a project with nullable reference types enabled, every field read off a response needs a null check or a `!`. Legacy responses were the payload itself, so each migrated read gains a level and a nullability decision. Pick one convention for the whole migration and say which in the report.

## Operation map

Legacy `IXClient.MethodAsync` to the operation name in [`operations.md`](operations.md). Append `Async` to get the .NET method. Confirm each against the SDK source before using it.

### App and infrastructure (`IAppClient`, `ITaskClient`, `IStatsClient`)

| Legacy | Operation | Group |
|---|---|---|
| `GetAppSettingsAsync`, `UpdateAppSettingsAsync` | `GetApp`, `UpdateApp` | Root |
| `RevokeTokensAsync` | `UpdateApp` | Root |
| `GetRateLimitsAsync` | `GetRateLimits` | Root |
| `CheckPushAsync`, `CheckSqsPushAsync`, `CheckSnsPushAsync` | `CheckPush`, `CheckSQS`, `CheckSNS` | Root |
| `UpsertPushProviderAsync`, `ListPushProvidersAsync`, `DeletePushProviderAsync` | the matching push provider operations | Root |
| `GetTaskStatusAsync` | `GetTask` | Root |
| `QueryTeamUsageStatsAsync` | `QueryTeamUsageStats` | Chat |

### Users (`IUserClient`)

| Legacy | Operation | Group |
|---|---|---|
| `UpsertAsync`, `UpsertManyAsync` | `UpdateUsers` | Root |
| `QueryAsync` | `QueryUsers` | Root |
| `UpdatePartialAsync`, `UpdateManyPartialAsync` | `UpdateUsersPartial` | Root |
| `DeleteAsync`, `DeleteManyAsync` | `DeleteUsers` | Root |
| `DeactivateAsync`, `ReactivateAsync` | `DeactivateUser`, `ReactivateUser` | Root |
| `ExportAsync`, `ExportUsersAsync` | `ExportUser`, `ExportUsers` | Root |
| `CreateGuestAsync` | `CreateGuest` | Root |
| `RevokeUserTokenAsync`, `RevokeManyUserTokensAsync` | `UpdateUsersPartial` | Root |
| `BlockUserAsync`, `UnblockUserAsync`, `GetBlockedUsersAsync` | `BlockUsers`, `UnblockUsers`, `GetBlockedUsers` | Root |
| `GetUserActiveLiveLocationsAsync`, `UpdateUserLiveLocationAsync` | `GetUserLiveLocations`, `UpdateLiveLocation` | Root |
| `BanAsync`, `UnbanAsync` | `Ban`, `Unban` | Moderation |
| `ShadowBanAsync`, `RemoveShadowBanAsync` | `Ban` with `Shadow = true`, `Unban` | Moderation |
| `MuteAsync`, `UnmuteAsync` | `Mute`, `Unmute` | Moderation |
| `QueryBannedUsersAsync`, `QueryFutureChannelBansAsync` | `QueryBannedUsers`, `QueryFutureChannelBans` | Chat |
| `MarkAllReadAsync`, `MarkDeliveredAsync` | `MarkChannelsRead`, `MarkDelivered` | Chat |

### Channels (`IChannelClient`)

All on Chat.

| Legacy | Operation |
|---|---|
| `GetOrCreateAsync` | `GetOrCreateChannel`, or `GetOrCreateDistinctChannel` where the legacy call passed no id |
| `QueryChannelsAsync`, `QueryMembersAsync` | `QueryChannels`, `QueryMembers` |
| `UpdateAsync`, `PartialUpdateAsync` | `UpdateChannel`, `UpdateChannelPartial` |
| `DeleteAsync`, `DeleteChannelsAsync`, `TruncateAsync` | `DeleteChannel`, `DeleteChannels`, `TruncateChannel` |
| `HideAsync`, `ShowAsync`, `MuteChannelAsync`, `UnmuteChannelAsync` | `HideChannel`, `ShowChannel`, `MuteChannel`, `UnmuteChannel` |
| `AddMembersAsync`, `RemoveMembersAsync`, `AddModeratorsAsync`, `DemoteModeratorsAsync` | `UpdateChannel`, all four as a members payload |
| `InviteAsync`, `AcceptInviteAsync`, `RejectInviteAsync`, `AssignRolesAsync` | `UpdateChannel`, same |
| `UpdateMemberPartialAsync`, `PinAsync`, `UnpinAsync`, `ArchiveAsync`, `UnarchiveAsync` | `UpdateMemberPartial`, all five |
| `AddFilterTagsAsync`, `RemoveFilterTagsAsync` | `UpdateChannel` |
| `UpdateChannelsBatchAsync` | `ChannelBatchUpdate` |
| `ExportChannelAsync`, `ExportChannelsAsync` | `ExportChannels` |
| `GetExportChannelsStatusAsync` | `GetTask`, which is on Root |

`ChannelBatchUpdater()`, reached through `BatchUpdater()`, is a legacy fluent helper over `UpdateChannelsBatchAsync`. It has no generated counterpart; build the batch request directly.

### Messages, reactions and events (`IMessageClient`, `IReactionClient`, `IEventClient`, `IThreadClient`)

All on Chat.

| Legacy | Operation |
|---|---|
| `SendMessageAsync`, `SendMessageToThreadAsync` | `SendMessage`, the second with a parent id on the message |
| `ScheduleMessageAsync` | `SendMessage` with the scheduled field set |
| `GetMessageAsync`, `GetMessagesAsync`, `GetRepliesAsync` | `GetMessage`, `GetManyMessages`, `GetReplies` |
| `UpdateMessageAsync`, `UpdateMessagePartialAsync`, `DeleteMessageAsync` | `UpdateMessage`, `UpdateMessagePartial`, `DeleteMessage` |
| `PinMessageAsync`, `UnpinMessageAsync` | `UpdateMessagePartial` |
| `SearchAsync`, `TranslateMessageAsync`, `CommitMessageAsync` | `Search`, `TranslateMessage`, `CommitMessage` |
| `RunMessageCommandActionAsync` | `RunMessageAction` |
| `MarkReadAsync` | `MarkRead` |
| `UploadFileAsync`, `UploadImageAsync` | `UploadChannelFile`, `UploadChannelImage` |
| `DeleteFileAsync`, `DeleteImageAsync` | `DeleteChannelFile`, `DeleteChannelImage` |
| `CreateReminderAsync`, `UpdateReminderAsync`, `DeleteReminderAsync`, `QueryRemindersAsync` | the matching reminder operations |
| `UpdateScheduledMessageAsync`, `DeleteScheduledMessageAsync`, `QueryScheduledMessagesAsync`, `SendScheduledMessageNowAsync` | the matching scheduled message operations |
| `SendReactionAsync`, `DeleteReactionAsync`, `GetReactionsAsync` | `SendReaction`, `DeleteReaction`, `GetReactions` |
| `SendEventAsync`, `SendUserCustomEventAsync` | `SendEvent`, `SendUserCustomEvent` |
| `QueryThreadsAsync` | `QueryThreads` |

### Moderation and flags (`IFlagClient`, `IModerationClient`)

| Legacy | Operation | Group |
|---|---|---|
| `FlagMessageAsync`, `FlagUserAsync` | `Flag`, with the entity type distinguishing them | Moderation |
| `QueryMessageFlags` | `QueryMessageFlags` | Chat |
| `QueryFlagReportsAsync` | `QueryReviewQueue`, a **Decision** row in `operations.md` | Moderation |
| `ReviewFlagReportAsync` | `SubmitAction` | Moderation |
| `CheckAsync` | `Check` | Moderation |
| `CheckUserProfileAsync` | `Check`, see below | Moderation |

`CheckUserProfileAsync` is a legacy convenience wrapper. It calls the same check endpoint with four values the caller never passed: entity type `user_profile`, config key `user_profile:default`, `ForceSync = true`, and `TestMode = true`. Migrating it to a bare `CheckAsync` silently drops all four and changes what the call does. Carry them explicitly, or classify the call as needing a decision.

### Configuration, devices and imports

| Legacy | Operation | Group |
|---|---|---|
| `IBlocklistClient.CreateAsync`, `GetAsync`, `UpdateAsync`, `DeleteAsync`, `ListAsync` | `CreateBlockList`, `GetBlockList`, `UpdateBlockList`, `DeleteBlockList`, `ListBlockLists` | Root |
| `IChannelTypeClient.CreateChannelTypeAsync`, `GetChannelTypeAsync`, `UpdateChannelTypeAsync`, `DeleteChannelTypeAsync`, `ListChannelTypesAsync` | `CreateChannelType`, `GetChannelType`, `UpdateChannelType`, `DeleteChannelType`, `ListChannelTypes` | Chat |
| `ICommandClient.CreateAsync`, `GetAsync`, `UpdateAsync`, `DeleteAsync`, `ListAsync` | `CreateCommand`, `GetCommand`, `UpdateCommand`, `DeleteCommand`, `ListCommands` | Chat |
| `IDeviceClient.AddDeviceAsync`, `GetDevicesAsync`, `RemoveDeviceAsync` | `CreateDevice`, `ListDevices`, `DeleteDevice` | Root |
| `IPermissionClient.CreatePermissionAsync`, `GetPermissionAsync`, `UpdatePermissionAsync`, `DeletePermissionAsync`, `ListPermissionsAsync` | `CreatePermission`, `GetPermission`, `UpdatePermission`, `DeletePermission`, `ListPermissions` | Root |
| `IPermissionClient.CreateRoleAsync`, `DeleteRoleAsync`, `ListRolesAsync` | `CreateRole`, `DeleteRole`, `ListRoles` | Root |
| `IImportClient.CreateImportAsync`, `CreateImportUrlAsync`, `GetImportAsync`, `ListImportsAsync` | `CreateImport`, `CreateImportURL`, `GetImport`, `ListImports` | Root |

### Not API calls

`IUserClient.CreateToken(userId, expiration, issuedAt)` becomes `StreamClient.CreateUserToken(userId, expiration)`. The expiry type changes with it, from a `DateTimeOffset?` absolute instant to a `TimeSpan?` duration; `operations.md` covers that change under `CreateToken`. The legacy `issuedAt` argument has no replacement.

Do not look for `GenerateJwt` or `GenerateServerSideJwt` in customer code. They sit on `IJwtGeneratorClient`, which is **`internal`**, so no customer can call them and the factory exposes no accessor for it. The token path a customer actually uses is `CreateToken` on the user client. `VerifyWebhook`, `VerifyAndParseWebhook`, `ParseSqs` and `ParseSns` have counterparts in `Webhook.cs`, but they are **static methods that take the API secret as an argument** rather than instance methods on a client that already holds it. The call sites change shape even though the names match.

## Verify

```bash
dotnet build
dotnet test
```

A clean build is real evidence for operations that take a typed request: wrong request types, wrong property names and wrong arity all fail here. Three things it will not catch:

- A missing `await`, which leaves a `Task` unobserved and the call effectively unordered. Treat `CS4014` as an error for the migration, not a warning.
- A `.Data` read that compiles because the project has nullable reference types off. Say in the report which it was, because the two give very different confidence.
- **Anything at all about an operation whose parameter is typed `object`.** See below; this is the one that matters.

### The `object request` operations get no compiler help whatsoever

Around 110 methods across `ChatClient`, `CommonClient` and `ModerationClient` are declared `MethodAsync(..., object request = null)`. The parameter is `object`, so **every** argument compiles: a wrong type, a misspelled property, a payload meant for a different operation. The build tells you nothing.

What happens at runtime is worse than a rejection. The value goes to `QueryParamsHelper.ExtractQueryParams`, which reflects over its properties, lowercases each name, and calls `ToString()` on each value. A nested filter is not serialized to JSON; it is stringified. Passing the payload type the migration docs show produces this:

```
filterconditions = System.Collections.Generic.Dictionary`2[System.String,System.Object]
limit            = 10
```

The server cannot read that, so **the filter is silently dropped and the query returns unfiltered results**. A scoped admin or moderation query becomes an unscoped one, with no error anywhere. This was reproduced directly against `QueryUsersPayload`.

It hits exactly the payload-query operations `operations.md` flags: `QueryUsersAsync`, `QueryBannedUsersAsync`, `QueryMessageFlagsAsync`, `QueryMembersAsync` and `SearchAsync`.

The wire format these endpoints want is a single `payload` query parameter holding the whole JSON, which is what the SDK's own integration tests build by hand rather than calling the typed method:

```csharp
var json = JsonSerializer.Serialize(payload, JsonOptions);
var queryParams = new Dictionary<string, string> { ["payload"] = json };
await StreamClient.MakeRequestAsync<object, QueryUsersResponse>(
    "GET", "/api/v2/users", queryParams, null, null);
```

Treat any migrated call into an `object request` parameter as **needs a decision**, not safe, however clean the build is. Check the method's declared parameter type before classifying it, and tell the customer which of their queries land here.
