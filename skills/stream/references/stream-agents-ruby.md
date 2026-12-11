# Stream Agents - Ruby (Server) Quick Reference

Server-side Ruby SDK (`Ruby 3.3+`) for minting user tokens, hosting server tools via `run_dispatch` / `Dispatch`, and driving agent sessions.

## Install & Imports

Gem: `stream-agents` (namespace `GetStream::Agents`).

```sh
bundle add stream-agents
```

```ruby
require "getstream/agents"
```

## Client & User Token Generation

Set `STREAM_API_KEY` and `STREAM_API_SECRET` in the environment (optional: `STREAM_ACCELERATION_REGION`, `STREAM_ACCELERATION_URL`, `STREAM_ACCELERATION_CUSTOMER_ID`). Ruby does not load `.env` automatically (`set -a && . ./.env && set +a`).

```ruby
client = GetStream::Agents::Client.new # reads STREAM_API_KEY and STREAM_API_SECRET from env

# Mint an HS256 user JWT (works for Agents, Stream Chat, and Stream Video)
token = client.create_user_token(
  "jlahey",
  validity: 3600,                         # seconds (note: validity:, not validity_seconds:)
  team: "finance",                        # optional spend-limit team
  usage_categories: ["project:onboarding"], # optional categories (max 10 with team)
)
```

Guest auth on hosted router (server mints and verifies JWT before claiming):

```ruby
require "jwt"

guest = client.guest_user(name: "Guest")
# Returns string-keyed Hash: guest["id"], guest["token"], guest["expires_at"]

# Before claiming, verify the guest JWT signed with your API secret:
claims, = JWT.decode(guest_token, ENV.fetch("STREAM_API_SECRET"), true, algorithm: "HS256")
client.claim_guest_user(claims.fetch("user_id"), "jlahey")
```

## Server Tool Calling & Dispatch

Register app-wide tools on `client.tools`. Use `params:` for required string arguments, or `parameters:` for full JSON Schema (`properties`, `required`, types).

```ruby
require "getstream/agents"

client = GetStream::Agents::Client.new

client.tools.register(
  "weather_lookup",
  description: "Look up the current weather for a location",
  display_title: "Checking the weather",
  timeout: 20,
  params: { location: "a city or region" },
) do |tool_call_context, location:|
  tool_call_context.update("Checking weather in #{location}")
  # Check tool_call_context.cancelled? inside long loops (Ruby cannot kill threads externally)
  # For side effects: tool_call_context.disallow_interruptions
  "sunny in #{location}"
end

# Quick start: client.run_dispatch
# Graceful shutdown (drains active handler threads on INT/TERM):
dispatch = GetStream::Agents::Dispatch.new(client: client).host(client)
%w[INT TERM].each { |sig| Signal.trap(sig) { dispatch.stop } }
dispatch.run
```

**Mandatory `agent.yaml` sync:** Every custom tool (both `run_dispatch` workers and session-scoped tools) MUST be listed in a `tools:` group in `agents/<name>/agent.yaml` and synced with `getstream agents sync <name>` (or `getstream agents test <name> --sync`):

```yaml
tools:
  - name: weather
    tools: [weather_lookup]
    loading: full # full (default), summary, or deferred
```

## Sessions & Responses

```ruby
agent = client.agent("my-agent")

# Persistent session (backed by Stream Chat); set incognito: true for stateless turns
session = agent.sessions.create(
  title: "Order 1042",
  custom: { ticket: "4721" },
  incognito: false, # true -> no Chat channel, no stored turns/history
  # model_overwrites: { llm: "llm-thinking", thinking: "high" },
  # tags: { customer_id: "123", plan: "pro" },
)

# Resume an existing persistent session by ID:
# session = agent.sessions.resume(session_id)

begin
  turn = session.responses.create("Where is order 1042?")

  # Stream across tool-calling rounds: wait for !event.pending_work on "responded"
  reply = +""
  session.events do |event|
    reply << event.text if event.kind == "response_delta"
    break if event.kind == "responded" && !event.pending_work
    break if event.kind == "error" || event.kind == "left"
  end
  puts reply

  # For non-incognito sessions, you can also read persisted answer items (string-keyed hashes):
  # turn.items.all.each { |item| puts item["text"] if item["kind"] == "answer" }
ensure
  session.close   # ends session, keeps history
  # session.delete # stops session and deletes turns + memories
end
```

## Common Pitfalls

- **TTL keyword name:** `create_user_token` takes `validity:` (in seconds), NOT `validity_seconds:`.
- **String-keyed hashes vs `Event`:** API records (`guest["id"]`, `item["text"]`, `page["next_cursor"]`) are string-keyed `Hash`es, whereas `session.events` yields `Event` objects (`event.kind`, `event.text`, `event.pending_work`).
- **Premature loop exit on tool calls:** Check `event.kind == "responded" && !event.pending_work` or tool-calling turns stop before the post-tool answer.
- **Cooperative cancellation:** Ruby cannot kill a running thread on `tool_cancel` or timeout; poll `tool_call_context.cancelled?` in long work.
- **Reconnect & `.env`:** `Dispatch#run` does not auto-reconnect a dropped socket (run under a supervisor or retry loop), and Ruby does not auto-load `.env`.
- **Undeclared tools are invisible:** List every tool in `agent.yaml` under `tools:` and sync with `getstream agents sync <name>`.

## Deeper Docs

```sh
d=$(getstream docs agents)
```

Key pages in `$d/`: `quickstart.md`, `auth.md`, `tool-calling-and-dispatch.md`, `sessions.md`, `responses-create.md`, `creating-an-agent.md`, `api/errors.md`.
