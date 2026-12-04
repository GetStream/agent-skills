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

**Client settings** are `ClientBuilder` methods: `BaseUrl`, `RequestTimeout`, `ConnectTimeout`, `IdleTimeout`, `MaxConnsPerHost`, `HttpClient`, `Logger`. The builder loads environment variables and a `.env` file from the working directory unless `SkipEnvLoad()` is called.

**`StreamClient` has no accessor for the other groups.** A migration that keeps a single client field and expects `client.Chat` will not compile. Hold each client you use as its own field, built from the same builder so they share the configured transport. `new StreamClient(apiKey, apiSecret)` also works for the Root group alone.

## There is no channel object

Every channel operation is a method on `ChatClient` taking the channel type and id as leading arguments, and it **keeps the noun** that `operations.md` says the channel object drops:

```csharp
await chat.TruncateChannelAsync("messaging", "general", new TruncateChannelRequest { });
await chat.UpdateChannelPartialAsync(type, id, request);
```

So the table's `Channel.Truncate` is `TruncateChannelAsync(type, id, ...)`, `Channel.Delete` is `DeleteChannelAsync(type, id, ...)`, and `Channel.SendFile` is `UploadChannelFileAsync(type, id, ...)`.

## Requests and responses

Operations take a single request object, built with an object initializer, plus an optional `CancellationToken`. Unset nullable fields are not sent. Non-nullable value-type fields (`int`, `bool`, enums and structs) are always sent, with their default when unset, so set each one the legacy request sent and check what the default sends:

```csharp
var response = await client.UpdateUsersAsync(new UpdateUsersRequest
{
    Users = new Dictionary<string, UserRequest> { ["alice"] = new UserRequest { ID = "alice", Name = "Alice" } },
});
var users = response.Data?.Users;
```

The return is `Task<StreamResponse<T>>`, and **`StreamResponse<T>.Data` is nullable**. In a project with nullable reference types enabled, every field read off a response needs a null check or a `!`. Legacy responses were the payload itself, so each migrated read gains a level and a nullability decision. Pick one convention for the whole migration and say which in the report.

Writing `response.Data.Users` without one still builds, reporting `warning CS8602: Dereference of a possibly null reference` per read. That is a warning until the project sets `TreatWarningsAsErrors`, at which point the same migration fails the build. Check the project's setting before deciding the convention, and count the warnings rather than reading "Build succeeded" as clean.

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
| `QueryFlagReportsAsync` | `QueryReviewQueue`, under the flag store rule in `operations.md` | Moderation |
| `ReviewFlagReportAsync` | `SubmitAction` | Moderation |
| `CheckAsync` | `Check` | Moderation |
| `CheckUserProfileAsync` | `Check`, see below | Moderation |

`CheckUserProfileAsync` is a legacy convenience wrapper. It calls the same check endpoint with four values the caller never passed: entity type `user_profile`, config key `user_profile:default`, `ForceSync = true`, and `TestMode = true`. Migrating it to a bare `CheckAsync` silently drops all four and changes what the call does. Carry them explicitly so the request matches the legacy one.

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

Worse, most of them then alter what you passed. Each generated client turns the object into query parameters with a private `ExtractQueryParams`, which reflects over its properties and lowercases each name. Read it in the installed version; in 17.x lists are comma-joined and dates are ISO 8601 UTC, and two things still break:

```
dictionary filter  filter  = [role, System.Collections.Generic.Dictionary`2[...]]
multi-word name    idgte   = msg-1          (the server wants id_gte)
```

A stringified filter is not a filter, so **the parameter is silently dropped and the call returns unfiltered or default results**, with no error anywhere. The lowercasing is not snake_casing, so any multi-word parameter is dropped too.

No request model exists for these operations, so there is nothing to look the names up in. The only spelling that survives is the exact lowercase wire name, written as an anonymous object:

```csharp
await chat.GetPinnedMessagesAsync(type, id, new { limit = 10 });   // survives
await chat.GetPinnedMessagesAsync(type, id, new { IDGte = "m1" }); // becomes idgte, dropped
```

Migrate these call sites, then **list every one of them in the report** as unverified by the build, with the values each was meant to send. Flag any that passed a filter or a multi-word parameter, and keep those through the raw request (`operations.md`, Keeping legacy behavior).

The payload-query operations are a separate, healthy case. `QueryUsersAsync`, `QueryBannedUsersAsync`, `QueryMessageFlagsAsync`, `QueryMembersAsync` and `SearchAsync` take `object` too, but they JSON-serialize the whole thing into a single `payload` parameter rather than reflecting over it, so passing the matching `...Payload` type works:

```csharp
await client.QueryUsersAsync(new QueryUsersPayload
{
    FilterConditions = new Dictionary<string, object> { ["role"] = new Dictionary<string, object> { ["$eq"] = "admin" } },
    Limit = 10,
});
```

A call into an `object request` parameter is **not Safe on a clean build alone**: confirm its query in the behavior diff, or keep it through the raw request. Check the method's declared parameter type before classifying it, and tell the customer which of their queries land here.
