# Stream Agents - Rust (Server) Quick Reference

Server-side Rust SDK (`Rust 1.88+`, edition 2024, Tokio + rustls) for minting user tokens, hosting server tools via `run_dispatch`, and driving agent sessions.

## Install & Imports

Crate: `stream-agents` (re-exports `schemars` for typed tool schemas; no OpenSSL dependency).

```sh
cargo add stream-agents
cargo add tokio --features rt-multi-thread,macros,signal
cargo add serde --features derive
```

```rust
use serde::Deserialize;
use stream_agents::schemars::JsonSchema;
use stream_agents::{Client, ToolCallContext, Tools, types};
```

## Client & User Token Generation

Set `STREAM_API_KEY` and `STREAM_API_SECRET` in the environment (optional: `STREAM_ACCELERATION_REGION`, `STREAM_ACCELERATION_URL`, `STREAM_ACCELERATION_CUSTOMER_ID`). Rust does not load `.env` automatically (`set -a && . ./.env && set +a`).

```rust
let client = Client::from_env()?; // cheap to clone; shares HTTP pool

// Mint an HS256 user JWT (positional args: user_id, team, usage_categories, validity_seconds)
let token = client.user_token(
    "jlahey",
    Some("finance"),          // optional spend-limit team (or None)
    &["project:onboarding"],  // optional categories (max 10 with team, or &[])
    3600,                     // validity in seconds (> 0)
)?;
```

Guest auth on hosted router (server mints and claims; verify guest JWT before claiming untrusted IDs):

```rust
let guest = client.guest_user(&types::GuestUserRequest {
    name: Some("Guest".into()),
    ..Default::default()
}).await?;
client.claim_guest_user(&types::ClaimGuestRequest {
    guest_user_id: guest.id,
    user_id: "jlahey".into(),
}).await?;
```

## Server Tool Calling & Dispatch

Register app-wide tools on `client.tools()` and run `client.run_dispatch()` inside a `tokio::select!` block for graceful Ctrl-C / SIGTERM shutdown. Derive `JsonSchema` using the re-exported `stream_agents::schemars` crate.

```rust
#[derive(Deserialize, JsonSchema)]
#[schemars(crate = "stream_agents::schemars")]
struct WeatherLookup {
    /// a city or region
    location: String,
}

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let client = Client::from_env()?;

    client.tools().register_typed(
        "weather_lookup",
        "Look up the current weather for a location",
        async |args: WeatherLookup| Ok::<_, String>(format!("sunny in {}", args.location)),
    );

    // For display_title, timeout_ms, approval, or ToolCallContext (ctx.update / disallow_interruptions):
    // client.tools().register_with_tool_call_context(
    //     types::SessionTool { name: "weather_lookup".into(), timeout_ms: Some(20_000), ..Default::default() },
    //     async |ctx: ToolCallContext, args: serde_json::Value| { ... },
    // )?;

    tokio::select! {
        result = client.run_dispatch() => { result?; }
        _ = tokio::signal::ctrl_c() => {}
    }
    Ok(())
}
```

**Mandatory `agent.yaml` sync:** Every custom tool (both `run_dispatch` workers and session-scoped `Tools`) MUST be listed in a `tools:` group in `agents/<name>/agent.yaml` and synced with `getstream agents sync <name>` (or `getstream agents test <name> --sync`):

```yaml
tools:
  - name: weather
    tools: [weather_lookup]
    loading: full # full (default), summary, or deferred
```

## Sessions & Responses

```rust
let agent = client.agent("my-agent");

// Persistent session (backed by Stream Chat); set incognito: Some(true) for stateless turns
let mut session = agent.sessions.create(
    types::CreateSessionRequest {
        title: Some("Order 1042".into()),
        incognito: Some(false), // Some(true) -> no Chat channel, no stored turns/history
        ..Default::default()
    },
    Tools::new(),
).await?;
// Resume existing persistent session: agent.sessions.resume(session_id, Tools::new()).await?

let turn = session.responses.create("Where is order 1042?").await?;

// Stream across tool-calling rounds: wait for !event.pending_work on "responded"
let mut reply = String::new();
while let Some(event) = session.next_event().await {
    match event.kind.as_str() {
        "response_delta" => reply.push_str(&event.text),
        "responded" if !event.pending_work => break,
        "error" | "left" => break,
        _ => {}
    }
}
println!("{reply}");
// Non-incognito persisted items: turn.items.all().await? (AgentResponseItemKind::Answer)

session.close().await; // returns () (NOT Result); keeps history (session.delete().await? purges)
```

## Common Pitfalls

- **Missing `#[schemars]` attribute:** Always add `#[schemars(crate = "stream_agents::schemars")]` on `#[derive(JsonSchema)]` structs so you do not need a separate `schemars` dependency.
- **Token method signature:** Method is `client.user_token(user_id, team, usage_categories, validity_seconds)` (positional args, not `create_user_token`).
- **Premature loop exit on tool calls:** Match `"responded" if !event.pending_work`; breaking on the first `"responded"` drops post-tool answers.
- **`Tools::new()` and `close()` return type:** Both `sessions.create` and `sessions.resume` require a `Tools` argument even when tools live on a dispatch worker; `session.close().await` returns `()`, while `session.delete().await?` returns `Result`.
- **Event buffer & edition 2024:** `next_event()` drops oldest frames past 256 buffered events; `async |args|` closures require Rust 1.88+ with `edition = "2024"` in `Cargo.toml`.
- **Undeclared tools & `.env`:** Declare every tool in `agent.yaml` under `tools:` + `getstream agents sync`, and export `.env` before `cargo run`.

## Deeper Docs

```sh
d=$(getstream docs agents)
```

Key pages in `$d/`: `quickstart.md`, `auth.md`, `tool-calling-and-dispatch.md`, `sessions.md`, `responses-create.md`, `creating-an-agent.md`, `api/errors.md`.
