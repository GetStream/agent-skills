# Ruby

`stream-chat-ruby` to `getstream-ruby`.

Read with [`operations.md`](operations.md), which holds the operation mapping. This file covers only what is specific to Ruby.

Ruby has the weakest verification of the six languages and the two most dangerous silent failures. Read the two warnings below before migrating a single call.

## Naming

Take the operation name from `operations.md` and convert it to `snake_case`. `UpdateUsers` is `update_users`, `QueryBannedUsers` is `query_banned_users`, `CreateImportURL` is `create_import_url`.

## Clients

```ruby
# Gemfile: gem 'getstream-ruby'
require 'getstream_ruby'

client = GetStreamRuby::Client.new(api_key: api_key, api_secret: api_secret)
```

**Four spellings, and they do not agree.** The gem is `getstream-ruby` with a hyphen, the require path is `getstream_ruby` with an underscore, the client is `GetStreamRuby::Client`, and every request model is `GetStream::Generated::Models::SomeRequest` under a different top-level module again. Read the gem name off the published gem rather than deriving it from the require line, and alias the model namespace once at the top of a file instead of repeating it.

| Group | In Ruby |
|---|---|
| Root | `client.common` |
| Chat | `client.chat` |
| Moderation | `client.moderation` |
| Video, Feeds | `client.video`, `client.feeds`, not migration targets |

**Root operations are on `client.common`, not on `client`.** The legacy SDK put everything on `StreamChat::Client`, so almost every migrated call gains a group accessor. There is no channel object; every channel operation is a method on `client.chat` taking the type and id as leading arguments, and it **keeps the noun** that `operations.md` says the channel object drops.

**Client settings** are keyword arguments on `GetStreamRuby::Client.new`: `base_url:`, `timeout:`, `connect_timeout:`, `idle_timeout:`, `max_conns_per_host:`, `http_client:`, `logger:`. Each number goes through `to_i`, so fractional seconds truncate: `2.5` becomes `2` and `0.5` becomes `0`. The generated client reads `STREAM_REQUEST_TIMEOUT` or `STREAM_TIMEOUT`, `STREAM_CONNECT_TIMEOUT`, `STREAM_IDLE_TIMEOUT` and `STREAM_MAX_CONNS_PER_HOST`. A Faraday connection passed as `http_client:` is used as is, so it needs JSON request and response handling.

The legacy `Channel` object also accumulated state: `@custom_data` filled by the constructor and by `refresh_state`, sent as `data` on later calls without the caller naming it. Nothing holds that state now, so read the whole lifetime of a channel variable before migrating any single call on it.

## Warning 1: keyword arguments become positional

Legacy methods took keyword arguments. Generated methods take **positional** ones:

```ruby
# legacy
client.delete_message(message_id, hard: true, deleted_by: user_id)

# generated
client.chat.delete_message(message_id, true, user_id)
#                          def delete_message(_id, hard = nil, deleted_by = nil, delete_for_me = nil)
```

Ruby does not reject the legacy call. With no keyword parameters declared, the hash binds to the first optional positional:

```
delete_message("m1", hard: true, deleted_by: "u1")
  => _id="m1", hard={:hard=>true, :deleted_by=>"u1"}, deleted_by=nil, delete_for_me=nil
```

The request goes out with a hash where a boolean belongs and the message is **not** hard deleted. No exception, no warning, nothing in the diff to notice. Rewrite every argument list by position, against the generated method's own signature, and never carry a keyword across.

## Warning 2: the response swallows unknown fields

The legacy `StreamResponse` was a `Hash`, so code read `response['channels']` and got a `KeyError` or `nil` it could reason about. The generated `StreamResponse` resolves fields through `method_missing` and **returns `nil` for anything it does not recognise**, including `[]`, `key?`, `dig` and `fetch`:

```
response.channels      => the value
response['channels']   => nil
response.chanels       => nil
response.status_code   => nil
response.rate_limit    => nil
```

So a legacy bracket read left in place returns `nil` instead of raising, and so does a misspelled or renamed field. There is no check anywhere that catches it. Grep for `response[` and for every field read, and treat the customer's tests as the only thing standing behind them.

