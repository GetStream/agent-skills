# Stream Agents - Python (Server) Quick Reference

Server-side Python SDK (`Python 3.11+`, async) for minting user tokens, hosting server tools via `run_dispatch`, and driving agent sessions.

## Install & Imports

Package: `stream-agents` (use `uv` or `pip`).

```sh
uv add stream-agents
```

```python
import asyncio
from stream_agents.plugins import stream
from stream_agents.plugins.stream import ToolCallContext
```

## Client & User Token Generation

Set `STREAM_API_KEY` and `STREAM_API_SECRET` in `.env` and run with `uv run --env-file .env worker.py` (optional: `STREAM_ACCELERATION_REGION`, `STREAM_ACCELERATION_URL`, `STREAM_ACCELERATION_CUSTOMER_ID`).

```python
client = stream.Client()  # reads STREAM_API_KEY and STREAM_API_SECRET from env

# Mint an HS256 user JWT (synchronous; works for Agents, Chat, and Video)
token = client.create_user_token(
    "jlahey",
    validity_seconds=3600,
    team="finance",                           # optional spend-limit team
    usage_categories=["project:onboarding"],  # optional categories (max 10 with team)
)
```

Guest auth on hosted router (server mints and verifies JWT before claiming):

```python
import os
import jwt

guest = await client.guest_user(stream.GuestOptions(name="Guest"))
# Return guest (id, token, expires_at, refresh_secret) to the app for setUser.

# Before claiming, verify the guest token signed with your API secret:
claims = jwt.decode(guest_token, os.environ["STREAM_API_SECRET"], algorithms=["HS256"])
await client.claim_guest_user(claims["user_id"], "jlahey")
```

## Server Tool Calling & Dispatch

Register app-wide tools with `@client.tools.register(...)` and run `await client.run_dispatch()` in a long-lived async worker. Parameter schemas come from type annotations (including Pydantic `BaseModel` or `Annotated[..., Field(...)]`) and Google-style docstrings.

```python
import asyncio, signal
from stream_agents.plugins import stream
from stream_agents.plugins.stream import ToolCallContext

client = stream.Client()

@client.tools.register(display_title="Checking the weather", timeout=20)
async def weather_lookup(tool_call_context: ToolCallContext, location: str) -> str:
    """Look up the current weather for a location.

    Args:
        location: a city or region.
    """
    await tool_call_context.update(f"Checking weather in {location}")
    # For writes: await tool_call_context.disallow_interruptions(); dedup with session_id/id
    return f"sunny in {location}"

async def main() -> None:
    task = asyncio.create_task(client.run_dispatch())
    loop = asyncio.get_running_loop()
    for sig in (signal.SIGINT, signal.SIGTERM):
        loop.add_signal_handler(sig, task.cancel)
    try:
        await task
    except asyncio.CancelledError:
        pass

if __name__ == "__main__":
    asyncio.run(main())
```

**Mandatory `agent.yaml` sync:** Every custom tool (both `run_dispatch` workers and session-scoped tools) MUST be listed in a `tools:` group in `agents/<name>/agent.yaml` and synced with `getstream agents sync <name>` (or `getstream agents test <name> --sync`):

```yaml
tools:
  - name: weather
    tools: [weather_lookup]
    loading: full # full (default), summary, or deferred
```

## Sessions & Responses

```python
agent = client.agent("my-agent")  # optional: user_id="jlahey" to act for a user

# Persistent session (backed by Stream Chat); set incognito=True for stateless turns
session = await agent.sessions.create(
    stream.SessionOptions(
        title="Order 1042",
        custom={"ticket": "4721"},
        incognito=False,  # True -> no Chat channel, no stored turns/history
        # model_overwrites=stream.ModelOverwrites(llm="llm-thinking", thinking=stream.ModelOverwritesThinking.HIGH),
    )
)
# Resume existing persistent session: await agent.sessions.resume(session_id)

try:
    turn = await session.responses.create("Where is order 1042?")

    # Stream across tool-calling rounds: wait for not event.pending_work on "responded"
    chunks: list[str] = []
    async for event in session.events():
        if event.kind == "response_delta":
            chunks.append(event.text)
        elif event.kind == "responded" and not event.pending_work:
            break
        elif event.kind in ("error", "left"):
            break
    print("".join(chunks))
    # Non-incognito persisted items: await turn.items.all() (filter item.kind == "answer")
finally:
    await session.close()  # ends session, keeps history (use session.delete() to purge)
```

## Common Pitfalls

- **`create_user_token` is sync, everything else is async:** Do not `await client.create_user_token(...)`; do `await` `guest_user()`, `sessions.create()`, `responses.create()`, and `run_dispatch()`.
- **Premature loop exit on tool calls:** Check `event.kind == "responded" and not event.pending_work`; breaking on the first `responded` drops post-tool replies.
- **Incognito `turn.items.all()` returns empty:** Incognito turns have no ID and do not raise in Python; read `session.events()` instead.
- **No per-session cost `tags`:** `SessionOptions` has no `tags` field in Python; set `tags:` in `agent.yaml` or `team=` on `stream.Client(team=...)`.
- **Deadlock on dynamic tool edits:** Never `await session.add_tools(...)` or `await session.remove_tool(...)` inside a running tool function.
- **Undeclared tools are invisible:** Every tool must be listed in `agent.yaml` under `tools:` and synced via `getstream agents sync <name>`.

## Deeper Docs

```sh
d=$(getstream docs agents)
```

Key pages in `$d/`: `quickstart.md`, `auth.md`, `tool-calling-and-dispatch.md`, `sessions.md`, `responses-create.md`, `creating-an-agent.md`, `api/errors.md`.
