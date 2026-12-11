# Stream Agents - PHP (Server) Quick Reference

Server-side PHP SDK (`PHP 8.4+`) for minting user tokens in HTTP/FPM apps, hosting CLI tool workers via `runDispatch`, and driving agent sessions.

## Install & Imports

Package: `getstream/stream-agents`. Add `amphp/websocket-client` and `amphp/http-client-psr7` for long-lived CLI workers (`runDispatch()`, `$session->watch()`).

```sh
# Short-lived HTTP / PHP-FPM requests (tokens, sessions, responses->create):
composer require getstream/stream-agents

# Long-lived CLI workers (runDispatch, session->watch):
composer require getstream/stream-agents amphp/websocket-client amphp/http-client-psr7
```

```php
use GetStream\Agents\Client;
use GetStream\Agents\ToolCallContext;
use GetStream\Agents\Tools;
use GetStream\Agents\Generated\ModelOverwrites;
```

## Client & User Token Generation

Set `STREAM_API_KEY` and `STREAM_API_SECRET` in the environment (optional: `STREAM_ACCELERATION_REGION`, `STREAM_ACCELERATION_URL`, `STREAM_ACCELERATION_CUSTOMER_ID`). PHP CLI does not load `.env` automatically (`set -a && . ./.env && set +a`).

```php
$client = new Client(); // reads STREAM_API_KEY and STREAM_API_SECRET from env

// Mint an HS256 user JWT (works for Agents, Stream Chat, and Stream Video)
$token = $client->createUserToken(
    'jlahey',
    validitySeconds: 3600,
    team: 'finance',                        // optional spend-limit team
    usageCategories: ['project:onboarding'], // optional categories (max 10 with team)
);
```

Guest auth on hosted router (server mints and verifies JWT before claiming):

```php
use Firebase\JWT\JWT;
use Firebase\JWT\Key;

$guest = $client->guestUser(name: 'Guest'); // $guest->id, $guest->token, $guest->expiresAt

// Verify guest JWT before claiming their conversations:
$claims = JWT::decode($guestToken, new Key(getenv('STREAM_API_SECRET'), 'HS256'));
$client->claimGuestUser($claims->user_id, 'jlahey');
```

## Server Tool Calling & Dispatch

Run `runDispatch()` in a **long-lived CLI process** (never inside PHP-FPM or a web request). When `ext-pcntl` is loaded, `runDispatch()` traps `SIGINT` and `SIGTERM` and drains active work gracefully.

```php
<?php
require __DIR__ . '/vendor/autoload.php';

use GetStream\Agents\Client;
use GetStream\Agents\ToolCallContext;
use GetStream\Agents\Tools;

$client = new Client();

$client->tools->register(
    name: 'weather_lookup',
    description: 'Look up the current weather for a location',
    displayTitle: 'Checking the weather',
    timeout: 20,
    // Tools::strings marks all keys required; pass raw JSON Schema array for complex types
    parameters: Tools::strings(['location' => 'a city or region']),
    run: function (ToolCallContext $ctx, array $args): string {
        $ctx->update("Checking weather in {$args['location']}");
        // Use amphp/http-client + $ctx->cancellation() for non-blocking I/O inside fibers
        return "sunny in {$args['location']}";
    },
);

$client->runDispatch(); // CLI worker; graceful shutdown on SIGINT/SIGTERM with ext-pcntl
```

**Mandatory `agent.yaml` sync:** Every custom tool (both `runDispatch` workers and session-scoped tools) MUST be listed in a `tools:` group in `agents/<name>/agent.yaml` and synced with `getstream agents sync <name>` (or `getstream agents test <name> --sync`):

```yaml
tools:
  - name: weather
    tools: [weather_lookup]
    loading: full # full (default), summary, or deferred
```

## Sessions & Responses

```php
$agent = $client->agent('my-agent');

// Persistent session (backed by Stream Chat); set incognito: true for stateless turns
$session = $agent->sessions->create(
    title: 'Order 1042',
    custom: ['ticket' => '4721'],
    incognito: false, // true -> no Chat channel, no stored turns/history
    // modelOverwrites: new ModelOverwrites(llm: 'llm-thinking', thinking: 'high'),
);

try {
    // Open watch() BEFORE responses->create() so early frames are not missed (CLI only)
    $watch = $session->watch();
    $turn = $session->responses->create('Where is order 1042?');

    // Stream across tool-calling rounds: check pending_work inside $event->data
    $reply = '';
    foreach ($watch as $event) {
        if ($event->kind === 'response_delta') $reply .= $event->text();
        if ($event->kind === 'responded' && !($event->data['pending_work'] ?? false)) break;
        if ($event->kind === 'error' || $event->kind === 'left') break;
    }
    echo $reply . "\n";
    // Non-incognito / FPM persisted items: $turn->items->all() (check $item->kind === 'answer')
} finally {
    $session->close(); // ends session, keeps history (use $session->delete() to purge)
}
```

## Common Pitfalls

- **Never use WebSockets in PHP-FPM:** `runDispatch()` and `$session->watch()` require a long-lived CLI process plus `amphp/websocket-client` and `amphp/http-client-psr7`.
- **Watch order & tool rounds:** Call `$watch = $session->watch()` BEFORE `$session->responses->create(...)`, and check `!($event->data['pending_work'] ?? false)` on `'responded'` (`$event->text()` is a method, `pending_work` is in `$event->data`).
- **Blocking I/O stalls the worker:** Use Amp async HTTP (`amphp/http-client`) with `$ctx->cancellation()` inside tools; synchronous `file_get_contents`/Guzzle blocks all other fibers and ignores `timeout:`.
- **Sessions from `$client->agent(...)` have no local tools or `resume()`:** Run tools in a `runDispatch()` worker, or use `new Agent(config: 'my-agent', client: $client)` for session-local tools and `$agent->resume($id)`.
- **Unwrapping `get($id)`:** `$agent->sessions->get($id)` returns a `Session` handle whose record is on `->created`.
- **Cost tags & `.env`:** Per-session cost `tags` are not on `sessions->create()` (set `tags:` in `agent.yaml`); export `.env` before running CLI scripts.

## Deeper Docs

```sh
d=$(getstream docs agents)
```

Key pages in `$d/`: `quickstart.md`, `auth.md`, `tool-calling-and-dispatch.md`, `sessions.md`, `responses-create.md`, `creating-an-agent.md`, `api/errors.md`.