`rate_limit`, `status_code` and `headers` were real methods on the legacy response and are not on the new one. Report that rather than letting them return `nil`.

## Requests

Write operations take a plain Hash, not a typed object:

```ruby
client.common.update_users({ users: { 'alice' => { id: 'alice', name: 'Alice' } } })
```

Nothing validates the keys. A wrong or stale key is accepted and sent, and the API decides. This is the same class of problem as the two warnings: Ruby will not tell you, so the mapping has to be right before it is written.

## Operation map

Legacy method to the operation name in [`operations.md`](operations.md). Confirm each against the SDK source before using it.

### Client, users and app

| Legacy | Operation | Group |
|---|---|---|
| `get_app_settings`, `update_app_settings` | `GetApp`, `UpdateApp` | Root |
| `revoke_tokens` | `UpdateApp` | Root |
| `get_rate_limits` | `GetRateLimits` | Root |
| `check_push`, `check_sqs`, `check_sns` | `CheckPush`, `CheckSQS`, `CheckSNS` | Root |
| `upsert_push_provider`, `list_push_providers`, `delete_push_provider` | the matching push provider operations | Root |
| `get_task` | `GetTask` | Root |
| `upsert_user`, `upsert_users`, `update_user`, `update_users` | `UpdateUsers` | Root |
| `query_users` | `QueryUsers` | Root |
| `update_user_partial`, `update_users_partial` | `UpdateUsersPartial` | Root |
| `delete_user`, `delete_users` | `DeleteUsers` | Root |
| `restore_user`, `restore_users` | `RestoreUsers`, the single-user form as a one-element list | Root |
| `deactivate_user`, `deactivate_users`, `reactivate_user` | the matching operations | Root |
| `export_user`, `export_users` | `ExportUser`, `ExportUsers` | Root |
| `create_guest` | `CreateGuest` | Root |
| `revoke_user_token`, `revoke_users_token` | `UpdateUsersPartial` | Root |
| `get_active_live_locations`, `update_location` | `GetUserLiveLocations`, `UpdateLiveLocation` | Root |
| `add_device`, `get_devices`, `delete_device` | `CreateDevice`, `ListDevices`, `DeleteDevice` | Root |
| `create_blocklist`, `get_blocklist`, `update_blocklist`, `delete_blocklist`, `list_blocklists` | the matching `BlockList` operations | Root |
| `create_role`, `delete_role`, `list_roles` | `CreateRole`, `DeleteRole`, `ListRoles` | Root |
| `create_permission`, `get_permission`, `update_permission`, `delete_permission`, `list_permissions` | the matching permission operations | Root |
| `create_import`, `create_import_url`, `get_import`, `list_imports` | `CreateImport`, `CreateImportURL`, `GetImport`, `ListImports` | Root |

### Channels

All on Chat.

| Legacy | Operation |
|---|---|
| `Channel#query`, `Channel#create` | `GetOrCreateChannel` |
| `query_channels` | `QueryChannels` |
| `Channel#update`, `Channel#update_partial` | `UpdateChannel`, `UpdateChannelPartial` |
| `Channel#delete`, `delete_channels`, `Channel#truncate` | `DeleteChannel`, `DeleteChannels`, `TruncateChannel` |
| `Channel#hide`, `show`, `mute`, `unmute` | `HideChannel`, `ShowChannel`, `MuteChannel`, `UnmuteChannel` |
| `Channel#query_members` | `QueryMembers` |
| `Channel#add_members`, `remove_members`, `add_moderators`, `demote_moderators` | `UpdateChannel`, all four as a members payload |
| `Channel#invite_members`, `accept_invite`, `reject_invite`, `assign_roles` | `UpdateChannel`, same |
| `Channel#add_filter_tags`, `remove_filter_tags` | `UpdateChannel` |
| `Channel#update_member_partial`, `pin`, `unpin`, `archive`, `unarchive` | `UpdateMemberPartial`, all five |
| `update_channels_batch`, `channel_batch_updater` | `ChannelBatchUpdate` |
| `export_channels`, `get_export_channel_status` | `ExportChannels`, then `GetTask` on Root |
| `create_channel_type`, `get_channel_type`, `update_channel_type`, `delete_channel_type`, `list_channel_types` | the matching channel type operations |
| `create_command`, `get_command`, `update_command`, `delete_command`, `list_commands` | the matching command operations |

