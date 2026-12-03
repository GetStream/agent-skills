# Operation reference

Every operation the legacy server-side SDKs expose, and what it becomes in the generated SDK. This table is language-independent: the same endpoint backs every language, so the mapping is the same everywhere and only the spelling changes.

## How to read it

Operations are written in `PascalCase`. Apply your language's convention:

| Language | Convention | Example |
|---|---|---|
| Go, .NET | `PascalCase`, unchanged | `UpdateUsers` |
| Java, PHP | `camelCase` | `updateUsers` |
| Python, Ruby | `snake_case` | `update_users` |

Then read the language file for client construction, request shape, response access, and the places that language deviates. **Confirm the symbol against the SDK source before you use it.** This table is derived from the API surface, which makes it reliable about *which* operation you want and not a substitute for checking what the method signature actually is.

The **Notes** column marks the rows that need more than a rename. Anything marked **Behavior** compiles clean and changes how the application runs at runtime. Anything marked **Decision** depends on intent your code does not state.

## Client, app and authentication

| Legacy | Generated | Notes |
|---|---|---|
| `NewClient` / constructor | same | |
| `NewClientFromEnvVars` | same | **Behavior:** different environment variable names |
| `CreateToken` | `CreateToken` | **Decision:** absolute expiry timestamp becomes a duration |
| `GetAppSettings` | `GetApp` | |
| `UpdateAppSettings` | `UpdateApp` | |
| `RevokeTokens` | `UpdateApp` | Application-wide revoke is an app setting |
| `GetRateLimits` | `GetRateLimits` | |
| `QueryTeamUsageStats` | `QueryTeamUsageStats` | |

## Users

| Legacy | Generated | Notes |
|---|---|---|
| `UpsertUser` | `UpdateUsers` | Single becomes a batch keyed by user id |
| `UpsertUsers` | `UpdateUsers` | |
| `PartialUpdateUser` | `UpdateUsersPartial` | Always a batch |
| `PartialUpdateUsers` | `UpdateUsersPartial` | |
| `QueryUsers` | `QueryUsers` | Filter moves under the payload |
| `DeleteUser` | `DeleteUsers` | **Behavior:** batch and asynchronous, returns a task id |
| `DeleteUsers` | `DeleteUsers` | **Behavior:** asynchronous, returns a task id |
| `DeactivateUser` | `DeactivateUser` | |
| `DeactivateUsers` | `DeactivateUsers` | |
| `ReactivateUser` | `ReactivateUser` | |
| `ReactivateUsers` | `ReactivateUsers` | |
| `RestoreUsers` | `RestoreUsers` | |
| `ExportUser` | `ExportUser` | |
| `ExportUsers` | `ExportUsers` | |
| `CreateGuestUser` | `CreateGuest` | |
| `RevokeUserToken` | `UpdateUsersPartial` | Set the revoke timestamp on the user |
| `RevokeUsersTokens` | `UpdateUsersPartial` | |
| `SendUserCustomEvent` | `SendUserCustomEvent` | |
| `GetUserActiveLocations` | `GetUserLiveLocations` | |
| `UpdateUserActiveLocation` | `UpdateLiveLocation` | |

## User blocking

| Legacy | Generated | Notes |
|---|---|---|
| `BlockUser` | `BlockUsers` | Plural name |
| `UnblockUser` | `UnblockUsers` | Not the video call method of a similar name |
| `GetBlockedUser` | `GetBlockedUsers` | |

## Channels

