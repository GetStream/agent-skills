# Stream React - AI assistants and agents (Stream Agents)

Run this when the web request involves an **LLM or AI agent**: a ChatGPT-style app, an AI assistant, support bot, help desk, RAG chat or copilot, streaming answers, a thinking indicator, "stop generating", the agent's reasoning and tool calls, asking the person before a tool runs, tools that run in the browser, signing in to a connected service, replies that are interactive UI (generative UI, A2UI, OpenUI), a list of past conversations, or a **voice agent**.

Every one of these is built on **Stream Agents**: the agent runs on Stream, and the app shows it with `@stream-io/stream-agents` and its React views, `@stream-io/stream-agents-react`. Don't use `stream-chat-react/ai-components`, the deprecated `@stream-io/chat-react-ai`, or a list of your own on a Chat channel for an AI conversation.

This file is a router, not a copy of the docs. **Read stream skill's agents-docs-map.md first**: it maps each request to the Agents docs page and section, and lists the rules every client follows. This file adds what is specific to React: packages, where the state lives, the decisions the docs leave to you, and the checks.

Read one section at a time, as the map's "Reading the docs" shows. On `sessions.md`, `responses-create.md` and `memory-and-persistence.md`, the JavaScript code is under `**React (client) and Node.js (server)**`.

---

## Step 0: The agent

