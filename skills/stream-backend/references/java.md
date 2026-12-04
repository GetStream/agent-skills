# Java

`stream-chat-java` to `stream-sdk-java`.

Read with [`operations.md`](operations.md), which holds the operation mapping. This file covers only what is specific to Java, and Java diverges more than the others, so read it before touching code.

## The shape changed, not just the names

The legacy SDK is a **static builder API**. Operations hang off model classes and nothing is called on a client:

```java
User.upsert().user(userRequest).request();
App.get().request();
Channel.getOrCreate("messaging", "general").request();
```

The generated SDK is a **client API** with request objects:

```java
var client = new StreamSDKClient(apiKey, apiSecret);
client.updateUsers(UpdateUsersRequest.builder().users(users).build()).execute();
```

So the casing rule in `operations.md` does not get you there. Legacy Java names an operation as `Model.verb()`, which carries no information about which operation it is: `User.delete()`, `Channel.delete()`, `Message.delete()` and `Blocklist.delete()` are four unrelated operations that share a method name. Use the table below to go from the legacy pair to the operation, then `operations.md` for what that operation does.

Once you have the operation name, Java spells it in `camelCase`: `UpdateUsers` is `updateUsers`, `CreateBlockList` is `createBlockList`, `CheckSQS` is `checkSQS`.

## Client

```java
import io.getstream.services.framework.StreamSDKClient;

var client = new StreamSDKClient(apiKey, apiSecret);
```

| Group | In Java |
|---|---|
| Root | directly on the client, which implements `Common` |
| Chat | `client.chat()` |
| Moderation | `client.moderation()` |
| Video, Feeds | `client.video()`, `client.feeds()`, not migration targets |

Channel operations go through `client.chat().channel(channelType, channelID)`. On that object the method names drop the noun, as `operations.md` describes.

**Client settings** come from environment variables or a `Properties` object passed to `new StreamSDKClient(properties)`: `io.getstream.url` or `STREAM_BASE_URL`, `io.getstream.timeout` or `STREAM_API_TIMEOUT`, `io.getstream.connection.maxAge` or `STREAM_API_CONNECTION_MAX_AGE`. The legacy SDK read `io.getstream.chat.*` properties and `STREAM_CHAT_*` variables, with separate connect, read and write timeouts and dispatcher limits; map each one, and list any the generated client has no setting for.

## Calls are two-step on the client, one-step on the channel

On the client and the groups, a method returns a `StreamRequest<T>`; it has not run yet. Call `execute()` to get a `StreamResponse<T>`, then `getData()` for the payload:

```java
var response = client.queryUsers(request).execute();
var users = response.getData().getUsers();
```

The legacy equivalent was `.request()`, which both built and sent. **A migrated call that never reaches `execute()` compiles perfectly and makes no HTTP request.** This is the single easiest way to produce a Java migration that builds clean and silently does nothing.

**The channel object is the exception.** Its methods return an already-executed `StreamResponse<T>`, so they take no `execute()` and adding one does not compile:

```java
var channel = client.chat().channel("messaging", "general");
var created = channel.getOrCreate(request);     // StreamResponse, already sent
```

Several operations exist both ways, with different step counts and different request types. `sendMessage`, `getOrCreateChannel` and `truncateChannel` are all on `client.chat()` as two-step `StreamRequest`, and on the channel object as one-step. Pick one spelling per call site and read its return type rather than assuming.

## Requests

Request objects are built, not constructed:

```java
UpdateUsersRequest.builder()
    .users(Map.of("alice", UserRequest.builder().id("alice").name("Alice").build()))
    .build()
```

Optional fields are simply omitted from the builder chain rather than passed as null.

**Builder method names are the field names, and the field names are not what you would write.** Two rules, both of which produce `cannot find symbol` on an otherwise correct call:

