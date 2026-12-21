# Stream React - Stream Agents Runbook

Use for any React / Next.js AI assistant, support bot, copilot, RAG chat, generative UI, or voice agent. Build on **Stream Agents** (`@stream-io/stream-agents`, `@stream-io/stream-agents-react`) - never Chat SDK AI components (`stream-chat-react/ai-components`, `@stream-io/chat-react-ai`) or a custom `/chat` proxy.

**Docs lead:** Shared rules, topic map, and CLI commands live in `stream-agents` (`SKILL.md`). Read the React hub page first, write the code from it, then verify what it does not show in ONE search:

```bash
cat "$(getstream docs agents/react react.md)"   # install, session, chat UI, voice, client tools
getstream docs search agents/react "<A> <B> <C>" --limit 6
```

Other pages, by `--section`: `quickstart.md`, `ui.md`, `state.md`, `auth.md`. Skip unrelated Chat/Video/Feeds sections.

## 1. Agent & Credentials

1. Set up credentials if missing (`getstream init --guest` + `getstream env --target vite` or `--target next`; see `stream-agents` skill). Never expose `STREAM_API_SECRET` in `VITE_*` or `NEXT_PUBLIC_*`.
2. Create or list the agent: `getstream agents init <name> --template text` (or `voice`), replace template files, then `getstream agents sync <name>` and `getstream agents test <name>`. List existing agents with `getstream agents api ListAgentConfigs`.

## 2. Packages

- Core + React views: `npm install @stream-io/stream-agents @stream-io/stream-agents-react` (React 18+). **Do not install `stream-chat` or `use-sync-external-store`** unless the app separately uses Stream Chat.
- Voice calls: add `@stream-io/video-client` (skip if `@stream-io/video-react-sdk` is already installed).
- Import `@stream-io/stream-agents-react/styles.css` once at app startup (plus the OpenUI stylesheet when using OpenUI; `react.md --section "Install the React AI Agent SDK"`).

## 3. React-Specific Rules & Pitfalls

1. **One `StreamAgents` client per app.** Create it once in a browser module with `apiSecret: ''` so Next.js SSR never reads `STREAM_API_SECRET` (`auth.md --section "Client side"`). Call `setUser` before rendering sessions and `clearUser()` on sign-out only (never in `useEffect` cleanup). Reuse existing Chat/Video clients via `chatClient` / `videoClient`.
2. **Next.js App Router:** Render Agents views in a `'use client'` component loaded via `next/dynamic(..., { ssr: false })` (`react.md`).
3. **State lifecycle:** Use `useAgentSessionState` (Strict Mode safe; never `new AgentSessionState` during render or at module scope). Keep `tools` at module scope (or `useTool(session, tool)` from `@stream-io/stream-agents/react` when a tool needs React state; `tool-calling-and-dispatch.md`). A `useStateStore` selector lives at module scope and returns an object or array, never a bare primitive/session (`state.md`).
4. **Container height & dark mode:** `AgentSessionView` fills its parent (`height: 100%`) - give the parent an explicit height. Dark mode is toggled via `str-agents__theme-dark` on an ancestor, not `prefers-color-scheme` (`theming-and-customization.md --section "Theme"`).
5. **Customization order:** CSS `--str-agents__*` tokens + `AgentTranslationProvider` -> `AgentSessionComponentFactory` slots declared outside render -> `MessageList` + `MessageComposer` -> custom UI on `AgentSessionState` (`theming-and-customization.md`, `ui.md`).
6. **Conversation list:** Query/search sessions via `agent.sessions.query` and skip `incognito` rows (no conversation ID; `session-history-and-forking.md`). Resume by ID with `closeOnDispose: false` and `key={sessionId}`; start new chats with `lazy: true` and `closeOnDispose: false` (`state.md`). Do not feed a newly created session ID back into the same hook's deps via URL updates.
7. **Voice:** Toggle `AgentSessionView` <-> `VoiceView` on a Talk button using `VoiceState.forSession(state)` from `@stream-io/stream-agents/video` (`react.md --section "Add real-time voice on the same session"`). Never render a composer during a voice call.
8. **Browser tools, OAuth & Generative UI:** Keep one memoized `AIUIHost` per conversation with module-scope renderers and explicit required/optional params (`generative-ui.md --section "Show it in your app"`). Connector OAuth uses popup sign-in with a return URL page that completes sign-in (`connectors/user-connection.md`).
9. **Migrating off Chat AI components:** Replace them with `useAgentSessionState` + `AgentSessionView`, removing old AI imports and CSS in the same change.

## 4. Verify Before Stopping

- `package.json` includes `@stream-io/stream-agents` and `@stream-io/stream-agents-react` (no unnecessary `stream-chat` or legacy AI packages) and no secrets in client env/code.
- Streaming reply, Stop, tool calls/approvals, voice toggle (if requested), and Generative UI (if requested) work.
- `getstream agents simulate <name>` and `tsc --noEmit` pass; inspect the channel with the CLI check in `stream-agents` skill.