| Legacy | Generated | Notes |
|---|---|---|
| `CreateChannel` | `GetOrCreateChannel` | Creator moves onto the request |
| `CreateChannelWithMembers` | `GetOrCreateChannel` | Members become objects, not ids |
| `Channel.Query` | `GetOrCreateChannel` | **Behavior:** does not update a local channel object; use the response |
| `QueryChannels` | `QueryChannels` | Filter moves under the payload |
| `Channel.Update` | `UpdateChannel` | Custom data moves under its own field |
| `Channel.PartialUpdate` | `UpdateChannelPartial` | |
| `Channel.Delete` | `DeleteChannel` | Hard delete is a request field |
| `DeleteChannels` | `DeleteChannels` | **Behavior:** asynchronous, returns a task id |
| `UpdateChannelsBatch` | `ChannelBatchUpdate` | |
| `Channel.Truncate` | `TruncateChannel` | |
| `Channel.Hide` | `HideChannel` | |
| `Channel.HideWithHistoryClear` | `HideChannel` | Clearing history is a request field |
| `Channel.Show` | `ShowChannel` | |
| `Channel.SendEvent` | `SendEvent` | |

### Members, moderators and invites

Ten legacy methods collapse into one call. Each sets a different field on the same channel update, so a migration that misses one of them silently stops doing that thing.

| Legacy | Generated | Notes |
|---|---|---|
| `Channel.AddMembers` | `UpdateChannel` | Members become objects |
| `Channel.AddChannelMembers` | `UpdateChannel` | |
| `Channel.RemoveMembers` | `UpdateChannel` | Removal still takes plain ids |
| `Channel.AddModerators` | `UpdateChannel` | |
| `Channel.AddModeratorsWithMessage` | `UpdateChannel` | The system message is a request field |
| `Channel.DemoteModerators` | `UpdateChannel` | |
| `Channel.DemoteModeratorsWithMessage` | `UpdateChannel` | |
| `Channel.InviteMembers` | `UpdateChannel` | |
| `Channel.InviteMembersWithMessage` | `UpdateChannel` | |
| `Channel.AcceptInvite` | `UpdateChannel` | |
| `Channel.RejectInvite` | `UpdateChannel` | |
| `Channel.AssignRole` | `UpdateChannel` | |
| `Channel.AddFilterTags` | `UpdateChannel` | |
| `Channel.RemoveFilterTags` | `UpdateChannel` | |
| `QueryMembers` | `QueryMembers` | **Decision:** channel type and id move onto the payload |

Five more collapse into a single per-member patch:

| Legacy | Generated | Notes |
|---|---|---|
| `Channel.PartialUpdateMember` | `UpdateMemberPartial` | |
| `Channel.Pin` | `UpdateMemberPartial` | Pinning a channel for a member |
| `Channel.Unpin` | `UpdateMemberPartial` | |
| `Channel.Archive` | `UpdateMemberPartial` | |
| `Channel.Unarchive` | `UpdateMemberPartial` | |

## Messages

| Legacy | Generated | Notes |
|---|---|---|
| `Channel.SendMessage` | `SendMessage` | User id moves inside the message |
| `GetMessage` | `GetMessage` | |
| `GetMessages` | `GetManyMessages` | |
| `UpdateMessage` | `UpdateMessage` | Id is positional, not a message field |
| `PartialUpdateMessage` | `UpdateMessagePartial` | Set and unset sit on the request |
| `DeleteMessage` | `DeleteMessage` | |
| `DeleteMessageWithOptions` | `DeleteMessage` | Options become request fields |
| `HardDeleteMessage` | `DeleteMessage` | Hard delete is a request field |
| `UndeleteMessage` | `UndeleteMessage` | |
| `CommitMessage` | `CommitMessage` | |
| `PinMessage` | `UpdateMessagePartial` | Pinning is a message field |
| `UnPinMessage` | `UpdateMessagePartial` | |
| `GetPinnedMessages` | `GetPinnedMessages` | |
| `TranslateMessage` | `TranslateMessage` | |
| `SendAction` | `RunMessageAction` | |
| `QueryMessageHistory` | `QueryMessageHistory` | |
| `Channel.GetReplies` | `GetReplies` | Thread replies |

## Reactions