- **New agent:** follow agents-docs-map.md "Rules every client follows" for the agent folder (`getstream agents init`, replace the Acme template, `sync`, `test`). The quickstart's "Create an agent" and "Tool calling" steps build one.
- **An existing agent:** ask for its folder name, or list the app's agents with `getstream agents api ListAgentConfigs`. The app opens sessions with that name.
- **A support bot, help desk or RAG chat** is an agent with knowledge, skills and a guardrail (the map's "Start" rows), not a webhook bot answering in a Chat channel.
- **The developer has an LLM backend of their own** (Vercel AI SDK, LangChain, a webhook bot): build on Stream Agents, not on a channel the backend writes to. Map their pieces onto the agent: their model and provider -> `router-intro.md` / `llm.md` (or `self-hosting.md` for their own router), their backend code -> tools on a dispatch worker (`tool-calling-and-dispatch.md` "Your first tool"), an MCP server -> `connectors/mcp.md`, their documents -> knowledge. Say so before building.

## Step 1: Install

Run SKILL.md's "Setup" for the project (if no Stream credentials exist yet, use `getstream init --guest` and `getstream env` to provision a temporary app with $5 in Agents credit that the user can later reclaim with `getstream login --reclaim`) and its "Auth and users" for the token route, then install as the quickstart's "Agent Chat UI" step 1 shows: `npm install @stream-io/stream-agents @stream-io/stream-agents-react stream-chat use-sync-external-store`.

- Both Agents packages at 0.9.0 or later, on the same minor (the views' peer on the core is `~0.9.0`). The views need React 18+.
- `stream-chat` 9, or 10.0.2 and later. The views don't use `stream-chat-react`, so its major doesn't matter. An app already on `stream-chat` 9 or 10 keeps it (leave it out of the install); an older one is an upgrade, so ask first (chat-versions.md).
- Voice adds `@stream-io/video-client`. An app with `@stream-io/video-react-sdk` already has it through that package: don't install a second copy (`sessions.md` "Voice").
- Generative UI adds the packages `ui.md` "Show it in your app" lists per format.
- A browser tool's Zod `parameters` need a recent Zod 4 (the generative UI renderers ask for 4.2+), or pass a plain JSON Schema object (in the SDK source, not the docs: `tools.ts`).
- Import `@stream-io/stream-agents-react/styles.css` once, where the app starts (with OpenUI, `@openuidev/react-ui/components.css` too).

## Step 2: Build the screen

Connect directly to Stream's hosted Agents router using `@stream-io/stream-agents` and `useAgentSessionState(api.agent(name))` (do **not** bypass the client SDK by building a custom `/chat` HTTP proxy on your backend). For a default chat UI, render `<AgentSessionView state={state} />`, which already handles connecting, offline, errors and retry, streaming Markdown, reasoning, tool calls, approvals, Stop, photos and dictation. For custom designs or brand mockups, build your UI directly on `AgentSessionState` (`state.md` / `state.state`) rather than fighting prebuilt styles. The decisions the docs leave to you:

1. **One `Client` per app, signed in before any conversation.** Make it once, in a browser module, with `apiKey` and `apiSecret: ""`: without that, a `Client` evaluated where `STREAM_API_SECRET` is set, such as a Next.js server render, holds the app's secret (`auth.md` "Client side"). Call `setUser(id, tokenProvider)` from the sign-in flow with the app's own token route, and render conversations only once it resolves: a session opened before belongs to nobody and is let go. `clearUser()` (in the SDK source, not the docs: `client.ts`) on sign-out only, never in an effect cleanup.
2. **Hand over the app's own clients.** An app with a connected `StreamChat` or `StreamVideoClient` for that user passes them with `api.use({ chat, video })` before the first conversation opens (`sessions.md` "Voice"), or the SDK opens second connections. Disconnect them on sign-out too: the SDK refuses them until the next `setUser` (`auth.md` "Client side").
3. **The views run in the browser only.** In Next.js, load them from a `"use client"` component with `next/dynamic` and `ssr: false`, and keep pages and layouts as server components. The App Router takes `ssr: false` only inside a client component, so the `dynamic()` call goes in a small client file (confirm in the installed Next docs, as SKILL.md says).
4. **The state comes from `useAgentSessionState`**, which makes it in an effect and closes it on unmount, so Strict Mode leaves no session open. Never `AgentSessionState.create` in render, a `useState` initialiser or module scope (`state.md` "Tying the state to a screen's lifecycle"). Options other than the agent's name and `sessionId` are read once: build `tools` at module scope, and offer a tool that reads a component's state with `useTool(session, tool)` (`tool-calling-and-dispatch.md` "Client-side tools").
5. **Give the view a height.** `AgentSessionView`'s root is `height: 100%` (in the SDK source, not the docs: `styles/20-agents.css`), so its parent needs a definite height (`h-dvh`, or `flex-1 min-h-0` in a flex column), or the list grows with the page instead of scrolling. `MessageList` in a layout of your own sits in an element with the `str-agents` class and a height (`ui.md` "Option 3").
6. **Pick the customization level, lowest first** (`ui.md` "Customizing the UI"): `--str-agents__*` properties and `AgentStringsProvider` (`ui.md` "Theme"); one slot of `componentFactory`, declared outside the component; `MessageList` + `MessageComposer` in a layout of your own; a UI of your own on `state.state` only for a design the slots can't reach. Reply actions are off by default: a ChatGPT-style app passes `actions` and the `ReplyActions: AIReplyActionsView` slot (`ui.md` "Option 1"). Dark mode is the `str-agents__theme-dark` class on an ancestor, not `prefers-color-scheme` (in the SDK source, not the docs: `styles/00-tokens.css`): set it with the `dark` class shadcn or next-themes sets. Tell the developer which level you used and why.
7. **A list of conversations.** `state.md` has no React code for it. List with `agent.sessions.query` / `search` (`sessions.md` "Querying", "Searching"), skip rows with no `conversation_id` (incognito, nothing to open; `sessions.md` "Getting a session"), show each `title`, and read the list again when `isAnswering(status)` turns false: the router writes the title after the first answer (`sessions.md` "Title, description and review"). Then:
   - Open one with `useAgentSessionState(agent, { sessionId, closeOnDispose: false })`, in a component given a new `key` for each pick.
   - Start a new one with `{ startsImmediately: false, closeOnDispose: false }`: the session opens with the first question, so a new chat left empty adds nothing to the list.
   - When a new conversation gets its id (`session.id` in `state.state`), write it to the URL with `window.history.replaceState` and don't pass it back to that hook. The hook starts over when `sessionId` changes: it closes that conversation and starts another (`state.md` "Tying the state to a screen's lifecycle"). Read the id from the URL once per pick; a `router.push` to another route mounts another page and does the same.

### Browser tools, approvals and sign-ins

- Browser tools are a `Tools` registry passed as `useAgentSessionState(agent, { tools })`, with a `sessionId` too: the state hands them to `attach` (in the SDK source, not the docs: `agent-session-state.ts`), or a resumed conversation can't run them. Follow the map's rule on executors: no approval -> `executor: "client"` with a `displayTitle`; with an `approval` -> keep the default executor. Ask for the browser permission inside `run` and throw a readable error when it's denied (`tool-calling-and-dispatch.md` "Client-side tools").
- `AgentSessionView` shows approval and sign-in cards itself. For sign-ins to a connected service, give the state `signIn: popupSignIn()` and `session: { returnUrl }` on the app's own origin, a page that runs `completeConnectorSignIn()` in the browser (`connectors/each-user-account.md` "Connect in your app's chat"). In Vite it is a second HTML entry, as that section shows; in Next.js, a client route that calls it in an effect.

### Voice

- **Voice next to the chat:** add `@stream-io/video-client`, and switch the chat for `<VoiceView voice={VoiceState.forSession(state)} />` from a Talk button whose click calls `voice.start()`, with `onHangUp` returning to the chat, as the quickstart's "Agent Voice UI" does. Chat and call share one session and one transcript.
- **The transcript during the call:** `MessageList` on the same state, with no composer (`sessions.md` "Voice UI: transcript, captions and status").
- **A voice-only screen:** `VoiceState.create(() => VoiceSession.start(agent))`, made in an effect and closed in its cleanup (`ui.md` "Opening a voice-only session UI").
- Change the glow, wave, captions or controls with `visual`, `indicatorColors` and `viewFactory` (`ui.md` "Option 2").
- The agent says its `greeting` as it joins the call (`creating-an-agent.md` "agent.yaml"), and `start()` puts the agent on the call before the browser joins (in the SDK source, not the docs: `voice-state.ts`, `sessionOnCall` in `agent-session-live.ts`). If the first words are lost, leave `greeting` empty. `session.say()` is refused from a client (`sessions.md` "Interrupt"), so the page can't say it later.

### Generative UI

Follow `ui.md` "Show it in your app" (React) and "Describe the UI in agent.yaml". What it leaves to you:

- One `AIUIHost` per conversation, in a `useMemo` on the state, with the renderers and components made at module scope; pass it as `ui` to `AgentSessionView` (or `MessageList`). A host made on every render drops what the person typed into a form.
- The agent writes only the components `agent.yaml`'s `ui:` allows. Keep `ui/components.json` in step with the app's `defineAIUIComponent` names and parameters, and re-sync the agent when either changes.
- On a call, `VoiceView` shows no transcript: show the latest turn's UI beside it with `AIUIView` and a host of its own (`ui.md` "UI on a call").

## Gaps on React

The Agents docs have React code for most sections. A React app runs into these:

- `state.md` "Token generation and user lifecycle", "Querying sessions and showing a session list" and "Navigating to a specific session" have no React block: decisions 1, 2 and 7 above cover them, with `auth.md` "Client side" and `sessions.md` "Querying" and "Resume a session".
- `sessions.md` "Pagination" has no React block. Its `Node.js` block is the same package: use it, minus anything that needs the secret.
- `sessions.md` "When the connection drops" is Swift prose; its note says the JavaScript SDK reconnects by itself too, so add no reconnect logic.
- `createResponse` takes photos and a voice note, not a PDF, Word file or video (`responses-create.md` shows those for Go, Rust and cURL only, and `responses.ts` in the SDK source has no such option). Tell the developer; don't send the file into the channel.
- A connector call held by `require_approval` has no JavaScript call to answer it (`connectors/each-user-account.md`).
- No LaTeX block: math shows as the model wrote it (`ui.md` "`MessageList`, `AIMessageItem`, and `LatexBlock`").

When a section you need has no React block, read the SDK source (below) and say so.

## When the docs fall short

The installed package is the final word: its types in `node_modules/@stream-io/stream-agents/dist` and `node_modules/@stream-io/stream-agents-react/dist`, and its source in `GetStream/Agents` `sdks/js/src` and `sdks/react/src` at the tags `sdk-js-v<version>` and `sdk-react-v<version>`. The `react_assistant` sample (`examples/voice_agents/react_assistant`, Vite) shows a full app: a list of conversations kept in the URL, voice mode, sign-ins, browser tools and generative UI. Read it for how the parts fit; it runs against a local router with its own auth, so don't copy its `Client` settings or token code.

## Moving an app off the AI components

An app that shows its agent with `stream-chat-react/ai-components` (`AIConversation`, `AIConversationController`, `AIMessageComposer`, `isMessageAIGenerated`, `AIStateIndicator` for AI replies) or with `@stream-io/chat-react-ai`:

1. If the agent is the developer's own backend, move it to Stream Agents first (Step 0).
2. Replace the conversation, controller and composer with `useAgentSessionState` + `AgentSessionView`, and the approver and tool runner with the `tools` option.
3. In the same change, remove the ai-components imports and stylesheet, `@stream-io/chat-react-ai`, and `isMessageAIGenerated` on `<Chat>` and the main entry's `AIStateIndicator` where no Chat channel shows AI replies any more. Re-theme with `--str-agents__*` (`ui.md` "Theme").
4. Tell the developer what changed and which screens to check.

## Pitfalls

- The `agent:<session id>` channel shown with `stream-chat-react`'s `Channel` and `MessageList` has no streaming, steps or cards, and the agent never answers what is sent into it. Show it with `AgentSessionView`; ask with `state.createResponse`.
- Closing the state doesn't delete the session (in the SDK source, not the docs: `agent-session-live.ts`). Keep a new conversation from opening one with `startsImmediately: false`, or delete an unused one with `session.delete()` (`sessions.md` "Delete or close a session").

## Verify before stopping

- `package.json` has both Agents packages at 0.9.0 or later, on one minor, and no ai-components import or stylesheet, `@stream-io/chat-react-ai`, or `isMessageAIGenerated` / `AIStateIndicator` left for the agent. The developer was told which packages were added. No Stream secret or model key is in the client bundle (no `NEXT_PUBLIC_*` or `VITE_*` secret).
- A question streams in with its reasoning and tool calls; Stop ends it and keeps what was written; going offline (DevTools) shows the offline banner, and the conversation carries on when it's back.
- An approval card allows and declines; a browser tool runs once and its step shows its title; Connect opens the sign-in popup and the same reply goes on.
- A new conversation left without asking adds nothing to the list; one opened from the list, or from its URL after a reload, shows its history; a new conversation's first reply doesn't restart when its id goes into the URL; in development (Strict Mode), one conversation makes one session.
- Voice: Talk asks for the microphone, the glow follows who is talking, captions show, mute works, and hang-up returns to the chat with what was said in it.
- Generative UI: a reply shows its card in place of its text, and a tap asks the agent and gets an answer.
- The channel check in agents-docs-map.md matches what the screen shows, `getstream agents simulate <name>` passes, and `tsc --noEmit` passes (`next build` too in a Next.js app).
