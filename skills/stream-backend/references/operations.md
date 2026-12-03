# Operation reference

Every operation the legacy server-side SDKs expose, and what it becomes in the generated SDK. This table is language-independent: the same endpoint backs every language, so the mapping is the same everywhere and only the spelling changes.

## How to read it

Operations are written in `PascalCase`. Apply your language's convention:

| Language | Convention | Example |
|---|---|---|
| Go | `PascalCase`, unchanged | `UpdateUsers` |
| .NET | `PascalCase` plus an `Async` suffix | `UpdateUsersAsync` |
| Java, PHP | `camelCase` | `updateUsers` |
| Python, Ruby | `snake_case` | `update_users` |

Then read the language file for client construction, request shape, response access, and the places that language deviates. **Confirm the symbol against the SDK source before you use it.** This table is derived from the API surface, which makes it reliable about *which* operation you want and not a substitute for checking what the method signature actually is.

The **Notes** column marks the rows that need more than a rename. Anything marked **Behavior** compiles clean and changes how the application runs at runtime. Anything marked **Decision** depends on intent your code does not state.

## Where each operation lives

The legacy SDKs put almost everything on one client. The generated SDKs split operations into three groups, and the split is the same in every language because it comes from the API's own product tags. Each table below says which group it belongs to.

| Group | Holds |
|---|---|
| **Root** | Users, blocking, blocklists, devices, push, app settings, permissions and roles, uploads, imports, tasks |
| **Chat** | Channels, members, messages, reactions, threads, drafts, reminders, search, read state, channel types, commands |
| **Moderation** | Ban, unban, mute and unmute of *users*, flag, review queue |

Two placements are worth knowing because they are not where you would guess:

- `QueryBannedUsers` and `QueryMessageFlags` are on **Chat**, not Moderation, even though they read moderation data.
- `MuteChannel` and `UnmuteChannel` are on **Chat**, while `Mute` and `Unmute` for users are on **Moderation**.

The language file gives the spelling for each group. **Grep the SDK for the symbol rather than assuming the group**, because a missing method and a method on another group look identical from the call site.

## Channel operations

Rows below written as `Channel.Something` are on the channel object, which you get from the Chat group. **The object's methods drop the noun**: the table's `TruncateChannel` is `Truncate` on the object, `DeleteChannel` is `Delete`, `UpdateChannel` is `Update`, `GetOrCreateChannel` is `GetOrCreate`.

**Searching this file, keep that prefix in mind.** A legacy channel operation is listed as `Channel.AddMembers`, not `AddMembers`, so a search for the bare name finds nothing and reads as a gap in the table. Search for the bare name without word boundaries, or search the left column for the noun.

The rule is not uniform. `UpdateChannelPartial`, `UpdateMemberPartial`, and the channel file and image operations keep their full name on the object. The same operation also exists on the Chat group itself with the full name and an extra channel type and id argument, so both spellings resolve and only one takes the arity you expect.

**Not every language has a channel object.** Where it does not, the full name on the Chat group is the only spelling and the channel type and id are leading arguments. The language file says which, so check it before reaching for a method that does not exist.

## Client, app and authentication

| Legacy | Generated | Notes |
|---|---|---|
| `NewClient` / constructor | same | |
| `NewClientFromEnvVars` | same | **Behavior:** different environment variable names |
| `CreateToken` | `CreateToken` | **Decision:** absolute expiry timestamp becomes a duration. Local JWT signing, not an API call |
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
| `QueryUsers` | `QueryUsers` | Filter moves under a payload. Only a handful of queries do this; see below |
| `DeleteUser` | `DeleteUsers` | **Behavior** and **Decision:** see below |
| `DeleteUsers` | `DeleteUsers` | **Behavior** and **Decision:** see below |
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
| `GetBlockedUser` | `GetBlockedUsers` | The response collection is named `Blocks`, not `BlockedUsers`, and its element type changed |

## Channels

| Legacy | Generated | Notes |
|---|---|---|
| `CreateChannel` | `GetOrCreateChannel` | Creator moves onto the request |
| `CreateChannelWithMembers` | `GetOrCreateChannel` | Members become objects, not ids |
| `Channel.Query` | `GetOrCreateChannel` | **Behavior:** does not update a local channel object; use the response |
| `QueryChannels` | `QueryChannels` | Filter sits directly on the request, **not** under a payload |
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
| `BanUser` | `Ban` | Options become fields; expiration becomes a timeout. **The acting user is `BannedByID`, not `UserID`**, which no longer exists on the request |
| `Channel.BanUser` | `Ban` | Channel scope is a field, formatted `type:id` |
| `ShadowBan` | `Ban` | Not a separate method; a shadow flag on the request. Same actor rename |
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

**The rename stops at the method names.** Response fields keep the old spelling, so a `GetBlockList` call returns something still named `blocklist`, and `ListBlockLists` returns `blocklists`. Renaming the field reads to match the methods breaks the code.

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
| `AddDevice` | `CreateDevice` | Push provider is a named type in some languages and a bare string in others; check yours |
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
| `CreateToken` | Local JWT signing. Listed above too, because it is the one local helper that changes shape |
| Channel object constructors and state refreshers | The generated SDK's channel object holds no cached state |