| Legacy | Generated | Notes |
|---|---|---|
| `SendReaction` | `SendReaction` | User id moves inside the reaction |
| `DeleteReaction` | `DeleteReaction` | User id moves into the request |
| `GetReactions` | `GetReactions` | Query params become typed fields |
| | `QueryReactions` | New: a filtered query, no legacy equivalent |

## Threads, drafts, reminders and scheduled messages

| Legacy | Generated | Notes |
|---|---|---|
| `QueryThreads` | `QueryThreads` | |
| | `GetThread` | New |
| | `UpdateThreadPartial` | New |
| `CreateDraft` | `CreateDraft` | |
| `GetDraft` | `GetDraft` | |
| `DeleteDraft` | `DeleteDraft` | |
| `QueryDrafts` | `QueryDrafts` | |
| `CreateReminder` | `CreateReminder` | |
| `UpdateReminder` | `UpdateReminder` | |
| `DeleteReminder` | `DeleteReminder` | |
| `QueryReminders` | `QueryReminders` | |
| `QueryScheduledMessages` | `QueryScheduledMessages` | |
| `UpdateScheduledMessage` | `UpdateScheduledMessage` | |
| `DeleteScheduledMessage` | `DeleteScheduledMessage` | |
| `SendScheduledMessageNow` | `SendScheduledMessageNow` | |

## Read state and unread counts

| Legacy | Generated | Notes |
|---|---|---|
| `Channel.MarkRead` | `MarkRead` | |
| `Channel.MarkUnread` | `MarkUnread` | |
| `MarkAllRead` | `MarkChannelsRead` | |
| `MarkDelivered` | `MarkDelivered` | |
| `MarkDeliveredSimple` | `MarkDelivered` | |
| `UnreadCounts` | `UnreadCounts` | |
| `UnreadCountsBatch` | `UnreadCountsBatch` | |

## Search

| Legacy | Generated | Notes |
|---|---|---|
| `Search` | `Search` | |
| `SearchWithFullResponse` | `Search` | One method now; the full response is the only shape |
| | `SearchAll` | New |

## Moderation

Flagging moved to a second-generation moderation store. That is the change most likely to pass review and then surprise someone in production, so read the behavior section below before migrating any of these.

| Legacy | Generated | Notes |
|---|---|---|
| `BanUser` | `Ban` | Options become fields; expiration becomes a timeout |
| `Channel.BanUser` | `Ban` | Channel scope is a field, formatted `type:id` |
| `ShadowBan` | `Ban` | Not a separate method; a shadow flag on the request |
| `UnBanUser` | `Unban` | **Behavior:** a different endpoint, not the inverse verb of ban |
| `Channel.UnBanUser` | `Unban` | Channel scope is a field |
| `QueryBannedUsers` | `QueryBannedUsers` | **Decision:** filter moves under the payload |
| `QueryFutureChannelBans` | `QueryFutureChannelBans` | |
| `MuteUser` | `Mute` | Targets are a collection |
| `MuteUsers` | `Mute` | |
| `UnmuteUser` | `Unmute` | |
| `UnmuteUsers` | `Unmute` | |
| `Channel.Mute` | `MuteChannel` | |
| `Channel.Unmute` | `UnmuteChannel` | |
| `FlagMessage` | `Flag` | **Behavior:** writes to the v2 store, see below |
| `FlagUser` | `Flag` | **Behavior:** same; the entity type distinguishes them |
| `UnflagMessage` | `SubmitAction` | **Decision:** unflagging is an action on a queue item |
| `UnflagUser` | `SubmitAction` | **Decision:** same |
| `QueryMessageFlags` | `QueryMessageFlags` | **Behavior:** reads the v1 store, see below |
| `QueryFlagReports` | `QueryReviewQueue` | **Decision:** a different model, not a renamed query |
| `ReviewFlagReport` | `SubmitAction` | **Decision:** an action against a queue item |

The generated SDK also exposes moderation operations the legacy SDKs never had: action configuration, action logs, appeals, flag counts, moderation feedback and bulk image moderation. None of them are a migration target, but they are often what a customer wants once they see the review queue.

