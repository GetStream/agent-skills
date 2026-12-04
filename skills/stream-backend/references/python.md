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
| `remove_shadow_ban` | `UnBanUser`. The legacy method is `unban_user(target_id, shadow=True)`, and neither unban endpoint reads a `shadow` parameter, so a plain unban removes a shadow ban |
| `assign_roles` | `AssignRole` |
| `set_guest_user` | `CreateGuestUser` |
| `export_channel`, `get_export_channel_status` | `ExportChannels`, `GetExportChannelsTask` |
| `get_user_locations`, `update_user_location` | `GetUserActiveLocations`, `UpdateUserActiveLocation` |
| `revoke_users_token` | `RevokeUsersTokens` |

The legacy Python SDK also has campaigns and segments, which `operations.md` covers, and a `test_campaign` call that has no generated equivalent. Keep that one through the raw request, per `migrate.md` M3.

## Client

```python
from getstream import Stream

client = Stream(api_key=api_key, api_secret=api_secret)
```

The legacy SDK took positional arguments; the generated one takes keywords.

Operations are grouped by product, as **properties rather than methods, so there are no parentheses**. Every other language in this pack spells the accessor as a call, so `client.chat()` is the natural thing to write and it is wrong here. It parses, it imports, and it raises `TypeError: 'ChatClient' object is not callable` the first time that line runs, at every chat and moderation call site at once. Nothing before runtime catches it except the call check under Verify.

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

The helper also sets `iat` itself. Compare the claims with the legacy token before using it.

**Client settings** are keyword arguments on `Stream`: `base_url`, `timeout`, `connect_timeout`, `max_conns_per_host`, `idle_timeout`, `http_client`, `transport`, `logger`. The generated client reads `STREAM_TIMEOUT` or `STREAM_REQUEST_TIMEOUT` for the timeout. Two differences from the legacy HTTP stack:

- httpx ignores `HTTP_PROXY` and `HTTPS_PROXY` when a custom `transport` is passed, and does not read `REQUESTS_CA_BUNDLE`. The legacy sync client used `requests`, which reads all three; the legacy async client used `aiohttp` with environment proxies off.
- The `httpx` logger records each request URL at `INFO`, and the URL carries the `api_key` query parameter. Where the application logs at `INFO`, set that logger to `WARNING` unless the legacy setup logged requests.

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

So build the check Python does not give you. Walk the migrated files with `ast`, resolve each call against the **installed** SDK, and bind its arguments. That catches a method that does not exist and a keyword the method will reject, which is the entire class `compileall` is blind to.

**One trap makes the naive version of this useless.** Every generated method is wrapped by a decorator that does not use `functools.wraps`, so `inspect.signature` reports `(*args, **kwargs)` for most of the SDK and `bind` then accepts anything. A check written without unwrapping passes clean on code full of bad keywords. The script below unwraps through the decorator's closure to recover the real signature, and also binds `getstream.models` constructors, which is where a field with no home actually goes missing.

```python
import ast, inspect, sys
import getstream.models as models
from getstream import Stream

def unwrap(fn):
    """Generated methods are wrapped without functools.wraps, so signature() lies."""
    seen, unwrapped = set(), False
    while callable(fn) and str(inspect.signature(fn)) in ("(*args, **kwargs)", "(self, *args, **kwargs)"):
        cells = [c.cell_contents for c in (getattr(fn, "__closure__", None) or [])]
        nxt = next((c for c in cells if inspect.isfunction(c) and id(c) not in seen), None)
        if nxt is None:
            break
        seen.add(id(nxt)); fn = nxt; unwrapped = True
    return fn, unwrapped

client = Stream(api_key="k", api_secret="s")
ROOTS = {"chat": client, "client": client, "channel": client.chat.channel("messaging", "x")}

fails = ok = 0
for path in sys.argv[1:]:
    for node in ast.walk(ast.parse(open(path).read())):
        if not isinstance(node, ast.Call):
            continue
        kw = {k.arg: None for k in node.keywords if k.arg}
        npos = len(node.args)
        if isinstance(node.func, ast.Name) and hasattr(models, node.func.id):
            target, label = getattr(models, node.func.id), node.func.id
        elif isinstance(node.func, ast.Attribute):
            parts, cur = [], node.func
            while isinstance(cur, ast.Attribute):
                parts.append(cur.attr); cur = cur.value
            if not (isinstance(cur, ast.Name) and cur.id in ROOTS):
                continue
            chain = list(reversed(parts)); label = ".".join(chain)
            try:
                target = ROOTS[cur.id]
                for n in chain:
                    target = getattr(target, n)
            except AttributeError as e:
                print(f"FAIL {path}:{node.lineno} {label}: {e}"); fails += 1; continue
            target, unwrapped = unwrap(target)
            if unwrapped:
                npos += 1  # the unwrapped function still takes self
        else:
            continue
        try:
            inspect.signature(target).bind(*[None] * npos, **kw)
            ok += 1
        except TypeError as e:
            print(f"FAIL {path}:{node.lineno} {label}: {e}"); fails += 1
print(f"resolved {ok}, failed {fails}")
```

Set `ROOTS` to whatever the codebase names its client and channel variables, which M2 already recorded. Report the count it resolves alongside the `compileall` result, because that number is the closest thing Python has to a build.

**Prove the check can fail before you trust it.** Copy a migrated file, add a keyword the method does not take, and confirm it is reported. A verification step that cannot fail is worse than none, because it is reported as evidence.
