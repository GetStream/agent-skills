# Python

`stream-chat` to `getstream`.

Read with [`operations.md`](operations.md), which holds the operation mapping. This file covers only what is specific to Python.

## Names

Operation names in `operations.md` are written in `PascalCase`. Python uses `snake_case`: `UpdateUsers` is `update_users`, `QueryBannedUsers` is `query_banned_users`, `CreateBlockList` is `create_block_list`.

Two spellings catch people out because the word boundary moves:

| Operation | Python |
|---|---|
| `CreateBlockList` | `create_block_list`, not `create_blocklist` |
| `CheckSQS`, `CheckSNS`, `CreateImportURL` | `check_sqs`, `check_sns`, `create_import_url` |

## Where the legacy names differ

The legacy Python SDK did not name everything the way `operations.md` does. These are the ones that do not fall out of the casing rule, so a search by the canonical name misses them:

| Legacy Python | Operation in `operations.md` |
|---|---|
| `update_user`, `update_users` | `UpsertUser`, `UpsertUsers` |
| `update_user_partial`, `update_users_partial` | `PartialUpdateUser`, `PartialUpdateUsers` |
| `update_message_partial` | `PartialUpdateMessage` |
| `update_member_partial` | `PartialUpdateMember` |
| `channel.update_partial` | `Channel.PartialUpdate` |
| `unban_user`, `unpin_message` | `UnBanUser`, `UnPinMessage` |
| `remove_shadow_ban` | `UnBanUser`, with the shadow flag |
| `assign_roles` | `AssignRole` |
| `set_guest_user` | `CreateGuestUser` |
| `export_channel`, `get_export_channel_status` | `ExportChannels`, `GetExportChannelsTask` |
| `get_user_locations`, `update_user_location` | `GetUserActiveLocations`, `UpdateUserActiveLocation` |
| `revoke_users_token` | `RevokeUsersTokens` |

The legacy Python SDK also has campaigns and segments, which `operations.md` covers, and a `test_campaign` call that has no generated equivalent. Treat that one as a decision, not a silent drop.

## Client

```python
from getstream import Stream

client = Stream(api_key=api_key, api_secret=api_secret)
```

The legacy SDK took positional arguments; the generated one takes keywords.

Operations are grouped by product, as properties rather than methods, so there are no parentheses:

| Accessor | Covers |
|---|---|
| `client.chat` | Channels, messages, reactions, threads |
| `client.moderation` | Ban, mute, flag, review queue |
| `client.video`, `client.feeds` | Not migration targets |

A bare operation name in `operations.md` sits on the client itself. Channel operations go through `client.chat.channel(channel_type, channel_id)`, which returns a channel object.

The split between the client and `client.chat` does not always follow intuition: `update_users` and `create_block_list` are on the client, while `query_banned_users` is on `client.chat`. When a name is not where you expect, check the other before concluding it does not exist.

`create_token` changes its second argument from `exp`, an absolute timestamp, to `expiration`, a number of seconds:

```python
token = client.create_token(user_id="alice", expiration=3600)
```

## Sync and async

Both SDKs ship separate clients, and they correspond directly:

| Legacy | Generated |
|---|---|
| `StreamChat` | `Stream` |
| `StreamChatAsync` | `AsyncStream`, or `client.as_async()` |

**Keep an async integration async.** Converting one to sync because the sync client is easier to map changes the application's concurrency, usually inside a web framework that depends on it. That is not a migration, and it will not show up in any test that passes today.

## Requests

There are no request objects. Operations take keyword arguments:

```python
channel.truncate(hard_delete=True)
```

Typed models exist only for nested payloads, and they come from `getstream.models`:

```python
from getstream.models import UserRequest, MessageRequest, ChannelInput

client.update_users(users={"alice": UserRequest(id="alice", name="Alice")})
channel.send_message(message=MessageRequest(text="hi", user_id="alice"))
```

A legacy call that passed a plain dictionary usually becomes a keyword argument plus a typed model for whatever sat inside it. The dictionary keys and the model fields mostly line up, which makes it easy to drop one quietly; check each key has a home.

## Responses

Operations return a response wrapper. The payload sits under `data`:

```python
response = client.query_users(payload=...)
users = response.data.users
```

Legacy code indexed into a dictionary, `response["users"]`. Both the access style and the level change, so a response read that is left alone raises `TypeError` rather than returning the wrong thing, which at least fails loudly.

Asynchronous operations return a task id. `client.wait_for_task(task_id)` follows it to completion where the legacy code assumed the work was already done.

## Verify

Python has no compiler, so there is no equivalent of a build.

```bash
python -m compileall -q .      # parses every file
mypy .                         # only if the project is already typed
pytest                         # the real backstop
```

Say plainly in the report what this means: a clean run proves the files parse and nothing more. **The customer's test suite is the only meaningful check**, and if they do not have one covering the migrated paths, the migration is unverified. That is not a reason to refuse the work, and it is a reason not to describe it with the same confidence as a Go or Java migration.

One technique worth the time when a call looks uncertain: parse the installed SDK with `ast` and confirm the method exists and accepts the arguments being passed. Methods without a `**kwargs` catch-all raise `TypeError` at runtime for an unexpected keyword, and nothing else will catch it.