### Messages, reactions and events

All on Chat.

| Legacy | Operation |
|---|---|
| `Channel#send_message` | `SendMessage` |
| `get_message`, `Channel#get_messages`, `Channel#get_replies` | `GetMessage`, `GetManyMessages`, `GetReplies` |
| `update_message`, `update_message_partial`, `undelete_message` | `UpdateMessage`, `UpdateMessagePartial`, `UndeleteMessage` |
| `delete_message`, `hard_delete_message`, `delete_message_for_me`, `delete_message_with_options` | `DeleteMessage`, all four; they differ only in the query arguments |
| `pin_message`, `unpin_message` | `UpdateMessagePartial` |
| `search`, `translate_message`, `commit_message` | `Search`, `TranslateMessage`, `CommitMessage` |
| `run_message_action` | `RunMessageAction` |
| `Channel#mark_read`, `mark_all_read`, `mark_delivered` | `MarkRead`, `MarkChannelsRead`, `MarkDelivered` |
| `unread_counts`, `unread_counts_batch` | `UnreadCounts`, `UnreadCountsBatch` |
| `Channel#send_file`, `Channel#send_image` | `UploadChannelFile`, `UploadChannelImage` |
| `Channel#delete_file`, `Channel#delete_image` | `DeleteChannelFile`, `DeleteChannelImage` |
| `send_file` on the client | the same upload operations; it was the low-level helper behind `Channel#send_file` |
| `Channel#send_reaction`, `delete_reaction`, `get_reactions` | `SendReaction`, `DeleteReaction`, `GetReactions` |
| `Channel#send_event`, `send_user_event` | `SendEvent`, `SendUserCustomEvent` |
| `Channel#create_draft`, `get_draft`, `delete_draft`, `query_drafts` | the matching draft operations |
| `create_reminder`, `update_reminder`, `delete_reminder`, `query_reminders` | the matching reminder operations |
| `query_threads`, `query_team_usage_stats` | `QueryThreads`, `QueryTeamUsageStats` |

### Moderation

The legacy SDK has two moderation surfaces and they migrate differently.

**On `StreamChat::Client`, the v1 surface:**

| Legacy | Operation | Group |
|---|---|---|
| `ban_user`, `unban_user`, `Channel#ban_user`, `Channel#unban_user` | `Ban`, `Unban` | Moderation |
| `shadow_ban`, `remove_shadow_ban` | `Ban` with the shadow flag, `Unban` | Moderation |
| `mute_user`, `unmute_user` | `Mute`, `Unmute` | Moderation |
| `flag_message`, `flag_user` | `Flag`, with the entity type distinguishing them | Moderation |
| `unflag_message`, `unflag_user` | `SubmitAction`, under the flag store rule in `operations.md` | Moderation |
| `query_flag_reports`, `review_flag_report` | `QueryReviewQueue`, `SubmitAction`, both under that rule | Moderation |
| `query_message_flags` | `QueryMessageFlags` | Chat |
| `query_banned_users`, `query_future_channel_bans` | `QueryBannedUsers`, `QueryFutureChannelBans` | Chat |

**On `StreamChat::Moderation`, reached through `client.moderation`, the v2 surface.** These already call `api/v2/moderation/*`, so they are not a v1 to v2 migration. `check`, `flag`, `mute_user`, `unmute_user`, `submit_action`, `query_review_queue`, `upsert_config`, `get_config` and `delete_config` move to `client.moderation` under the same names, except that `mute_user` and `unmute_user` become `mute` and `unmute`. Two more are renamed:

| Legacy | Generated |
|---|---|
| `query_configs` | `query_moderation_configs` |
| `add_custom_flags`, `add_custom_message_flags` | `custom_check` |

