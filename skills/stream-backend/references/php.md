# PHP

`get-stream/stream-chat` to `getstream/getstream-php`.

**Check the package name on Packagist before writing the manifest.** The vendor prefix moves from `get-stream` to `getstream` and the package keeps a `-php` suffix the other SDKs do not use, so neither name is derivable from the other.

Read with [`operations.md`](operations.md), which holds the operation mapping. This file covers only what is specific to PHP.

## Naming

Take the operation name from `operations.md` and lowercase the first letter. `UpdateUsers` is `updateUsers`, `QueryBannedUsers` is `queryBannedUsers`, `CheckSQS` is `checkSQS`, `CreateImportURL` is `createImportURL`. Acronyms keep their case after the first character.

## Clients

```php
use GetStream\ClientBuilder;

$builder    = (new ClientBuilder())->apiKey($apiKey)->apiSecret($apiSecret);
$client     = $builder->build();                  // Root group
$chat       = $builder->buildChatClient();        // Chat, plus Root by inheritance
$moderation = $builder->buildModerationClient();  // Moderation, plus Root by inheritance
```

| Group | In PHP |
|---|---|
| Root | `$builder->build()` |
| Chat | `$builder->buildChatClient()` |
| Moderation | `$builder->buildModerationClient()` |
| Video, Feeds | `buildVideoClient()`, `buildFeedsClient()`, not migration targets |

**Client settings** are `ClientBuilder` methods: `baseUrl()`, `requestTimeout()`, `connectTimeout()`, `idleTimeout()`, `maxConnsPerHost()`, `httpClient()`, `logger()`. Timeouts are whole seconds. Each `build*()` call creates its own HTTP client and connection pool unless one `httpClient()` is passed to the builder. The legacy client sent `Accept-Encoding: gzip`; the generated one does not unless the HTTP client is configured to. The builder loads a `.env` file from the working directory unless `skipEnvLoad()` is called.

`ChatClient` and `ModerationClient` both **extend** the root `Client`, so each one also carries every Root operation. A migration can hold a single `ChatClient` and reach `updateUsers` on it. That works, and it means a method resolving on your client is not evidence it belongs to that group; `operations.md` is.

## There is no channel object

The legacy SDK had `Channel`, built by `$client->Channel($type, $id)`, with 46 methods on it. The generated SDK has no equivalent: every channel operation is a method on `ChatClient` taking the type and id as leading arguments, and it **keeps the noun** that `operations.md` says the channel object drops.

```php
$chat->truncateChannel('messaging', 'general');
$chat->uploadChannelFile($type, $id, $request);
```

So the table's `Channel.Truncate` is `truncateChannel($type, $id, ...)` and `Channel.SendFile` is `uploadChannelFile($type, $id, ...)`.

**Check what the installed `uploadChannelFile` and `uploadChannelImage` send.** `makeRequest` sends multipart only for a `FileUploadRequest` or `ImageUploadRequest` body, and these two methods pass their own request types, which go out as JSON. Where that is the case, send the upload through `makeRequest` to the same path with one of those two types.

The legacy object also **accumulated state**. `$channel->customData` was filled by the constructor and by earlier calls, and `query()` sent it as `data` on every request without the caller naming it. Nothing holds that state now, so each migrated call has to pass the data explicitly. Read the whole lifetime of a `Channel` variable before migrating any single call on it.

## `getChannel` means two different things

This is the one rename that fails silently.

| | Call | What it does |
|---|---|---|
| Legacy | `$client->getChannel($type, $id)` | Constructs a local `Channel` object. No HTTP request |
| Generated | `$chat->getChannel($type, $id)` | `GET` the channel. A network round-trip |

The names match, the first two arguments match, and the call compiles either way. A `getChannel` left untouched inside a loop turns free local construction into one request per iteration. Treat every legacy `getChannel` and `Channel()` call as a construction to delete, not a call to migrate; the operation that follows it is the one that becomes a request.

## Requests and responses

Write operations take a request object; read operations take flat named arguments:

```php
$chat->createCampaign(new GeneratedModels\CreateCampaignRequest(...));
$chat->getCampaign($id, limit: 10);
```