- An id suffix is `ID`, not `Id`: `.userID(...)`, `.createdByID(...)`, `.parentID(...)`. The getters match, so a response read is `getUserID()`.
- A field that becomes a **query parameter** keeps its capitalized spec name, while body fields stay lowerCamelCase. In the same SDK, `GetReactionsRequest.builder().Limit(10)` and `QueryUsersRequest.builder().Payload(...)` sit alongside `UpdateMessagePartialRequest.builder().set(...).userID(...)`. The two rules combine, so a request whose fields are all query parameters reads `DeleteDeviceRequest.builder().ID(token).UserID(userId)`, and the same `userID` is lowercase one request over. Check the model's field declaration rather than guessing from the JSON name.

This is also where an argument you expected goes missing. `unban` takes only a request, and the target that Ruby and PHP pass as a separate argument is `UnbanRequest.builder().TargetUserID(...)` here. When a signature has fewer arguments than the operation needs, look for the rest as capitalized fields on the request.

### The no-request overload drops every option silently

Most operations are declared twice, once taking a request and once without it:

```java
public StreamRequest<GetReactionsResponse> getReactions(String id, GetReactionsRequest request);
public StreamRequest<GetReactionsResponse> getReactions(String id);
```

So a migrated call that loses its options still compiles, and so does one that gains options the legacy call never sent. **Legacy builder setters are not always wire fields**: some legacy requests accept an option and never send it, so copying the builder chain across changes the request. Compare the wire, not the builder chain, with the behavior diff in `migrate.md` M6.

## Operation map

Legacy `Model.verb()` to the operation name in [`operations.md`](operations.md). Confirm each against the SDK source before using it.

### App and infrastructure

| Legacy | Operation |
|---|---|
| `App.get` | `GetAppSettings` |
| `App.update` | `UpdateAppSettings` |
| `App.revokeTokens` | `RevokeTokens` |
| `App.getRateLimits` | `GetRateLimits` |
| `App.checkSqs`, `App.checkSns`, `App.checkPush` | `CheckSqs`, `CheckSns`, `CheckPush` |
| `App.upsertPushProvider`, `App.listPushProviders`, `App.deletePushProvider` | the matching push provider operations |
| `TaskStatus.get` | `GetTask` |
| `TeamUsageStats.queryTeamUsageStats` | `QueryTeamUsageStats` |

### Users

| Legacy | Operation |
|---|---|
| `User.upsert` | `UpsertUsers` |
| `User.list` | `QueryUsers` |
| `User.partialUpdate` | `PartialUpdateUsers` |
| `User.delete`, `User.deleteMany` | `DeleteUsers` |
| `User.deactivate`, `User.reactivate` | `DeactivateUser`, `ReactivateUser` |
| `User.export` | `ExportUser` |
| `User.createGuest` | `CreateGuestUser` |
| `User.revokeToken`, `User.revokeTokens` | `RevokeUserToken`, `RevokeTokens` |
| `User.createToken` | `TokenBuilder.createToken`, see below |
| `User.ban`, `User.unban` | `BanUser`, `UnBanUser` |
| `User.shadowBan`, `User.removeShadowBan` | `ShadowBan`, `UnBanUser` |
| `User.queryBanned` | `QueryBannedUsers` |
| `User.queryFutureChannelBans` | `QueryFutureChannelBans` |
| `User.mute`, `User.unmute` | `MuteUser`, `UnmuteUser` |
| `User.flag`, `User.unflag` | `FlagUser`, `UnflagUser` |

`User.createToken(userId, expiresAt, issuedAt)` signs a JWT locally rather than calling the API. It becomes `client.tokenBuilder().createToken(userId, validity)`, where `validity` is a count of seconds rather than an absolute `Date`, and a null one means no `exp` claim on either side. Both backdate `iat` by five seconds. The generated builder takes no `issuedAt`, so a call that passed one keeps its claims only by signing with the JJWT library the SDK already depends on, per `migrate.md` M3.

### Channels

