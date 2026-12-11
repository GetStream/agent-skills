# Stream Agents - Go (Server) Quick Reference

Server-side Go SDK (`Go 1.25+`) for minting user tokens, hosting server tools via `RunDispatch`, and driving agent sessions over Stream's hosted router.

## Install & Imports

Module: `github.com/GetStream/stream-agents-go` (NOT `github.com/GetStream/agents-go` and NOT `github.com/GetStream/Vision-Agents/sdks/go`).
Subpackages: `client`, `stream`, `tools`, `agents`, `acceleration`.

```sh
go get github.com/GetStream/stream-agents-go@latest
```

```go
import (
	"context"
	"github.com/GetStream/stream-agents-go/acceleration"
	"github.com/GetStream/stream-agents-go/client"
	"github.com/GetStream/stream-agents-go/stream"
	"github.com/GetStream/stream-agents-go/tools"
)
```

## Client & User Token Generation

Set `STREAM_API_KEY` and `STREAM_API_SECRET` in the environment (optional: `STREAM_ACCELERATION_REGION=europe-west4`, `STREAM_ACCELERATION_URL`, `STREAM_ACCELERATION_CUSTOMER_ID`). Go does not load `.env` automatically; export first (`set -a && . ./.env && set +a`).

```go
api, err := client.New(stream.Backend{}) // zero Backend reads env vars

// Mint an HS256 user JWT (works for Agents, Stream Chat, and Stream Video)
token, err := api.CreateUserToken("jlahey", client.UserTokenOptions{
	Validity:        time.Hour,
	Team:            "finance",                        // optional spend-limit team
	UsageCategories: []string{"project:onboarding"},   // optional categories (max 10 with team)
})

// User-scoped immutable client (does not mutate api); guest mint + claim (verify JWT first)
userClient, err := api.SetUser("jlahey", token)
guest, err := api.GuestUser(ctx, client.GuestOptions{Name: "Guest"})
_, err = api.ClaimGuestUser(ctx, guest.Id, "jlahey")
```

## Server Tool Calling & Dispatch

Register app-wide tools on `api.Tools()` and run `api.RunDispatch(ctx)` in a long-lived worker process. Schema tags support `json`, `jsonschema:"description=..."` (or `schema:"..."`), `enum`, `minimum`, `maximum`, `pattern`, etc.

```go
type WeatherLookup struct {
	Location string `json:"location" jsonschema:"description=a city or region"`
}

func weatherLookup(ctx context.Context, in WeatherLookup) (any, error) {
	call := tools.ToolCallContextFrom(ctx)
	_ = call.Update(ctx, "Checking weather in "+in.Location)
	// For side effects: ctx = call.DisallowInterruptions(ctx); deduplicate with call.ID
	return "sunny in " + in.Location, nil
}

func main() {
	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	api, _ := client.New(stream.Backend{})
	_ = tools.Register(api.Tools(), "weather_lookup", "Look up current weather",
		weatherLookup, tools.DisplayTitle("Checking the weather"), tools.Timeout(20*time.Second))

	// Runs until ctx is cancelled (graceful shutdown on SIGINT/SIGTERM)
	if err := api.RunDispatch(ctx); err != nil && !errors.Is(err, context.Canceled) {
		log.Fatal(err)
	}
}
```

**Mandatory `agent.yaml` sync:** Every custom tool (both `RunDispatch` workers and session-scoped `SessionOptions.Tools`) MUST be listed in a `tools:` group in `agents/<name>/agent.yaml` and synced with `getstream agents sync <name>` (or `getstream agents test <name> --sync`):

```yaml
tools:
  - name: weather
    tools: [weather_lookup]
    loading: full # full (default), summary, or deferred
```

## Sessions & Responses

```go
agent := api.Agent("my-agent")

// Persistent session (backed by Stream Chat); set Incognito: true for stateless server turns
session, err := agent.Sessions.Create(ctx, client.SessionOptions{
	Title:     "Order 1042",
	Custom:    map[string]any{"ticket": "4721"},
	Incognito: false, // true -> no Chat channel, no stored turns/history
})
// Resume existing persistent session: agent.Sessions.Resume(ctx, sessionID)
defer session.Close(ctx) // ends session, keeps history (use session.Delete(ctx) to purge)

turn, err := session.Responses.Create(ctx, "Where is order 1042?")

// Stream across tool-calling rounds: wait for !event.PendingWork on "responded"
var reply strings.Builder
for event := range session.Events() {
	switch event.Kind {
	case "response_delta":
		reply.WriteString(event.Text)
	case "responded":
		if !event.PendingWork {
			goto done
		}
	case "error", "left":
		goto done
	}
}
done:
fmt.Println(reply.String())
// Non-incognito persisted items: items, err := turn.Items.All(ctx) (check acceleration.AgentResponseItemKindAnswer)
```

## Common Pitfalls

- **Wrong module path:** Always import `github.com/GetStream/stream-agents-go/...` (never `agents-go` or `Vision-Agents/sdks/go`).
- **Premature loop exit on tool calls:** Breaking on `event.Kind == "responded"` without checking `!event.PendingWork` cuts off the turn before the post-tool answer arrives.
- **Incognito items error:** `turn.Items.All(ctx)` returns `ErrUnnamedTurn` when `Incognito: true`; read `session.Events()` instead.
- **Undeclared tools are invisible:** The router never offers a worker tool unless `agent.yaml` declares it under `tools:` and the agent is synced.
- **Env loading:** Go does not read `.env` automatically; export `STREAM_API_KEY` and `STREAM_API_SECRET` before running.
- **Error leakage:** Whatever error a tool returns is sent to the model; wrap internal DB/host errors in user-safe messages.

## Deeper Docs

```sh
d=$(getstream docs agents)
```

Key pages in `$d/`: `quickstart.md`, `auth.md`, `tool-calling-and-dispatch.md`, `sessions.md`, `responses-create.md`, `creating-an-agent.md`, `api/errors.md`.