**The request models take promoted constructor arguments, not an associative array.** `new UserRequest(['id' => 'alice'])` binds the whole array to the first parameter, `$id`, and fails; the form that works is `new UserRequest(id: 'alice', name: 'Alice')`. Every legacy call passed arrays, so this is the single most repeated edit in a PHP migration. PHPStan reports it as `argument.type` on the constructor, which is what makes PHP verifiable where Ruby is not.

**An `_id` field becomes `ID`, not `Id`.** `user_id` is `$userID`, `parent_id` is `$parentID`, `created_by_id` is `$createdByID`. This one segment breaks the otherwise plain camelCase rule, and it appears in nearly every request, so expect it everywhere rather than at a handful of call sites.

It is not quite universal, which is the part that costs time. `MuteRequest` and `UnmuteRequest` take `$targetIds`, not `$targetIDs`, while `BanRequest` beside them takes `$targetUserID`. Read the model's constructor rather than applying the rule from memory; the file is a few lines of promoted properties and settles it immediately.

Watch the field types while rewriting. Several fields that took an array in the legacy SDK are declared `?object` here, including `custom` on `UserRequest`, `filterConditions` on the query payloads, and `set` on `UpdateUserPartialRequest`. A PHP associative array does not satisfy `?object`; cast it with `(object)`. PHPStan reports each as `argument.type`.

Both return `StreamResponse`, and the payload is behind `getData()`:

```php
$response = $client->queryUsers($request);
$users = $response->getData()->users;
```

Two things change at every call site:

- The legacy `StreamResponse` extended `\ArrayObject`, so code read `$response['users']`. The generated one is a plain class with **no array access**, so `$response['users']` raises at runtime. Whether anything catches it first depends entirely on the PHPStan level: at level 6 and below a leftover bracket read passes clean, and from **level 7** it is reported as `offsetAccess.nonOffsetAccessible`, naming the line. Run level 7 for the migration even when the project is configured lower, and grep for `$response[` as well if the project will not raise its level.
- `getData()` is declared `mixed`. The real type lives only in a `@return StreamResponse<T>` docblock, so the property you read is checked by PHPStan and by nothing else.

`getRateLimits()` is gone from the response. The headers are still reachable through `getHeader()`, but the parsed `StreamRateLimit` object has no counterpart; report that rather than inventing one.

## Operation map

Legacy method to the operation name in [`operations.md`](operations.md). Confirm each against the SDK source before using it.

### Client, users and app

| Legacy | Operation | Group |
|---|---|---|
| `getAppSettings`, `updateAppSettings` | `GetApp`, `UpdateApp` | Root |
| `revokeTokens` | `UpdateApp` | Root |
| `getRateLimits` | `GetRateLimits` | Root |
| `checkPush`, `checkSqs`, `checkSns` | `CheckPush`, `CheckSQS`, `CheckSNS` | Root |
| `upsertPushProvider`, `listPushProviders`, `deletePushProvider` | the matching push provider operations | Root |
| `getTask` | `GetTask` | Root |
| `upsertUser`, `upsertUsers`, `updateUser`, `updateUsers` | `UpdateUsers` | Root |
| `queryUsers` | `QueryUsers` | Root |
| `partialUpdateUser`, `partialUpdateUsers` | `UpdateUsersPartial` | Root |
| `deleteUser`, `deleteUsers` | `DeleteUsers` | Root |
| `restoreUsers` | `RestoreUsers` | Root |
| `deactivateUser`, `deactivateUsers`, `reactivateUser`, `reactivateUsers` | the matching operations | Root |
| `exportUser`, `exportUsers` | `ExportUser`, `ExportUsers` | Root |
| `setGuestUser` | `CreateGuest` | Root |
| `revokeUserToken`, `revokeUsersToken` | `UpdateUsersPartial` | Root |
| `getUserActiveLiveLocations`, `updateUserActiveLiveLocation` | `GetUserLiveLocations`, `UpdateLiveLocation` | Root |
| `addDevice`, `getDevices`, `deleteDevice` | `CreateDevice`, `ListDevices`, `DeleteDevice` | Root |
| `createBlocklist`, `getBlocklist`, `updateBlocklist`, `deleteBlocklist`, `listBlocklists` | the matching `BlockList` operations | Root |
| `createRole`, `deleteRole`, `listRoles` | `CreateRole`, `DeleteRole`, `ListRoles` | Root |
| `getPermission`, `listPermissions` | `GetPermission`, `ListPermissions` | Root |
| `createImport`, `createImportUrl`, `getImport`, `listImports` | `CreateImport`, `CreateImportURL`, `GetImport`, `ListImports` | Root |