`check_user_profile` is a convenience wrapper over `check` that supplies an entity type, a config key and options the caller never passed. Migrating it to a bare `check` drops them; carry them explicitly so the request matches the legacy one.

**`get_user_moderation_report` has no generated equivalent.** Its endpoint, `api/v2/moderation/user_report`, is absent from the generated surface. Keep it through the raw request, per `migrate.md` M3.

A customer using this class is already on the v2 store for the paths that go through it. **Check before applying the flag behavior change**: if they flag through `client.flag_message` but review through `client.moderation.query_review_queue`, their read path is already v2 and migrating the flag path fixes a split rather than creating one.

### Campaigns

All on Chat. The legacy `Campaign` object (`client.campaign(...)`) holds data between calls, the same pattern as `Channel`; `create`, `get`, `update`, `delete`, `start` and `stop` on it map to the matching campaign operations.

| Legacy | Operation |
|---|---|
| `create_campaign`, `get_campaign`, `update_campaign`, `delete_campaign` | the matching campaign operations |
| `query_campaigns` | `QueryCampaigns` |
| `start_campaign`, `stop_campaign` | `StartCampaign`, `StopCampaign` |

### Not API calls

`create_token` signs locally. **Check the installed gem for it before migrating the call**, because Ruby gained it later than the other languages: in versions without it the only JWT path is a private server-token helper, and the project has to sign the user token itself with the same claims. Where it exists, the expiry argument changed from a positional absolute timestamp to an `expiration:` duration in seconds, as `operations.md` describes under `CreateToken`. Passing the old absolute timestamp to the new keyword sets an expiry decades out.

`verify_webhook`, `verify_and_parse_webhook`, `parse_sqs` and `parse_sns` have counterparts on the generated client, not all under the same name; find each in the installed gem and confirm its signature and return type. `Client.from_env`, `set_http_client`, `get_default_headers`, `get_default_params`, `get_user_agent`, `make_http_request` and `parse_response` are configuration and internals. `Channel#url`, `Channel#add_user_id` and `Channel#refresh_state` are local to the legacy channel object, and `Campaign#merge_campaign_data` is a local hash merge. `get`, `post`, `put`, `patch` and `delete` on the legacy client are raw HTTP helpers, and a project using them is calling endpoints the SDK never named: resolve each by its path against `operations.md`, and do not assume the typed method takes the same shape as the hand-built hash.

## Verify

```bash
bundle install
bundle exec rubocop          # if the project configures it
ruby -c <file>               # syntax only
```

**None of these proves a migrated call is right.** Ruby has no compiler, the requests are plain hashes, and the response returns `nil` for anything it does not know. `ruby -c` proves the file parses. RuboCop proves nothing about the SDK.

So the customer's test suite is the only real backstop, and it has to exercise the migrated paths, not merely load them. Say in the report:

- Which paths the tests actually cover, and which were migrated with no test behind them.
- That the two silent failures above, a surviving keyword argument and a surviving bracket read, cannot be caught by any check in this language.

### A suite that stubs the client proves less than it looks

Most Ruby suites stub the SDK so they can run without credentials. A plain `double('StreamChat::Client')` accepts **any** method, so after the migration rewrites both the code and its stubs, the suite passes by agreeing with itself. It never asks whether the method exists on the generated SDK. A fixture suite of 21 examples was run green against `client.chat.query_channelz`, a name that appears nowhere in the gem.

The fix is a change of double, and it needs no configuration: `instance_double` checks against the real class whatever `verify_partial_doubles` is set to, since that setting governs partial doubles on real objects rather than this.

```ruby
chat = instance_double(GetStream::Generated::ChatClient)
# => the GetStream::Generated::ChatClient class does not implement
#    the instance method: query_channelz
```

`instance_double` checks the name against the real class, which turns the suite into evidence about the SDK rather than about itself. Suggest it where the customer's specs use plain doubles, and until it is in place, do not report a green suite as confirmation that the new calls exist.

If the project has no tests, say plainly that the migration is unverified. That is the honest report, and in Ruby it is a common one.
