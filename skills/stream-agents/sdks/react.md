# Stream React - Stream Agents Runbook

Use this for any React / Next.js AI assistant, support bot, copilot, RAG chat, generative UI, or voice agent. Build on **Stream Agents** (`@stream-io/stream-agents`, `@stream-io/stream-agents-react`) - never `stream-chat-react/ai-components`, `@stream-io/chat-react-ai`, or a custom `/chat` proxy.

**Docs are the source of truth.** Shared rules, topic map, and CLI commands live in `stream-agents` skill (`SKILL.md`). Fetch the React-only docs via CLI:

```bash
d=$(getstream docs agents/react)
```

Start with `$d/react.md` and `$d/INDEX.md`, then read only the page you need (`$d/quickstart.md`, `$d/ui.md`, `$d/state.md`, `$d/auth.md`). You can skip unrelated Chat/Video/Feeds sections of `SKILL.md`.

## 1. Agent & Credentials

1. Set up credentials if missing (`getstream init --guest` + `getstream env --target vite` or `--target next`; see `stream-agents` skill). Never expose `STREAM_API_SECRET` in `VITE_*` or `NEXT_PUBLIC_*`.
2. Create or list the agent: `getstream agents init <name> --template text` (or `voice`), replace template files, then `getstream agents sync <name>` and `getstream agents test <name>`. List existing agents with `getstream agents api ListAgentConfigs`.

## 2. Packages (Read `$d/react.md` for Current Versions)

- Core + React views: `npm install @stream-io/stream-agents @stream-io/stream-agents-react` (keep both on the same minor, 0.9.0+, React 18+). **Do not install `stream-chat` or `use-sync-external-store`** unless the app separately uses Stream Chat.
- Voice calls: add `@stream-io/video-client` (skip if `@stream-io/video-react-sdk` is already installed).
- Import `@stream-io/stream-agents-react/styles.css` once at app startup (plus `@openuidev/react-ui/components.css` when using OpenUI).

## 3. React-Specific Rules & Pitfalls

1. **One `StreamAgents` client per app.** Create once in a browser module with `new StreamAgents({ apiKey, apiSecret: "" })` (empty `apiSecret` prevents accidentally reading `STREAM_API_SECRET` during Next.js SSR). Call `api.setUser(id, tokenProvider)` before rendering sessions, and `api.clearUser()` on sign-out only (never in effect cleanup). Reuse existing Chat/Video clients with `api.use({ chat, video })`.
2. **Next.js App Router:** Load Agents views inside a `"use client"` file via `next/dynamic(..., { ssr: false })`.
3. **State lifecycle:** Use `useAgentSessionState(api.agent(name), options)` (Strict Mode safe). Never call `AgentSessionState.create` during render or in module scope. Keep `tools` at module scope; use `useTool(session, tool)` for component state.
4. **Container height & dark mode:** `AgentSessionView` uses `height: 100%` - give its parent an explicit height (`h-dvh` or `flex-1 min-h-0`). Dark mode uses the `str-agents__theme-dark` class on an ancestor, not `prefers-color-scheme`.
5. **Customization order:** `--str-agents__*` CSS tokens + `AgentStringsProvider` -> `componentFactory` slots (declared outside render) -> `MessageList` + `MessageComposer` -> custom UI on `AgentSessionState`.
6. **Conversation list:** Query with `agent.sessions.query()` / `search()`, skip incognito rows without `conversation_id`, open existing sessions with `{ sessionId, closeOnDispose: false }` + React `key`, and start new chats with `{ startsImmediately: false, closeOnDispose: false }`. Update URL via `window.history.replaceState` without feeding the new id back into the same hook.
7. **Voice:** Switch between `<AgentSessionView state={state} />` and `<VoiceView voice={VoiceState.forSession(state)} />` on a Talk button (`voice.start()`). Never render a composer during a voice call.
8. **Browser tools, sign-ins, and Generative UI:** Keep `AIUIHost` in `useMemo` per conversation (renderers at module scope). For connector sign-ins, pass `signIn: popupSignIn()` and `session: { returnUrl }` pointing to a page calling `completeConnectorSignIn()`.
9. **Migrating off Chat AI components:** Replace `stream-chat-react/ai-components` / `@stream-io/chat-react-ai` with `useAgentSessionState` + `AgentSessionView`, and remove old AI imports/stylesheets in the same change.

## 4. Verify Before Stopping

- `package.json` includes `@stream-io/stream-agents` and `@stream-io/stream-agents-react` (no unnecessary `stream-chat` or legacy AI packages), and no secrets in client env/code.
- Streaming reply, Stop, tool calls/approvals, voice toggle (if requested), and Generative UI (if requested) work cleanly.
- `getstream agents simulate <name>` and `tsc --noEmit` pass; inspect channel with the CLI check in `stream-agents` skill.