### Channels

All on Chat.

| Legacy | Operation |
|---|---|
| `Channel::query` | `GetOrCreateChannel` |
| `Channel::create` | `GetOrCreateChannel`, see below |
| `queryChannels` | `QueryChannels` |
| `Channel::update`, `Channel::updatePartial` | `UpdateChannel`, `UpdateChannelPartial` |
| `Channel::delete`, `deleteChannels`, `Channel::truncate` | `DeleteChannel`, `DeleteChannels`, `TruncateChannel` |
| `Channel::hide`, `Channel::show`, `Channel::mute`, `Channel::unmute` | `HideChannel`, `ShowChannel`, `MuteChannel`, `UnmuteChannel` |
| `Channel::queryMembers` | `QueryMembers` |
| `Channel::addMembers`, `removeMembers`, `addModerators`, `demoteModerators` | `UpdateChannel`, all four as a members payload |
| `Channel::inviteMembers`, `acceptInvite`, `rejectInvite`, `assignRoles` | `UpdateChannel`, same |
| `Channel::addFilterTags`, `removeFilterTags` | `UpdateChannel` |
| `Channel::updateMemberPartial`, `pin`, `unpin`, `archive`, `unarchive` | `UpdateMemberPartial`, all five |
| `updateChannelsBatch`, `channelBatchUpdater` | `ChannelBatchUpdate` |
| `exportChannel`, `exportChannels` | `ExportChannels` |
| `getExportChannelStatus` | `GetTask`, which is on Root |
| `createChannelType`, `getChannelType`, `updateChannelType`, `deleteChannelType`, `listChannelTypes` | the matching channel type operations |
| `createCommand`, `getCommand`, `updateCommand`, `deleteCommand`, `listCommands` | the matching command operations |

`Channel::create($userId, $members)` is two requests: a `query` that creates the channel, then `addMembers`. Keep it as two calls, `getOrCreateChannel` then `updateChannel` with the members to add. Members on a get-or-create request apply only when the channel is created, so a single call stops adding members to a channel that already exists.

### Messages, reactions and events

All on Chat.

| Legacy | Operation |
|---|---|
| `Channel::sendMessage` | `SendMessage` |
| `Channel::scheduleMessage` | `SendMessage` with the scheduled field set |
| `getMessage`, `Channel::getManyMessages`, `Channel::getReplies` | `GetMessage`, `GetManyMessages`, `GetReplies` |
| `updateMessage`, `partialUpdateMessage`, `deleteMessage`, `undeleteMessage` | `UpdateMessage`, `UpdateMessagePartial`, `DeleteMessage`, `UndeleteMessage` |
| `pinMessage`, `unPinMessage` | `UpdateMessagePartial` |
| `search`, `translateMessage`, `commitMessage` | `Search`, `TranslateMessage`, `CommitMessage` |
| `sendMessageAction` | `RunMessageAction` |
| `Channel::markRead`, `markAllRead`, `markDelivered` | `MarkRead`, `MarkChannelsRead`, `MarkDelivered` |
| `unreadCounts`, `unreadCountsBatch` | `UnreadCounts`, `UnreadCountsBatch` |
| `Channel::sendFile`, `Channel::sendImage` | `UploadChannelFile`, `UploadChannelImage` |
| `Channel::deleteFile`, `Channel::deleteImage` | `DeleteChannelFile`, `DeleteChannelImage` |
| `sendFile` on the client | the same upload operations; it was the low-level helper behind `Channel::sendFile` |
| `Channel::sendReaction`, `deleteReaction`, `getReactions` | `SendReaction`, `DeleteReaction`, `GetReactions` |
| `Channel::sendEvent`, `sendUserCustomEvent` | `SendEvent`, `SendUserCustomEvent` |
| `Channel::createDraft`, `getDraft`, `deleteDraft`, `queryDrafts` | the matching draft operations |
| `createReminder`, `updateReminder`, `deleteReminder`, `queryReminders` | the matching reminder operations |
| `updateScheduledMessage`, `deleteScheduledMessage`, `queryScheduledMessages`, `sendScheduledMessageNow` | the matching scheduled message operations |
| `queryThreads`, `queryTeamUsageStats` | `QueryThreads`, `QueryTeamUsageStats` |

