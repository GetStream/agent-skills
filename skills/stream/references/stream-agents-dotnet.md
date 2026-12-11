# Stream Agents - .NET (Server) Quick Reference

Server-side .NET SDK (`.NET 10+`) for minting user tokens, hosting server tools via `RunDispatchAsync`, and driving agent sessions.

## Install & Imports

NuGet package: `getstream-calypso` (namespace `GetStream.VisionAgents`, client `VisionAgentsClient`).

```sh
dotnet add package getstream-calypso
```

```csharp
using System.ComponentModel;
using GetStream.VisionAgents;
using GetStream.VisionAgents.Models;
```

## Client & User Token Generation

Set `STREAM_API_KEY` and `STREAM_API_SECRET` in the environment (optional: `STREAM_ACCELERATION_REGION`, `STREAM_ACCELERATION_URL`, `STREAM_ACCELERATION_CUSTOMER_ID`). .NET does not load `.env` automatically (`set -a && . ./.env && set +a`).

```csharp
using var client = new VisionAgentsClient(); // reads env vars; or pass IHttpClientFactory HttpClient

// Mint an HS256 user JWT (works for Agents, Stream Chat, and Stream Video)
var token = client.CreateUserToken("jlahey", new UserTokenOptions
{
    Validity = TimeSpan.FromHours(1),
    Team = "finance",                         // optional spend-limit team
    UsageCategories = ["project:onboarding"], // optional categories (max 10 with team)
});

// User-scoped client (shares HttpClient; does not mutate client)
var userClient = client.AsUser("jlahey", token);
```

Guest auth on hosted router (server mints and claims):

```csharp
var guest = await client.GuestUserAsync(new GuestOptions { Name = "Guest" });
await client.ClaimGuestUserAsync(guest.Id, "jlahey");
```

## Server Tool Calling & Dispatch

Register app-wide tools on `client.Tools` and run `await client.RunDispatchAsync(stoppingToken)` in a long-lived worker or `BackgroundService`. Parameter JSON Schemas are generated from the argument record/class and `[Description]` attributes.

```csharp
using var cts = new CancellationTokenSource();
Console.CancelKeyPress += (_, e) => { e.Cancel = true; cts.Cancel(); };

using var client = new VisionAgentsClient();

client.Tools.Register<WeatherLookup, string>(
    "weather_lookup",
    "Look up the current weather for a location",
    async (toolCallContext, lookup, cancellationToken) =>
    {
        await toolCallContext.UpdateAsync($"Checking weather in {lookup.Location}", cancellationToken);
        // For writes: await toolCallContext.DisallowInterruptionsAsync(cancellationToken);
        // Deduplicate retries with $"{toolCallContext.SessionId}/{toolCallContext.Id}"
        return $"sunny in {lookup.Location}";
    },
    displayTitle: "Checking the weather",
    timeout: TimeSpan.FromSeconds(20));

try
{
    await client.RunDispatchAsync(cts.Token);
}
catch (OperationCanceledException) when (cts.IsCancellationRequested)
{
    // Graceful shutdown
}

record WeatherLookup([Description("a city or region")] string Location);
```

**Mandatory `agent.yaml` sync:** Every custom tool (both `RunDispatchAsync` workers and session-scoped tools) MUST be listed in a `tools:` group in `agents/<name>/agent.yaml` and synced with `getstream agents sync <name>` (or `getstream agents test <name> --sync`):

```yaml
tools:
  - name: weather
    tools: [weather_lookup]
    loading: full # full (default), summary, or deferred
```

## Sessions & Responses

```csharp
await using var agent = client.Agent("my-agent");

// Open a live text session with ChatAsync (set Incognito = true for stateless turns)
await using var session = await agent.ChatAsync(new SessionOptions
{
    Title = "Order 1042",
    Custom = new() { ["ticket"] = "4721" },
    Incognito = false, // true -> no Chat channel, no stored turns/history
    // ModelOverwrites = new ModelOverwrites { Llm = "llm-thinking", Thinking = "high" },
});

// Resume an existing persistent session by ID:
// await using var session = await agent.ResumeAsync(sessionId);

var turn = await session.Responses.CreateAsync("Where is order 1042?");

// Stream across tool-calling rounds: wait for !ev.PendingWork on "responded"
var reply = new System.Text.StringBuilder();
await foreach (var ev in session.EventsAsync())
{
    if (ev.Kind == "response_delta") reply.Append(ev.Text);
    if (ev.Kind == "responded" && !ev.PendingWork) break;
    if (ev.Kind is "error" or "left") break;
}
Console.WriteLine(reply.ToString());

// For non-incognito sessions, you can also read persisted answer items:
// foreach (var item in await turn.Items.AllAsync())
//     if (item.Kind == "answer") Console.WriteLine(item.Text);

await session.CloseAsync();  // ends session, keeps history
// await session.DeleteAsync(); // stops session and deletes turns + memories
```

## Common Pitfalls

- **Package & class naming:** Install `getstream-calypso`, import `GetStream.VisionAgents`, and construct `VisionAgentsClient` (there is no `StreamAgentsClient`).
- **Opening vs querying sessions:** Open live sessions via `agent.ChatAsync(...)` / `agent.ResumeAsync(id)`; `agent.Sessions` is for querying, getting, updating, pinning, and deleting records.
- **Unwrapping `GetAsync`:** `await agent.Sessions.GetAsync(id)` returns a `Session` handle; read session metadata on `.Created` (e.g. `session.Created.Usage`).
- **Premature loop exit on tool calls:** Check `ev.Kind == "responded" && !ev.PendingWork`; `EventsAsync()` has a single-reader 256-event buffer that drops oldest events if unread.
- **Cost tags placement:** `SessionOptions` has no per-session `Tags` property in .NET; set `AgentOptions.CostTracking` or `tags:` in `agent.yaml`.
- **Undeclared tools & `.env`:** Every tool must be listed in `agent.yaml` under `tools:` and synced; export `.env` variables before `dotnet run`.

## Deeper Docs

```sh
d=$(getstream docs agents)
```

Key pages in `$d/`: `quickstart.md`, `auth.md`, `tool-calling-and-dispatch.md`, `sessions.md`, `responses-create.md`, `creating-an-agent.md`, `api/errors.md`.