---

# Behavior changes

Each of these compiles clean and changes what the application does. They are the part of a migration report that matters.

**Environment variable names.** The generated SDK reads different names than the legacy one. An integration built from environment variables starts up unconfigured and fails at the first call, not at construction.

**Deletes became asynchronous.** `DeleteUsers` and `DeleteChannels` return a task id instead of a completed result. Code that deleted something and immediately read it back now races. Follow the task to completion where the old code depended on the delete having finished.

**User deletion also changed what it destroys, which makes it a decision as well.** The legacy call took independent booleans: hard delete the user, mark their messages deleted, delete their conversation channels. The generated request replaces them with per-target mode strings (`soft`, `hard`, `pruning`, and `keep` for conversations). They are not independent, and the constraint is enforced rather than defaulted: a `hard` user delete **requires** `hard` for messages and `hard` or `keep` for conversations, and the API rejects any other combination outright. So "hard delete the user, soft delete the messages" has no translation at all, faithful or otherwise. **Do not pick a combination.** Put the choice in front of the customer, because one direction destroys message bodies irreversibly and the other quietly weakens what may be a compliance delete. The field documentation in the SDK states each constraint precisely; read it rather than inferring the defaults.

**Single-target operations became batches.** Upserting a user, deleting a user, muting a user: all take collections. The response shape changes with them, usually to a map keyed by id rather than a single object.

**Flagging moved to the v2 moderation store.** `Flag` writes to the review queue. `QueryMessageFlags` still reads the v1 store, so a migrated flag path and an unmigrated read path stop seeing each other. If a customer flags content and reviews it through their own dashboard, migrating one side without the other breaks their moderation workflow while every test still passes. Migrate the review path with the flagging path, or leave both alone.

**`Flag` needs an entity type, and the SDK will not help you get it right.** The field is a required plain string with no constants and no validation, so every value compiles and a wrong one fails at the API. The values are namespaced:

| Flagging | Entity type |
|---|---|
| A message | `stream:chat:v1:message` |
| A user | `stream:user` |

Do not take these from whichever test you find first. Some SDK tests run against a stubbed transport that never reaches a server, so the short strings they use (`message`, `user`) pass the test and fail in production. **The filename does not tell you which is which**: a file named for integration testing may stub every request in it. Check how the test builds its client. One that constructs a stub or fake transport proves nothing about a value; one that builds a real client against a live app, or is marked to be skipped without credentials, does.

**Unban is its own endpoint.** It is not the delete verb on the ban endpoint, and the request is shaped differently. The target is a **query parameter**, not a body field, so in languages that pass query parameters as separate arguments it sits outside the request object: Ruby's is `unban(unban_request, target_user_id)`, body first. Putting the target in the request alone compiles, runs, and sends the call without it.

**Channel query does not update a local object.** The legacy channel object cached state from a query. The generated one does not: read the response.

**Some enumerations are typed and some are bare strings, and you cannot tell which from the name.** Push provider is a named type with constants in the typed languages. `FlagRequest.EntityType` is a required bare string with no constants anywhere. Check each one against the SDK rather than assuming the generator was consistent, because a bare string moves a typo from compile time to a runtime API error.

---

# Transformation patterns

What changes structurally, beyond the names.

| | Legacy | Generated |
|---|---|---|
| Grouping | Everything on one client | Operations grouped by product, and the channel object |
| Requests | Positional arguments and option functions | Structured: a typed request object in some languages, keyword arguments with typed models for nested payloads in others |
| Query filters | A filter map argument | Usually a field on the request. **Six operations instead wrap it in a `Payload`**: `QueryUsers`, `QueryBannedUsers`, `QueryFutureChannelBans`, `QueryMembers`, `QueryMessageFlags` and `Search`. Everything else, `QueryChannels` and `QueryThreads` included, takes the filter directly |
| Responses | The payload directly | Wrapped: the payload sits one level down, alongside rate limit information |
| Custom data | Mixed into the object | Its own field |
| Errors | Varies by SDK | A consistent error type carrying the API response |

## Types that split

The legacy SDKs used one type for sending and receiving. The generated SDKs split most of them into a request variant and a response variant.

Decide per use, not per type:

- A value the code **builds and sends** is a request type.
- A value the code **reads off a response** is a response type.
- A value read from one response and sent in another needs conversion, which is the case worth flagging to the customer, because it is where fields quietly go missing.

**Two requests for the same concept also exist.** Creating a channel and updating one both take a field called `data`, and the two take different types with different field sets. The members table above says ten legacy methods collapse onto one update, and the create path is not one of them. Check the type on the request you are actually building; sharing a helper across both paths is how a field ends up with nowhere to go.

---

# Beyond this table

This table covers what the legacy SDKs expose. The generated SDKs do more: polls, user groups, external storage, moderation configuration, second-generation imports, and the Video and Feeds products. None of that is a migration target, and all of it is worth mentioning once the migration is done.

If you meet a legacy call that is not listed here, that means it is **unverified, not missing**. Confirm it against the SDK source and report what you find rather than assuming it has no equivalent.