### Moderation

| Legacy | Operation | Group |
|---|---|---|
| `banUser`, `unbanUser`, `Channel::banUser`, `Channel::unbanUser` | `Ban`, `Unban` | Moderation |
| `shadowBan`, `removeShadowBan` | `Ban` with the shadow flag, `Unban` | Moderation |
| `muteUser`, `unmuteUser` | `Mute`, `Unmute` | Moderation |
| `flagMessage`, `flagUser` | `Flag`, with the entity type distinguishing them | Moderation |
| `unFlagMessage`, `unFlagUser` | `SubmitAction`, under the flag store rule in `operations.md` | Moderation |
| `queryFlagReports`, `reviewFlagReport` | `QueryReviewQueue`, `SubmitAction`, both under that rule | Moderation |
| `queryMessageFlags` | `QueryMessageFlags` | Chat |
| `queryBannedUsers`, `queryFutureChannelBans` | `QueryBannedUsers`, `QueryFutureChannelBans` | Chat |

### Campaigns and segments

All on Chat.

| Legacy | Operation |
|---|---|
| `createCampaign`, `getCampaign`, `updateCampaign`, `deleteCampaign` | the matching campaign operations |
| `listCampaigns` | `QueryCampaigns`, a `POST` query rather than the legacy `GET` |
| `scheduleCampaign` | `StartCampaign` with `scheduledFor` set |
| `stopCampaign` | `StopCampaign` |
| `resumeCampaign`, `testCampaign` | **No generated equivalent.** Keep through the raw request, per `migrate.md` M3 |
| `createSegment`, `getSegment`, `updateSegment`, `deleteSegment` | the matching segment operations |
| `listSegments` | `QuerySegments`, again a `POST` query |

### Not API calls

`createToken` becomes `$client->createUserToken($userId, $claims, $expiration)`, which stays on the client and delegates to `GetStream\Auth\JWTGenerator::generateUserToken` internally. Use the client method; reach for `JWTGenerator` directly only for a server token. `operations.md` covers the expiry change under `CreateToken`, and note the extra middle argument: claims sit between the user id and the expiry, so a legacy two-argument call moved across positionally puts the expiry in `$claims`. `verifyWebhook`, `verifyAndParseWebhook`, `parseSqs` and `parseSns` have counterparts in `GetStream\Webhook`; confirm the signature rather than assuming it matches.

`Channel()`, `getChannel` and `getCID` build local objects. `get`, `post`, `put`, `patch` and `delete` on the legacy client are raw HTTP helpers, and a project using them is calling endpoints the SDK never named: resolve each by its path against `operations.md`, and do not assume the typed method takes the same shape as the hand-built array. `setLocation`, `setHttpClient`, `setGuzzleDefaultOption`, `getBaseUrl` and `buildRequestUrl` are configuration; the `ClientBuilder` methods above replace them.

## Verify

```bash
composer install
vendor/bin/phpstan analyse --level=7 src
php -l <file>                    # only if PHPStan cannot be installed
```

**How much PHP verifies is a choice, not a property of the language.** Install PHPStan and run it at level 7 even when the project configures a lower level or none, because at that level it reports the four mistakes a PHP migration actually makes, each on the right line:

| Mistake | Reported as |
|---|---|
| A named argument that does not exist on the request model | `Unknown parameter $x in call to ...` |
| A method that moved group or changed name | `method.notFound` |
| A wrong property read off `getData()` | `property.notFound` |
| A leftover `$response['field']` bracket read | `offsetAccess.nonOffsetAccessible` |

That is close to what a compiler gives you, so a clean level 7 run is real evidence and worth saying so in the report. Say which level you ran; below 7 none of the last two are reported and the run proves much less.

One mistake it cannot catch: **a dropped field.** Every request model declares its promoted properties with `= null`, so a call that silently loses the legacy `limit` or `reason` is a valid construction. Check that against the inventory by hand, per the never-drop-a-field rule in the workflow.

Grep separately for a legacy `getChannel` left in place, which now issues a request rather than building an object; that one is valid code and no level reports it.

Then run the project's tests. Without PHPStan and without tests a PHP migration is unverified; say so plainly rather than reporting a clean `php -l` as a pass.
