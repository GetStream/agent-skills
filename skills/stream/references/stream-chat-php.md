# Stream Chat - PHP (Server) Quick Reference

Uses the official multi-product generated Packagist package `getstream/getstream-php` (replaces legacy `get-stream/stream-chat` -- note both vendor and package name changed).

## Install & Imports

```bash
composer require getstream/getstream-php
```

```php
use GetStream\ChatClient;
use GetStream\ClientBuilder;
use GetStream\GeneratedModels as Models;
```

## Client Init & Token Generation

`ChatClient` extends root `Client`, so one `ChatClient` covers both Root (users, tokens, webhooks) and Chat ops. Use `$builder->buildModerationClient()` for Moderation.

```php
$client = new ChatClient($apiKey, $apiSecret);
// Or load STREAM_API_KEY and STREAM_API_SECRET (+ .env in cwd unless ->skipEnvLoad() is called):
$client = ClientBuilder::fromEnv()->buildChatClient();

// User token with expiration in seconds (omitting expiration creates a non-expiring token)
// Signature: createUserToken($userId, $claims = [], $expiration = null) -- pass named arg!
$token = $client->createUserToken("john", expiration: 3600);
```

## Users

Request models take PHP 8 promoted named arguments, not associative arrays. Cast `?object` fields (`custom`, `set`, `filterConditions`) with `(object)`.

```php
// Upsert up to 100 users per call (roles can only be set server-side)
$client->updateUsers(new Models\UpdateUsersRequest(
    users: ["john" => new Models\UserRequest(id: "john", name: "John", role: "admin", custom: (object)["plan" => "pro"])],
));

// Partial update (set / unset specific fields or revoke tokens)
$client->updateUsersPartial(new Models\UpdateUsersPartialRequest(
    users: [new Models\UpdateUserPartialRequest(id: "john", set: (object)["role" => "admin", "meta.tier" => 2], unset: ["old_field"])],
));

// Soft delete (async, returns task ID) and restore
$client->deleteUsers(new Models\DeleteUsersRequest(userIds: ["john"]));
$client->restoreUsers(new Models\RestoreUsersRequest(userIds: ["john"]));
```

## Channels & Members

There is no channel object in `getstream-php`: every channel op lives on `ChatClient` with `($channelType, $channelId, ...)` as leading arguments.

```php
// Get-or-create channel with members and custom data
$client->getOrCreateChannel("messaging", "general", new Models\ChannelGetOrCreateRequest(
    data: new Models\ChannelInput(
        createdByID: "john",
        members: [new Models\ChannelMemberRequest(userID: "john"), new Models\ChannelMemberRequest(userID: "jane")],
        custom: (object)["name" => "General"],
    ),
));

// Distinct channel (ID hashed from members)
$client->getOrCreateDistinctChannel("messaging", new Models\ChannelGetOrCreateRequest(
    data: new Models\ChannelInput(createdByID: "john", members: [new Models\ChannelMemberRequest(userID: "john")]),
));

// Add / remove members and moderators (up to 100 per call)
$client->updateChannel("messaging", "general", new Models\UpdateChannelRequest(
    addMembers: [new Models\ChannelMemberRequest(userID: "thierry")],
    removeMembers: ["tommaso"],
    addModerators: ["thierry"],
));

// Query channels (read payload via ->getData(), never array brackets)
$resp = $client->queryChannels(new Models\QueryChannelsRequest(
    filterConditions: (object)["type" => "messaging", "members" => (object)['$in' => ["john"]]],
    sort: [new Models\SortParamRequest(field: "last_message_at", direction: -1)],
    limit: 10,
));
$channels = $resp->getData()->channels;
```

## Messages & Webhooks

Server-side `sendMessage` requires `userID` on `MessageRequest`. Webhook verification handles gzip automatically when passed the raw request body string.

```php
// Send server message (set forceModeration: true on SendMessageRequest to moderate)
$sendResp = $client->sendMessage("messaging", "general", new Models\SendMessageRequest(
    message: new Models\MessageRequest(
        text: "Hello, @jane!", userID: "john", mentionedUsers: ["jane"], custom: (object)["priority" => "high"],
    ),
));
$msgId = $sendResp->getData()->message->id;

// Full update, partial update, delete (soft / hard), and undelete
$client->updateMessage($msgId, new Models\UpdateMessageRequest(message: new Models\MessageRequest(text: "Edited", userID: "john")));
$client->updateMessagePartial($msgId, new Models\UpdateMessagePartialRequest(
    set: (object)["text" => "Edited again"], unset: ["color"], userID: "john",
));
$client->deleteMessage($msgId, false, '', false); // soft delete; pass true as 2nd arg for hard delete
$client->undeleteMessage($msgId, new Models\UndeleteMessageRequest(undeletedBy: "john"));

// Verify and parse webhook (raw body string + X-Signature header). Throws InvalidWebhookException.
$event = $client->verifyAndParseWebhook($rawBody, $signature);
// Stateless helper: \GetStream\Webhook::verifyAndParseWebhook($rawBody, $signature, $apiSecret);
```

## Common Pitfalls

- **Named args + `(object)` casts**: Passing an associative array (`new UserRequest(['id' => 'a'])`) binds to the first param and fails. Pass named arguments, and cast `?object` fields (`custom`, `filterConditions`, `set`) with `(object)[...]`.
- **No array access on responses**: Legacy `StreamResponse` extended `\ArrayObject`; in `getstream-php`, read `$resp->getData()->users` instead of `$resp['users']` (run PHPStan level 7+ to catch bracket access statically).
- **`getChannel` now makes an HTTP request**: Legacy `$client->getChannel($type, $id)` built a local object; in `getstream-php` it sends a `GET` request. Never call it in a loop as a local builder.
- **`createUserToken` argument order**: `$claims` is the 2nd parameter and `$expiration` (seconds) is the 3rd. Always pass `expiration: 3600` as a named argument.
- **`ID` vs `Ids` casing & `.env` auto-load**: Most ID params use uppercase `ID` (`userID`, `createdByID`), while some plural params use `Ids` (`userIds` on `DeleteUsersRequest`, `targetIds` on `MuteRequest`). `ClientBuilder` auto-loads `.env` unless `->skipEnvLoad()` is called.

## Deeper Docs

```bash
d=$(getstream docs chat/php)  # $d/backend.md, $d/creating-channels.md, $d/query-channels.md, $d/send-message.md
p=$(getstream docs platform)  # $p/authentication.md, $p/users.md, $p/webhooks.md
```
