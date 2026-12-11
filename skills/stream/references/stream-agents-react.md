# Stream Agents - React Quick Reference

Browser chat, voice, tools, and generative UI on Stream's hosted Agents router using `@stream-io/stream-agents` and `@stream-io/stream-agents-react`.

## Install & Setup

```bash
npm install @stream-io/stream-agents @stream-io/stream-agents-react
npm install @stream-io/video-client # voice calls (skip if @stream-io/video-react-sdk installed)
npm install @a2ui/web_core @a2ui/react # GenUI: A2UI
npm install @openuidev/react-lang @openuidev/react-ui @openuidev/react-headless zustand@4 zod # OpenUI (zod 4.2+)
```

- Keep both Agents packages `>=0.9.0` on the same minor; React 18+. No `stream-chat` required (existing `stream-chat` 9 / 10.0.2+ keeps it).
- Import `@stream-io/stream-agents-react/styles.css` once at entry (plus `@openuidev/react-ui/components.css` for OpenUI).
- Theme via `--str-agents__*` CSS vars on `:root`; dark mode is class `str-agents__theme-dark` on an ancestor; labels via `<AgentStringsProvider>`.
- **Next.js:** browser-only views -- load from `"use client"` via `next/dynamic(..., { ssr: false })`.

## Client Init & Auth

One browser singleton with `apiSecret: ""` so SSR never reads `STREAM_API_SECRET`. Mint JWTs on your backend (`getstream token <user_id> --ttl 2h` locally).

```ts
import { StreamAgents } from "@stream-io/stream-agents";
export const api = new StreamAgents({ apiKey: import.meta.env.VITE_STREAM_API_KEY, apiSecret: "" });

export async function signIn(userId: string) {
  await api.setUser(userId, async () => {
    const res = await fetch("/api/agent-token");
    if (!res.ok) throw new Error(`token: ${res.status}`);
    return res.text();
  });
}
// Optional before first session: api.use({ chat: existingChat, video: existingVideo });
export const signOut = () => api.clearUser(); // Call on sign-out only, never in effect cleanup.
```

## Drop-In Chat UI

`useAgentSessionState` creates the state in an effect and closes on unmount (Strict Mode safe). Parent needs a definite height (`100dvh` or `flex: 1; min-height: 0`).

```tsx
import { AgentSessionView, popupSignIn, useAgentSessionState } from "@stream-io/stream-agents-react";
import "@stream-io/stream-agents-react/styles.css";
import { api } from "./session";

export function SupportChat({ sessionId }: { sessionId?: string }) {
  const state = useAgentSessionState(api.agent("my-agent"), {
    sessionId, closeOnDispose: false, startsImmediately: Boolean(sessionId),
    session: { returnUrl: `${window.location.origin}/connected.html` },
    signIn: popupSignIn(), // /connected.html runs completeConnectorSignIn()
  });
  return state ? <div style={{ height: "100dvh" }}><AgentSessionView state={state} suggestions={["Help me"]} /></div> : null;
}
```

## Custom UI & State Layer

Read `state.state` via `useStateStore` using a module-scope selector.

```tsx
import { useState } from "react";
import type { AgentSessionStateValue } from "@stream-io/stream-agents/chat";
import { useStateStore } from "@stream-io/stream-agents/react";
import { isAnswering, useAgentSessionState } from "@stream-io/stream-agents-react";
import { api } from "./session";

const selectChat = ({ messages, status }: AgentSessionStateValue) => ({ messages, status });

export function CustomChat() {
  const state = useAgentSessionState(api.agent("my-agent"));
  const view = useStateStore(state?.state, selectChat);
  const [text, setText] = useState("");
  if (!state || !view) return null;
  const answering = isAnswering(view.status);
  return (
    <div>
      {view.messages.map((m) => <p key={m.id}>{m.text}</p>)}
      <input value={text} onChange={(e) => setText(e.target.value)} />
      <button onClick={() => (answering ? state.interrupt() : (state.createResponse(text), setText("")))}>{answering ? "Stop" : "Send"}</button>
    </div>
  );
}
// Session list (skip incognito rows without conversation_id; also .search(), .pin(), .unpin()):
// const page = await api.agent("my-agent").sessions.query({ filter: { project_id: "support" }, sort: [{ field: "pinned" }, { field: "last_message_at" }], limit: 50 });
// const rows = page.items.filter((s) => s.conversation_id);
```

## Client Tools, Voice & Generative UI

List every client tool under `tools:` in `agent.yaml`. Executor rule: with `approval` -> omit `executor`; without `approval` -> `executor: "client"` + `displayTitle`. Use `useTool(session, tool)` for live React state.

```tsx
import { useMemo, useState } from "react";
import { Tools } from "@stream-io/stream-agents";
import { VoiceState } from "@stream-io/stream-agents/video";
import { AgentSessionView, AIUIHost, aiUIActionJSON, useAgentSessionState } from "@stream-io/stream-agents-react";
import { createA2UIRenderer } from "@stream-io/stream-agents-react/a2ui";
import { createOpenUIRenderer } from "@stream-io/stream-agents-react/openui";
import { VoiceView } from "@stream-io/stream-agents-react/voice";
import { z } from "zod";
import { api } from "./session";

const tools = new Tools().register({
  name: "get_location", description: "Read browser location.",
  parameters: z.object({ reason: z.string() }), displayTitle: "Checking where you are",
  approval: { title: "Share your location?", reasonArgument: "reason" },
  run: async () => {
    const { coords } = await new Promise<GeolocationPosition>((ok, err) =>
      navigator.geolocation.getCurrentPosition(ok, err));
    return `${coords.latitude}, ${coords.longitude}`;
  },
});

export function FullAgent() {
  const state = useAgentSessionState(api.agent("my-agent"), { tools });
  const [talking, setTalking] = useState(false);
  const ui = useMemo(() => state && new AIUIHost({
    components: [], renderers: [createA2UIRenderer(), createOpenUIRenderer()],
    send: (a) => state.createResponse(a.label, { uiAction: aiUIActionJSON(a) }),
  }), [state]);
  if (!state) return null;
  const voice = VoiceState.forSession(state);
  return talking ? <VoiceView voice={voice} onHangUp={() => setTalking(false)} /> : (
    <div style={{ display: "flex", flexDirection: "column", height: "100dvh" }}>
      <button type="button" onClick={() => { voice.start(); setTalking(true); }}>Talk</button>
      <AgentSessionView state={state} ui={ui} />
    </div>
  );
}
```

## Common Pitfalls

- **Never feed a new `session.id` back into `useAgentSessionState`'s `sessionId`:** changing it closes and restarts the hook; use `window.history.replaceState`.
- **Always set `apiSecret: ""`** on browser clients so SSR never picks up `STREAM_API_SECRET`.
- **Ask the session, not the channel:** messages sent to `agent:<id>` via Stream Chat are ignored; always call `state.createResponse`.
- **No composer during a voice call:** call `voice.start()` directly inside a click handler so browsers grant mic/audio.
- **Avoid `stream-chat-react/ai-components` and `@stream-io/chat-react-ai`:** memoize `AIUIHost` per `state` so forms preserve input.

## Deeper Docs

- Local docs: `d=$(getstream docs agents)` (`$d/quickstart.md`, `$d/state.md`, `$d/ui.md`, `$d/sessions.md`, `$d/tool-calling-and-dispatch.md`)
- Platform runbook: `skills/stream-react/stream-agents.md`