## Blocklists

Note the spelling. `Blocklist` becomes `BlockList`, with a capital L. A search for the old spelling finds nothing and reads as a missing feature.

| Legacy | Generated |
|---|---|
| `CreateBlocklist` | `CreateBlockList` |
| `GetBlocklist` | `GetBlockList` |
| `UpdateBlocklist` | `UpdateBlockList` |
| `ListBlocklists` | `ListBlockLists` |
| `DeleteBlocklist` | `DeleteBlockList` |
| | `ImportBlockList` (new) |

The generated request also exposes matching options the legacy SDKs did not: list type, substring matching, leet and plural checks.

## Devices and push

| Legacy | Generated | Notes |
|---|---|---|
| `AddDevice` | `CreateDevice` | Push provider becomes a plain string |
| `GetDevices` | `ListDevices` | User id moves into the request |
| `DeleteDevice` | `DeleteDevice` | Both ids become request fields |
| `UpsertPushProvider` | `UpsertPushProvider` | |
| `ListPushProviders` | `ListPushProviders` | |
| `DeletePushProvider` | `DeletePushProvider` | |
| `CheckPush` | `CheckPush` | |
| `CheckSqs` | `CheckSQS` | Note the capitalization |
| `CheckSns` | `CheckSNS` | Note the capitalization |

## Files and images

| Legacy | Generated | Notes |
|---|---|---|
| `Channel.SendFile` | `UploadChannelFile` | |
| `Channel.SendImage` | `UploadChannelImage` | |
| `Channel.DeleteFile` | `DeleteChannelFile` | |
| `Channel.DeleteImage` | `DeleteChannelImage` | |
| | `UploadFile` / `UploadImage` | New: not channel-scoped |

## Channel types, commands, permissions and roles

| Legacy | Generated | Notes |
|---|---|---|
| `CreateChannelType` | `CreateChannelType` | |
| `GetChannelType` | `GetChannelType` | |
| `ListChannelTypes` | `ListChannelTypes` | |
| `UpdateChannelType` | `UpdateChannelType` | |
| `DeleteChannelType` | `DeleteChannelType` | |
| `CreateCommand` | `CreateCommand` | |
| `GetCommand` | `GetCommand` | |
| `ListCommands` | `ListCommands` | |
| `UpdateCommand` | `UpdateCommand` | |
| `DeleteCommand` | `DeleteCommand` | |
| `CreatePermission` | `CreatePermission` | |
| `GetPermission` | `GetPermission` | |
| `ListPermissions` | `ListPermissions` | |
| `UpdatePermission` | `UpdatePermission` | |
| `DeletePermission` | `DeletePermission` | |
| `CreateRole` | `CreateRole` | |
| `ListRoles` | `ListRoles` | |
| `DeleteRole` | `DeleteRole` | |
| | `SearchRoles` (new) | |

Legacy SDKs that group these under a sub-client (a `Permissions` accessor, for example) lose that grouping; the operations sit on the client.

## Imports, exports and tasks

| Legacy | Generated | Notes |
|---|---|---|
| `CreateImport` | `CreateImport` | |
| `CreateImportURL` | `CreateImportURL` | |
| `GetImport` | `GetImport` | |
| `ListImports` | `ListImports` | |
| `ExportChannels` | `ExportChannels` | |
| `GetExportChannelsTask` | `GetTask` | **Behavior:** one generic task endpoint, not an export-specific one |
| `GetTask` | `GetTask` | |

The generated SDK adds a second-generation import API alongside the first: task creation, cancellation and external storage configuration. Not a migration target.

## Campaigns and segments

Present in some legacy SDKs and not others. Where the legacy SDK has them, the mapping is a straight rename.

