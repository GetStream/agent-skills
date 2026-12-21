# Stream React - Stream Agents Runbook

Use for any React / Next.js AI assistant, support bot, copilot, RAG chat, generative UI, or voice agent. Build on **Stream Agents** (`@stream-io/stream-agents`, `@stream-io/stream-agents-react`) - never the Chat SDK's AI components (`stream-chat-react/ai-components`, `@stream-io/chat-react-ai`) or a custom `/chat` proxy.

**Docs lead:** Shared rules, topic map and CLI commands: the `stream-agents` skill (`SKILL.md`). Read the React hub page first, write the code from it, then verify what it does not show in ONE search:

```bash
cat "$(getstream docs agents/react react.md)"   # install, session, chat UI, voice, client tools
getstream docs search agents/react "<A> <B> <C>" --limit 6
```

Other pages, by section: `quickstart.md`, `ui.md`, `state.md`, `auth.md`. You can skip unrelated Chat/Video/Feeds sections of `SKILL.md`.

## 1. Agent & Credentials

1. Set up credentials if missing (`getstream init --guest` + `getstream env --target vite` or `--target next`; see `stream-agents` skill). Never expose `STREAM_API_SECRET` in `VITE_*` or `NEXT_PUBLIC_*`.
2. Create or list the agent: `getstream agents init <name> --template text` (or `voice`), replace template files, then `getstream agents sync <name>` and `getstream agents test <name>`. List existing agents with `getstream agents api ListAgentConfigs`.

## 2. Packages (No Version Lookups)

- Core + React views: `npm install @stream-io/stream-agents @stream-io/stream-agents-react` (React 18+). In a hand-written `package.json` set both to the latest tag: never run `npm view`. **Do not install `stream-chat` or `use-sync-external-store`** unless the app separately uses Stream Chat.
- Voice calls: add `@stream-io/video-client` (skip if `@stream-io/video-react-sdk` is already installed).
- Import the SDK's stylesheet once at app startup, plus the OpenUI one when you use OpenUI (`react.md --section "Install the React AI Agent SDK"`).

## 3. React-Specific Rules & Pitfalls

1. **One client per app.** Create it once in a browser module, with an empty API secret so a Next.js server render never reads `STREAM_API_SECRET` (`auth.md --section "Client side"`). Set the user before rendering sessions and clear it on sign-out only, never in an effect cleanup. Hand existing Chat or Video clients to it.
2. **Next.js App Router:** Load Agents views in a client component, through a dynamic import with server rendering off (`react.md`).
3. **State lifecycle:** Create session state with the SDK's hook, which is Strict Mode safe; never create it during render or at module scope. Keep tool definitions at module scope, and use the tool hook when a tool needs component state (`tool-calling-and-dispatch.md`). A selector that reads the state store lives at module scope and returns an object or an array, never a bare value such as a boolean or the session itself, which TypeScript rejects (`state.md`).
4. **Container height and dark mode:** The session view fills its parent: give the parent an explicit height. Dark mode is a theme class on an ancestor, not the system color scheme (`theming-and-customization.md --section "Theme"`).
5. **Customization order:** CSS tokens and the translation provider -> component factory slots, declared outside render -> the message list and composer on their own -> custom UI on the session state (`theming-and-customization.md`, `ui.md`).
6. **Conversation list:** Query or search the agent's sessions and skip incognito rows, which have no conversation id (`session-history-and-forking.md`). Open an existing session by id, kept open on dispose and keyed in React by that id; start a new chat that does not begin until its first message, also kept open (`state.md`). When you write a new session id to the URL, do not feed it back into the same hook.
7. **Voice:** Switch between the session view and the voice view on a Talk button, with voice state made from the same session (`react.md --section "Add real-time voice on the same session"`). Never render a composer during a voice call.
8. **Browser tools, sign-ins and Generative UI:** Keep one generative UI host per conversation, memoized, with renderers at module scope; each component parameter is declared required or optional (`generative-ui.md --section "Show it in your app"`). For connector sign-ins, use the popup sign-in with a return URL that points at a page completing the sign-in (`connectors/user-connection.md`).
9. **Migrating off Chat AI components:** Replace them with the session state hook and the session view, and remove the old AI imports and stylesheets in the same change.

## 4. Verify Before Stopping

- `package.json` includes `@stream-io/stream-agents` and `@stream-io/stream-agents-react` (no unnecessary `stream-chat` or legacy AI packages), and no secrets in client env/code.
- Streaming reply, Stop, tool calls/approvals, voice toggle (if requested), and Generative UI (if requested) work.
- `getstream agents simulate <name>` and the TypeScript compiler pass; inspect the channel with the CLI check in `stream-agents` skill.
