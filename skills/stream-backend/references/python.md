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
| `remove_shadow_ban` | `UnBanUser`. **Decision:** `unban()` has no `shadow` parameter, so the flag has nowhere to go |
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

**Reactions moved from the channel to the client.** `send_reaction`, `get_reactions` and `delete_reaction` were channel methods in the legacy SDK and are on `client.chat` now, keyed by message id. The channel object does not have them, so this reads as a removed feature and is not one.

On the channel object the method names drop the `channel` noun: `truncate`, `delete`, `update`, `get_or_create`. The exceptions keep it: `update_channel_partial`, `update_member_partial`, and the file and image methods. `channel.update_partial` from the legacy SDK is `channel.update_channel_partial`, which is the one place the naming rule mispredicts.

`Stream` also carries a hand-written `upsert_users(*users)` alongside the generated `update_users(users: dict)`. The table maps `UpsertUsers` to `UpdateUsers`, which is correct, and the convenience wrapper is often the closer like-for-like port. Either is defensible; pick one and be consistent.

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
client.chat.query_channels(filter_conditions={"type": "messaging"}, limit=20)
```

**Six operations are the exception and take a single `payload` object**, so the rule in `operations.md` about filters moving under the payload applies to these and to nothing else:

`query_users`, `query_banned_users`, `query_future_channel_bans`, `query_members`, `query_message_flags`, `search`

Everything else, `query_channels` and `query_threads` included, takes flat keyword arguments. Check the signature rather than generalising from a neighbouring query.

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

So build the check Python does not give you. Walk the migrated files with `ast`, resolve each call against the **installed** SDK, and bind its arguments. That catches a method that does not exist and a keyword the method will reject, which is the entire class `compileall` is blind to. Generated methods have no `**kwargs` catch-all, so a stale keyword raises `TypeError` only when that line runs.

```python
import ast, inspect, sys
from getstream import Stream

client = Stream(api_key="k", api_secret="s")          # never used for a request
ROOTS = {                                             # the names the code binds
    "client": client,
    "channel": client.chat.channel("messaging", "x"),
}

for path in sys.argv[1:]:
    for node in ast.walk(ast.parse(open(path).read())):
        if not (isinstance(node, ast.Call) and isinstance(node.func, ast.Attribute)):
            continue
        parts, cur = [], node.func
        while isinstance(cur, ast.Attribute):
            parts.append(cur.attr); cur = cur.value
        if not (isinstance(cur, ast.Name) and cur.id in ROOTS):
            continue
        target, chain = ROOTS[cur.id], list(reversed(parts))
        try:
            for name in chain:
                target = getattr(target, name)
            inspect.signature(target).bind(
                *[None] * len(node.args),
                **{kw.arg: None for kw in node.keywords if kw.arg},
            )
        except (AttributeError, TypeError) as err:
            print(f"FAIL {path}:{node.lineno} {'.'.join(chain)}: {err}")
```

Set `ROOTS` to whatever the codebase names its client and channel variables, which M2 already recorded. Report the count it resolves alongside the `compileall` result, because that number is the closest thing Python has to a build.
