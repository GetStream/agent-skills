# Stream Agents - Node.js (Server) Quick Reference

Server-side JavaScript/TypeScript SDK (`Node.js 22+`) for minting user tokens, hosting server tools via `runDispatch`, and driving agent sessions.

## Install & Imports

Package: `@stream-io/stream-agents` (ESM; optional `zod` v4 or any Standard JSON Schema library for typed tool arguments).

```sh
npm install @stream-io/stream-agents zod
```

```ts
import { StreamAgents, Tools, ToolOutput } from "@stream-io/stream-agents";
import { z } from "zod";
// Filesystem folder loading lives in the Node-only entry point:
// import { loadFolder } from "@stream-io/stream-agents/node";
```

## Client & User Token Generation

Set `STREAM_API_KEY` and `STREAM_API_SECRET` in `.env` and run with `node --env-file=.env worker.mjs` (optional: `STREAM_ACCELERATION_REGION`, `STREAM_ACCELERATION_URL`, `STREAM_ACCELERATION_CUSTOMER_ID`).

```ts
const client = new StreamAgents(); // reads STREAM_API_KEY and STREAM_API_SECRET from env

// Mint an HS256 user JWT (async via Web Crypto; works for Agents, Chat, and Video)
const token = await client.createUserToken("jlahey", {
  validitySeconds: 3600,
  team: "finance",                        // optional spend-limit team
  usageCategories: ["project:onboarding"], // optional categories (max 10 with team)
});
```

Guest auth on hosted router (server mints and verifies before claiming):

```ts
const guest = await client.guestUser({ name: "Guest" });
// Return { id, token, expires_at, refresh_secret } to client for setUser(guest).

// When the guest signs in, verify their JWT before claiming their conversations:
const claims = await client.verifyUserToken(guestToken);
if (!claims) throw new Error("Invalid guest token");
await client.claimGuestUser(claims.user_id, "jlahey");
```

## Server Tool Calling & Dispatch

Register app-wide tools on `client.tools` and run `client.runDispatch(signal)` in a long-lived Node process. Pass a Zod schema for automatic validation and JSON Schema generation.

```ts
class ToolError extends Error {}

const client = new StreamAgents();

// Prevent internal DB/host errors from leaking to the model
client.tools.setOnError((err, call) =>
  err instanceof ToolError ? err.message : `${call.name} failed`,
);

client.tools.register({
  name: "weather_lookup",
  description: "Look up the current weather for a location",
  displayTitle: "Checking the weather",
  timeoutMs: 20_000,
  parameters: z.object({
    location: z.string().describe("a city or region"),
  }),
  run: async ({ location }, toolCallContext) => {
    toolCallContext.update(`Checking weather in ${location}`);
    // Pass toolCallContext.signal to fetch/DB calls; use `${sessionId}/${id}` for idempotency
    return `sunny in ${location}`;
  },
});

// Graceful shutdown on SIGINT/SIGTERM
const controller = new AbortController();
process.on("SIGINT", () => controller.abort());
process.on("SIGTERM", () => controller.abort());

await client.runDispatch(controller.signal);
```

**Mandatory `agent.yaml` sync:** Every custom tool (both `runDispatch` workers and session-scoped `tools`) MUST be listed in a `tools:` group in `agents/<name>/agent.yaml` and synced with `getstream agents sync <name>` (or `getstream agents test <name> --sync`):

```yaml
tools:
  - name: weather
    tools: [weather_lookup]
    loading: full # full (default), summary, or deferred
```

## Sessions & Responses

```ts
const agent = client.agent("my-agent");

// Persistent session (backed by Stream Chat); set incognito: true for stateless turns
const session = await agent.sessions.create({
  title: "Order 1042",
  custom: { ticket: "4721" },
  incognito: false, // true -> no Chat channel, no stored turns/history
  // Server-only: modelOverwrites: { llm: "llm-thinking", thinking: "high" }, tags: { plan: "pro" }
});
// Resume existing persistent session: await agent.sessions.attach(sessionId);

try {
  const turn = await session.responses.create("Where is order 1042?");

  // Stream across tool-calling rounds: wait for !event.pendingWork on "responded"
  let reply = "";
  for await (const event of session.events()) {
    if (event.kind === "response_delta") reply += event.text;
    if (event.kind === "responded" && !event.pendingWork) break;
    if (event.kind === "error" || event.kind === "left") break;
  }
  console.log(reply);
  // Non-incognito persisted items: await turn.items.all() (filter item.kind === "answer")
} finally {
  await session.close(); // ends session, keeps history (detach() to disconnect; delete() to purge)
}
```

## Common Pitfalls

- **`createUserToken` is async:** Always `await client.createUserToken(...)`; omitting `await` returns a `Promise` instead of a JWT string.
- **SSR secret leak:** `new StreamAgents({ apiKey })` still reads `STREAM_API_SECRET` from `process.env` until `setUser` is called; pass `apiSecret: ""` when creating a user-scoped client on a server.
- **Premature loop exit on tool calls:** Check `event.kind === "responded" && !event.pendingWork` (camelCase `pendingWork`), or tool-calling turns stop before the final answer.
- **Incognito turns have no ID:** `turn.items.all()` rejects with `UnnamedTurnError` when `incognito: true`; collect output from `session.events()`.
- **Leaked sockets & event overruns:** Always call `close()`, `detach()`, or `delete()` on a `Session`, and consume `events()` promptly (falling >256 events behind throws `EventsOverrunError`).
- **Option casing:** Use camelCase `modelOverwrites` and `returnUrl`, while other wire fields (`project_id`, `response_id`, filter keys) stay snake_case.

## Deeper Docs

```sh
d=$(getstream docs agents)
```

Key pages in `$d/`: `quickstart.md`, `auth.md`, `tool-calling-and-dispatch.md`, `sessions.md`, `responses-create.md`, `creating-an-agent.md`, `api/errors.md`.
