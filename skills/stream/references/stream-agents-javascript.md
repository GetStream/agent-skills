# Stream Agents - JavaScript / TypeScript (Headless Core) Quick Reference

Framework-agnostic browser and headless JS/TS using `@stream-io/stream-agents` directly (no React UI layer).

## Install & Setup

```bash
npm install @stream-io/stream-agents
npm install @stream-io/video-client # optional: for @stream-io/stream-agents/video (VoiceSession / VoiceState)
npm install zod                     # optional: Zod 4.2+ for typed tool schemas (or pass plain JSON Schema)
```

- Requires `@stream-io/stream-agents >= 0.9.0` (ESM, modern browsers or Node 22+).
- Entry points: `@stream-io/stream-agents` (client, `Tools`, `Session`), `@stream-io/stream-agents/chat` (`AgentSessionState`), `@stream-io/stream-agents/video` (`VoiceSession`, `VoiceState`).
- For prebuilt UI views, use `@stream-io/stream-agents-react` or `@stream-io/stream-agents-react-native`.

## Client Init & Auth

One singleton per app. Pass `apiSecret: ""` so SSR/build environments with `STREAM_API_SECRET` never authenticate as server. Mint JWTs on your backend (`getstream token <user_id> --ttl 2h` locally).

```ts
import { StreamAgents } from "@stream-io/stream-agents";
export const client = new StreamAgents({ apiKey: "your_api_key", apiSecret: "" });

export async function signIn(userId: string) {
  await client.setUser(userId, async () => {
    const res = await fetch("/api/agent-token");
    if (!res.ok) throw new Error(`token: ${res.status}`);
    return res.text();
  });
}
// Optional before first session: client.use({ chat: existingChat, video: existingVideo });
// Hosted guests: mint on backend with server.guestUser({ name: "Guest" }), then await client.setUser(guest); clear via client.forgetGuest().
export const signOut = () => client.clearUser(); // Closes user's session sockets (reason: "signed_out").
```

## Drop-In Chat UI (Headless Lifecycle)

Core ships no drop-in UI components. Use `AgentSessionState` (`@stream-io/stream-agents/chat`) to manage socket, Stream Chat history, offline status, and tool approvals in any framework (Vue, Svelte, Solid, vanilla DOM):

```ts
import { AgentSessionState } from "@stream-io/stream-agents/chat";
import { client } from "./session";

export function mountConversation(sessionId?: string) {
  const state = AgentSessionState.create(client.agent("my-agent"), {
    sessionId, closeOnDispose: false, startsImmediately: Boolean(sessionId),
  });
  return { state, destroy: () => state.close() }; // Wrap open session: AgentSessionState.fromSession(session)
}
```

## Custom UI & State Layer

**Option A -- `AgentSessionState` store (no React):**

```ts
import type { AgentSessionState } from "@stream-io/stream-agents/chat";

export function bindChatUI(state: AgentSessionState, render: (view: unknown) => void) {
  return state.state.subscribeWithSelector(
    (s) => ({ connection: s.connection, messages: s.messages, status: s.status, isOffline: s.isOffline }),
    render,
  );
}
// Actions: state.createResponse(text, { images, audio, reasoningEffort, uiAction })
// state.interrupt() | state.retry() | state.clearError() | state.loadOlderMessages()
// state.decideTool(call.id, true) | state.connectTool(call.id)
```

**Option B -- Direct `Session` streaming + session list queries:**

```ts
const agent = client.agent("my-agent");
const session = await agent.sessions.create({ title: "Order 1042" }); // or agent.sessions.attach(id, { tools })
await session.responses.create("Where is order 1042?");
for await (const event of session.events()) {
  if (event.kind === "response_delta") console.log(event.text);
  if (event.kind === "responded") break;
}
session.interrupt();
// Query list (skip incognito rows lacking conversation_id):
const page = await agent.sessions.query({
  filter: { project_id: "support" }, sort: [{ field: "pinned" }, { field: "last_message_at" }], limit: 50,
});
const rows = page.items.filter((s) => s.conversation_id); // also .search(), .pin(), .unpin(), session.delete()
```

## Client Tools, Voice & Generative UI

List every client tool under `tools:` in `agent.yaml`. Executor rule: with `approval` -> omit `executor`; without `approval` -> `executor: "client"` + `displayTitle`. Pass `{ tools }` on `create` AND `attach` (or use `session.addTools` / `session.removeTool`).

```ts
import { Tools } from "@stream-io/stream-agents";
import { VoiceSession } from "@stream-io/stream-agents/video";
import { z } from "zod";
import { client } from "./session";

const tools = new Tools().register({
  name: "get_timezone", description: "Return user's IANA timezone.",
  parameters: z.object({}), executor: "client", displayTitle: "Checking timezone",
  run: async () => Intl.DateTimeFormat().resolvedOptions().timeZone,
});

// Vanilla browser voice (call from a click handler so browser grants mic/audio):
export async function startVoiceCall(sessionId?: string) {
  const session = sessionId
    ? await client.agent("my-agent").sessions.attach(sessionId, { tools })
    : await client.agent("my-agent").sessions.create({ tools });
  await session.voice.start();
  const voice = VoiceSession.of(session);
  await voice.join(); // or voice.join({ camera: true })
  const { call } = voice.state.getLatestValue();
  const bound = new Set<string>();
  call?.state.remoteParticipants$.subscribe((list) => {
    for (const { sessionId: pid } of list) {
      if (bound.has(pid)) continue;
      bound.add(pid);
      call.bindAudioElement(document.body.appendChild(document.createElement("audio")), pid);
    }
  });
  return {
    toggleMute: () => voice.setMuted(!voice.state.getLatestValue().isMuted),
    hangUp: async () => { await voice.leave(); await session.voice.stop(); },
  };
}
```

**Generative UI (headless):** read `part.type === "ui"` (`{ format, version, content, isStreaming }`) from `AIMessage.parts` (or `turn.ui` on `session.state`) and submit user card actions via `state.createResponse(label, { uiAction })` (max 8 KB JSON). Prebuilt A2UI/OpenUI hosts live in `@stream-io/stream-agents-react`.

## Common Pitfalls

- **Always set `apiSecret: ""` on browser clients** so SSR bundlers with `STREAM_API_SECRET` never act as server.
- **Use `state.decideTool(id, allowed)` for persisted chats:** `session.decide` only answers live socket prompts and silently no-ops after reload.
- **Never post questions to the `agent:<id>` Chat channel:** always call `state.createResponse` or `session.responses.create`.
- **No typed turns during an active voice call:** invoke `voice.join()` inside a user gesture and bind `<audio>` elements manually without React.
- **Closing does not delete empty sessions:** use `startsImmediately: false` or `session.delete()`, and never write custom reconnect loops (SDK retries 5 min).

## Deeper Docs

- Local docs: `d=$(getstream docs agents)` (`$d/auth.md`, `$d/state.md`, `$d/sessions.md`, `$d/responses-create.md`, `$d/tool-calling-and-dispatch.md`, `$d/video.md`)
- Shared rules & React runbook: `skills/stream/agents-docs-map.md`, `skills/stream-react/stream-agents.md`