| Legacy | Generated |
|---|---|
| `CreateCampaign` | `CreateCampaign` |
| `GetCampaign` | `GetCampaign` |
| `QueryCampaigns` | `QueryCampaigns` |
| `UpdateCampaign` | `UpdateCampaign` |
| `DeleteCampaign` | `DeleteCampaign` |
| `StartCampaign` | `StartCampaign` |
| `StopCampaign` | `StopCampaign` |
| `CreateSegment` | `CreateSegment` |
| `GetSegment` | `GetSegment` |
| `QuerySegments` | `QuerySegments` |
| `UpdateSegment` | `UpdateSegment` |
| `DeleteSegment` | `DeleteSegment` |
| `AddSegmentTargets` | `AddSegmentTargets` |
| `RemoveSegmentTargets` | `DeleteSegmentTargets` |
| `QuerySegmentTargets` | `QuerySegmentTargets` |
| `SegmentTargetExists` | `SegmentTargetExists` |

## Not an API call

These never left the process, so they do not appear in the table above and do not migrate like the rest. Check whether the generated SDK offers an equivalent before writing one by hand.

| Legacy | What it is |
|---|---|
| `VerifyWebhook`, `VerifyAndParseWebhook` | Signature verification over a request body |
| `ParseSqs`, `ParseSns` | Queue payload parsing |
| `CreateToken` | Local JWT signing. Present on both sides, with a changed expiry argument |
| Channel object constructors and state refreshers | The generated SDK's channel object holds no cached state |

---

# Behavior changes

Each of these compiles clean and changes what the application does. They are the part of a migration report that matters.

**Environment variable names.** The generated SDK reads different names than the legacy one. An integration built from environment variables starts up unconfigured and fails at the first call, not at construction.

**Deletes became asynchronous.** `DeleteUsers` and `DeleteChannels` return a task id instead of a completed result. Code that deleted something and immediately read it back now races. Follow the task to completion where the old code depended on the delete having finished.

**Single-target operations became batches.** Upserting a user, deleting a user, muting a user: all take collections. The response shape changes with them, usually to a map keyed by id rather than a single object.

**Flagging moved to the v2 moderation store.** `Flag` writes to the review queue. `QueryMessageFlags` still reads the v1 store, so a migrated flag path and an unmigrated read path stop seeing each other. If a customer flags content and reviews it through their own dashboard, migrating one side without the other breaks their moderation workflow while every test still passes. Migrate the review path with the flagging path, or leave both alone.

**Unban is its own endpoint.** It is not the delete verb on the ban endpoint, and the request is shaped differently.

**Channel query does not update a local object.** The legacy channel object cached state from a query. The generated one does not: read the response.

**Typed constants became strings.** Push provider types and similar enumerations are plain strings. A typo that the compiler used to catch is now a runtime error from the API.

---

# Transformation patterns

What changes structurally, beyond the names.

| | Legacy | Generated |
|---|---|---|
| Grouping | Everything on one client | Operations grouped by product, and the channel object |
| Requests | Positional arguments and option functions | Structured: a typed request object in some languages, keyword arguments with typed models for nested payloads in others |
| Responses | The payload directly | Wrapped: the payload sits one level down, alongside rate limit information |
| Custom data | Mixed into the object | Its own field |
| Errors | Varies by SDK | A consistent error type carrying the API response |

## Types that split

The legacy SDKs used one type for sending and receiving. The generated SDKs split most of them into a request variant and a response variant.

Decide per use, not per type:

- A value the code **builds and sends** is a request type.
- A value the code **reads off a response** is a response type.
- A value read from one response and sent in another needs conversion, which is the case worth flagging to the customer, because it is where fields quietly go missing.

---

# Beyond this table

This table covers what the legacy SDKs expose. The generated SDKs do more: polls, user groups, external storage, moderation configuration, second-generation imports, and the Video and Feeds products. None of that is a migration target, and all of it is worth mentioning once the migration is done.

If you meet a legacy call that is not listed here, that means it is **unverified, not missing**. Confirm it against the SDK source and report what you find rather than assuming it has no equivalent.
