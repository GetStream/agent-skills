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

The **Notes** column marks the rows that need more than a rename. Anything marked **Behavior** compiles clean and changes how the application runs at runtime. A row never settles a bucket by itself: `migrate.md` M3 does that, from whether a layer reproduces the legacy behavior at the call site in front of you.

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
| `NewClientFromEnvVars` | same | **Behavior:** different environment variable names; see Client configuration |
| `CreateToken` | `CreateToken` | **Behavior:** absolute expiry becomes a duration, and the helper sets its own claims. Compare the claims with the legacy token; where they differ, sign locally (Keeping legacy behavior). Local JWT signing, not an API call |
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
| `DeleteUser` | `DeleteUsers` | **Behavior:** see below |
| `DeleteUsers` | `DeleteUsers` | **Behavior:** see below |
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
| `QueryMembers` | `QueryMembers` | Channel type and id move onto the payload |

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
| `Channel.GetReplies` | `GetReplies` | Thread replies. Pages by message id (`id_lt`, `id_gt`, `id_around`) and `limit`; there is no `offset` |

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
| `QueryBannedUsers` | `QueryBannedUsers` | Filter moves under the payload |
| `QueryFutureChannelBans` | `QueryFutureChannelBans` | |
| `MuteUser` | `Mute` | Targets are a collection |
| `MuteUsers` | `Mute` | |
| `UnmuteUser` | `Unmute` | |
| `UnmuteUsers` | `Unmute` | |
| `Channel.Mute` | `MuteChannel` | |
| `Channel.Unmute` | `UnmuteChannel` | |
| `FlagMessage` | `Flag` | **Behavior:** writes to the v2 store, see below |
| `FlagUser` | `Flag` | **Behavior:** same; the entity type distinguishes them |
| `UnflagMessage` | `SubmitAction` | **Behavior:** unflagging becomes an action on a queue item in the v2 store, see below |
| `UnflagUser` | `SubmitAction` | **Behavior:** same |
| `QueryMessageFlags` | `QueryMessageFlags` | **Behavior:** reads the v1 store, see below |
| `QueryFlagReports` | `QueryReviewQueue` | **Behavior:** a different model in the v2 store, not a renamed query, see below |
| `ReviewFlagReport` | `SubmitAction` | **Behavior:** an action against a queue item, see below |

The generated SDK also exposes moderation operations the legacy SDKs never had: action configuration, action logs, appeals, flag counts, moderation feedback and bulk image moderation. None of them are a migration target, but they are often what a customer wants once they see the review queue.
---

## Reference Modules (Load Only What You Need)

| Module | Covers | Size |
|---|---|---:|
| [`operations-blocklists.md`](operations-blocklists.md) | Blocklists; Devices and push; Files and images | 14.9 KB |