| Legacy | Operation |
|---|---|
| `Channel.getOrCreate` | `CreateChannel` |
| `Channel.getChannel` | Confirm against the SDK; the generated `GetChannel` has no legacy row |
| `Channel.list` | `QueryChannels` |
| `Channel.update`, `Channel.partialUpdate` | `Channel.Update`, `Channel.PartialUpdate` |
| `Channel.delete`, `Channel.deleteMany` | `Channel.Delete`, `DeleteChannels` |
| `Channel.truncate` | `Channel.Truncate` |
| `Channel.hide`, `Channel.show` | `Channel.Hide`, `Channel.Show` |
| `Channel.mute`, `Channel.unmute` | `Channel.Mute`, `Channel.Unmute` |
| `Channel.queryMembers` | `QueryMembers` |
| `Channel.assignRoles` | `Channel.AssignRole` |
| `Channel.updateMemberPartial`, `Channel.pin`, `Channel.unpin`, `Channel.archive`, `Channel.unarchive` | `Channel.PartialUpdateMember` and friends, all one operation |
| `Channel.markRead`, `Channel.markAllRead`, `Channel.markDelivered` | `Channel.MarkRead`, `MarkAllRead`, `MarkDelivered` |
| `Channel.updateBatch` | `UpdateChannelsBatch` |
| `Channel.export`, `Channel.exportStatus` | `ExportChannels`, `GetExportChannelsTask` |

### Messages and reactions

| Legacy | Operation |
|---|---|
| `Message.send`, `Message.get`, `Message.getMany` | `Channel.SendMessage`, `GetMessage`, `GetMessages` |
| `Message.update`, `Message.partialUpdate` | `UpdateMessage`, `PartialUpdateMessage` |
| `Message.delete`, `Message.hardDelete` | `DeleteMessage`, `HardDeleteMessage` |
| `Message.getReplies` | `Channel.GetReplies` |
| `Message.search` | `Search` |
| `Message.translate`, `Message.commit` | `TranslateMessage`, `CommitMessage` |
| `Message.runCommandAction` | `SendAction` |
| `Message.pinMessage`, `Message.unpinMessage` | `PinMessage`, `UnPinMessage` |
| `Message.uploadFile`, `Message.uploadImage` | `Channel.SendFile`, `Channel.SendImage` |
| `Message.deleteFile`, `Message.deleteImage` | `Channel.DeleteFile`, `Channel.DeleteImage` |
| `Message.flag`, `Message.unflag`, `Message.queryFlags` | `FlagMessage`, `UnflagMessage`, `QueryMessageFlags` |
| `MessageHistory.query` | `QueryMessageHistory` |
| `Reaction.send`, `Reaction.delete`, `Reaction.list` | `SendReaction`, `DeleteReaction`, `GetReactions` |
| `Event.send`, `Event.sendUserCustom` | `Channel.SendEvent`, `SendUserCustomEvent` |
| `UnreadCounts.get`, `UnreadCounts.batch` | `UnreadCounts`, `UnreadCountsBatch` |

### Moderation and configuration

| Legacy | Operation |
|---|---|
| `Flag.create` | `FlagMessage` or `FlagUser`, by entity type |
| `Flag.delete` | `UnflagMessage` or `UnflagUser` |
| `Flag.queryMessages` | `QueryMessageFlags` |
| `Flag.queryFlagReports` | `QueryFlagReports` |
| `Flag.reviewFlagReport` | `ReviewFlagReport` |
| `Blocklist.create`, `get`, `update`, `delete`, `list` | the `Blocklist` operations |
| `ChannelType.*`, `Command.*`, `Permission.*`, `Role.*` | the matching operations, same verbs |
| `Device.create`, `Device.delete`, `Device.list` | `AddDevice`, `DeleteDevice`, `GetDevices` |
| `Import.getImport`, `Import.listImports` | `GetImport`, `ListImports` |
| `Campaign.create`, `get`, `update`, `delete`, `query` | the matching `Campaign` operations |
| `Campaign.start`, `Campaign.stop` | `StartCampaign`, `StopCampaign` |
| `Draft.getDraft`, `Draft.deleteDraft` | `GetDraft`, `DeleteDraft` |
| `Reminder.createReminder`, `updateReminder`, `deleteReminder`, `queryReminders` | the matching `Reminder` operations |
| `ScheduledMessage.update`, `delete`, `query` | the matching `ScheduledMessage` operations |
| `ScheduledMessage.sendNow` | `SendScheduledMessageNow` |

Polls have no legacy row in `operations.md` because the legacy Go SDK has none, but the legacy Java SDK does. They map name for name onto the generated poll operations, with two that change shape:

| Legacy | Generated |
|---|---|
| `Poll.create`, `get`, `update`, `delete`, `query` | `CreatePoll`, `GetPoll`, `UpdatePoll`, `DeletePoll`, `QueryPolls` |
| `Poll.updatePartial` | `UpdatePollPartial` |
| `Poll.createOption`, `getOption`, `updateOption`, `deleteOption` | `CreatePollOption`, `GetPollOption`, `UpdatePollOption`, `DeletePollOption` |
| `Poll.castVote`, `deleteVote`, `queryVotes` | `CastPollVote`, `DeletePollVote`, `QueryPollVotes` |

### The legacy Moderation class is already v2

The legacy `Moderation` class already targets the second-generation moderation API, so none of its methods is a v1 to v2 migration. Most move to `client.moderation()` under the same name: `check`, `customCheck`, `flag`, `ban`, `unban`, `mute`, `unmute`, `submitAction`, `appeal`, `getAppeal`, `queryAppeals`, `upsertConfig`, `getConfig`, `deleteConfig`, `getReviewQueueItem`, `queryReviewQueue`, `queryModerationFlags`, `queryModerationLogs`, `queryModerationRules`, `getModerationRule`, `upsertModerationRule`, `deleteModerationRule` and `bulkImageModeration`.

Four are renamed:

| Legacy | Generated |
|---|---|
| `queryConfigs` | `queryModerationConfigs` |
| `queryFeedModerationTemplates` | `v2QueryTemplates` |
| `upsertTemplate` | `v2UpsertTemplate` |
| `deleteModerationTemplate` | `v2DeleteTemplate` |

**Seven have no generated equivalent at all:** `block`, `bulkSubmitAction`, `exportModerationLogs`, `getModeratorStats`, `getQueueStats`, `getUserReport` and `queryUsageStats`. Their endpoints (`moderation/block`, `moderation/bulk_submit_action`, `moderation/logs/export`, `moderation/moderator_stats`, `moderation/queue_stats`, `moderation/user_report`, `moderation/usage_stats`) are absent from the generated surface. Keep each through the raw request, per `migrate.md` M3. Do not substitute a near neighbour, because `countReviewQueue` and `queryModerationLogs` answer different questions from `getQueueStats` and `exportModerationLogs`.

This makes Java the one language where a customer may already be on the v2 store. **Check before applying the flag behavior change**: if they flag through `Flag.create` but review through `Moderation.getReviewQueueItem`, their read path is v2 and migrating the flag path fixes a split rather than creating one.

**Two legacy methods have no row above:** `Message.deleteForMe` and `Message.unblock`. Confirm what each calls before migrating it, and report it rather than guessing.

## Verify

```bash
./gradlew compileJava        # or: mvn -q compile
./gradlew spotlessCheck      # if the project uses spotless
```

Pin the dependency to a version that exists on Maven Central. The repository's own `gradle.properties` carries the next unreleased version, so copying it gives `Could not find io.getstream:stream-sdk-java:<version>` and sends you looking for a repository problem. Check `maven-metadata.xml` for the published list.

A clean compile is real evidence in Java: wrong types, wrong builder fields and wrong arity all fail here. Two things it does not catch, both silent:

- A call that never reaches `execute()` on the client or a group. Grep for it, allowing for the channel object, which correctly has none: `grep -rn 'client\.' --include='*.java' . | grep -v 'execute()'`
- A call that took the no-request overload and dropped its options. The behavior diff in `migrate.md` M6 catches it; the compiler does not.

Then run the customer's tests, and say in the report that the compile passed and what it does not prove.
