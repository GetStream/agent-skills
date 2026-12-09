# Stream React Native - AI assistants and agents (Stream Agents)

Run this when the React Native or Expo request involves an **LLM or AI agent**: a ChatGPT-style app, an AI assistant, support bot, help desk or copilot, streaming answers, a thinking indicator, "stop generating", the agent's reasoning and tool calls, asking the person before a tool runs, tools that run on the phone, signing in to a connected service, replies that are interactive UI (generative UI, A2UI), a list of past conversations, or a **voice mode** ("talk to the assistant").

Every one of these is built on **Stream Agents**: the agent runs on Stream, and the app shows it with `@stream-io/stream-agents` (the client and `AgentSessionState`) and `@stream-io/stream-agents-react-native` (the views). Don't use `stream-chat-react-native/ai-components`, `stream-chat-expo/ai-components`, the deprecated `@stream-io/chat-react-native-ai`, or a Chat `<Channel>` / message list of your own on the agent's channel for an AI conversation.

This file is a router, not a copy of the docs. **Read stream skill's agents-docs-map.md first**: it maps each request to the Agents docs page and section, shows how to read one section and its `React Native` blocks, and lists the rules every client follows. Read the pages from the local copy, `d=$(getstream docs agents)`, as SKILL.md reads every product's docs. This file adds what is specific to React Native: packages per lane, who owns the state, the decisions the docs leave to you, the sections that have no `React Native` block, and the checks.

---

## Step 0: The agent

- **New agent:** follow agents-docs-map.md "Rules every client follows" for the agent folder (`getstream agents init`, replace the Acme template, `sync`, `test`). The quickstart's "Create an agent" and "Tool calling" steps build one.
- **An existing agent:** ask for its folder name, or list the app's agents with `getstream agents api ListAgentConfigs`. The app opens sessions with that name.
- **A support bot or help desk** is an agent with knowledge (the user's docs, FAQ, URLs), skills for its procedures and a guardrail (`knowledge-and-skills.md` "Knowledge", "Skills"; `guardrails.md`), not a webhook bot answering in a Chat channel.
- **The developer has an LLM backend of their own** (Vercel AI SDK, LangChain, a webhook bot): build on Stream Agents, not on a channel the backend writes to. Map their pieces onto the agent: their model and provider to `router-intro.md` / `llm.md` (or `self-hosting.md` for their own router), their backend code to tools on a dispatch worker (`tool-calling-and-dispatch.md` "Your first tool"), an MCP server to `connectors/mcp.md`, their documents to knowledge. Say so before building.

## Step 1: Install

Read the quickstart's "Agent Chat UI" step 1 (its `React Native` blocks), then install for the app's lane (SKILL.md Setup says how to tell them apart):

- **Both lanes:** `@stream-io/stream-agents` and `@stream-io/stream-agents-react-native` at the same minor (0.9.0 or later; the views' peer range on the core is `~0.9.0` for 0.9.0), `stream-chat`, `use-sync-external-store`, `react-native-reanimated`, `react-native-worklets`, `react-native-gesture-handler`, `react-native-keyboard-controller`, `react-native-safe-area-context`, `react-native-svg`. The views need React 19 and React Native 0.80 or newer.
- **Expo:** `npx expo install` them with `expo-image-picker` (the composer's photos) and `expo-clipboard` (copying a reply). A development build only, never Expo Go: the package has native code. Check that `app.json` `plugins` lists `@stream-io/stream-agents-react-native`; it builds dictation in and takes the iOS texts (`dictationMicrophoneUsageDescription`, `dictationSpeechRecognitionUsageDescription`), as "Agent Voice UI" shows. The camera and photo texts come from the `expo-image-picker` plugin.
- **RN CLI:** `npm install` them with `react-native-image-picker` and `@react-native-clipboard/clipboard`. `react-native-worklets/plugin` goes last in `babel.config.js`. Dictation: `$StreamAgentsEnableDictation = true` above `use_native_modules!` in `ios/Podfile`, `NSMicrophoneUsageDescription`, `NSSpeechRecognitionUsageDescription` and `NSCameraUsageDescription` in `Info.plist`, `RECORD_AUDIO` and `CAMERA` in `AndroidManifest.xml`. Without the iOS texts the app ends the first time the mic or camera row is tapped. Then `pod install`.
- **Optional, decided before the first native build** (SKILL.md Setup): charts in replies need `@shopify/react-native-skia` and `victory-native` **42** (43 adds a second Skia and crashes); the voice glow needs Skia; generative UI needs `@a2ui/web_core` ~0.15 (below). Leave the photo picker or clipboard out and the composer silently offers no photos or no copy.
- **An app already on `stream-chat` 9** (such as one on `stream-chat-expo` 9) keeps it: leave `stream-chat` out of the install. The views run on 9 and 10. Don't bump an installed Stream major.
- Check the installed peers against the package's floors (`npm view @stream-io/stream-agents-react-native@<version> peerDependencies`): an older Expo SDK can pin `react-native-keyboard-controller` or `react-native-safe-area-context` below them. SKILL.md Setup's Reanimated / worklets rules still apply.
- No `crypto.randomUUID` polyfill: the SDK makes its own ids on Hermes (`randomUUID` in `sdks/js/src/responses.ts`, in the SDK source, not the docs). One added for the old guidance can go.

## Step 2: Build the screen

Start from the quickstart's "Agent Chat UI" step 4: `useAgentSessionState(client.agent(name))` and `AgentSessionView`. It already handles connecting, errors and retry, streaming Markdown, reasoning, tool calls, approval and sign-in cards, Stop, photos and dictation. Then add what was asked, each from its row in agents-docs-map.md. The decisions the docs leave to you:

1. **One `Client` per app.** Step 3 of the quickstart has only a `React` block for `src/session.ts`: take the React Native one from `auth.md` "Client side" (`new Client({ apiKey })`, `setUser(id, tokenProvider)` with SKILL.md's token route). Render the conversation only once `setUser` resolved, and call `clearUser()` on sign-out (`auth.md`). An app that already has a `StreamChat` (from `useCreateChatClient` or its own) hands it over with `client.use({ chat })` (`sessions.md`, the page's opening `session.chat()` note), or the SDK opens a second connection as the same user. Guests: `auth.md` "Guests".
2. **Own the state with the hook.** `useAgentSessionState` makes the state in an effect and closes it on unmount, so Strict Mode leaves no session open (`state.md` "Tying the state to a screen's lifecycle"). Never `AgentSessionState.create` in render, `useMemo` or a `useState` initialiser. It makes a new conversation only when the agent's name or `sessionId` changes; `tools`, `signIn`, `session` and `closeOnDispose` are read once. To start over (another user, a second "new conversation"), give the component a new React `key`.
3. **Keep or end.** By default unmounting ends the session: right for a one-off. A conversation the person comes back to gets `closeOnDispose: false` and is opened again with `sessionId` (quickstart "Agent Chat UI"). A voice mode or anything else that shares the conversation reads the state from the component above both.
4. **Providers and insets.** `GestureHandlerRootView` > `SafeAreaProvider` > `KeyboardProvider` at the root, above the navigator. The views pad no safe area: wrap the screen in `react-native-safe-area-context`'s `SafeAreaView` (`edges={["bottom"]}` under a header), or pad with `useSafeAreaInsets()` where that `SafeAreaView` misbehaves (SKILL.md). Above a tab bar, pass the bar's height as `keyboardOffset` to `MessageList` and `MessageComposer` through `componentFactory`, declared outside the component (quickstart). On Expo Router SDK 56+, don't install `@react-navigation/bottom-tabs` for the height (SKILL.md Setup): take it from what the installed `expo-router` exports, as SKILL.md does for the header height.
5. **Pick the customization level, lowest first** (`ui.md` "Customizing the UI"): `AgentThemeProvider` for the palette and parts, `AgentStringsProvider` for labels (`ui.md` "Theme"); one slot of `componentFactory` (`ui.md` "Option 1": `TopBar`, `EmptyView`, `UserMessage`, `AssistantMessage`, `MessageComposer`, ...; reply actions are hidden until `ReplyActions: AIReplyActionsView`); `MessageList` + `MessageComposer` sharing one `MessageComposerState` in a layout of your own (`ui.md` "Option 3"); a UI of your own on the state (`state.md` "`AgentSessionState`") only for a design the slots can't reach. The views don't read the Chat SDK's theme: a dark mode or brand goes into `AgentThemeProvider` too. Tell the developer which level you used and why.
6. **A list of conversations.** No React Native code for it (see Gaps). Query after `setUser` with `client.agent(name).sessions.query()` / `search()` / `pin()` and show the rows in a `FlatList` of your own; keep only sessions with a `conversation_id` (an incognito one has no history to show), as the sample's `screens/MenuDrawer.tsx` does. Open one with `useAgentSessionState(agent, { sessionId, closeOnDispose: false })`. For "new conversation", pass `startsImmediately: false` (`state.md` "`AgentSessionState`" table): the session opens with the first question, so a screen opened and left, or Strict Mode's second mount, adds no empty conversation. Read a new conversation's id from `state.state.getLatestValue().session?.id` for the list, but don't feed it back as the same screen's `sessionId`: the hook would close it and attach again.
7. **Pass `timezone`** in `session` (`Intl.DateTimeFormat().resolvedOptions().timeZone`) when the agent should know the person's local time: the JavaScript SDK detects it only in a browser (`sessions.md` "Creating or updating a session").

### Tools on the phone, approvals and sign-ins

- Device tools are a `Tools` from `@stream-io/stream-agents`, passed as the hook's `tools`. The state declares them on a new session and on one opened by `sessionId` (`AgentSessionState.create` in `sdks/js/src/agent-session-state.ts`, in the SDK source, not the docs). Follow agents-docs-map.md's executor rule: no approval -> `executor: "client"` with a `displayTitle`; with an `approval` -> keep the default executor. Ask for the OS permission inside `run` and throw a readable error when it's denied (`tool-calling-and-dispatch.md` "Client-side tools").
- `parameters` takes a Zod 4 schema, as the docs' example does (install `zod`), or a plain JSON Schema object, as the sample's `agent/deviceTools.ts` does. A tool that needs a screen's live state goes through `useTool(session, tool)` from `@stream-io/stream-agents/react` (same section), since the hook reads `tools` once.
- `AgentSessionView` shows approval cards itself. A UI of your own answers with `state.decideTool(call.id, allowed)` (`state.md` "OAuth and Tool Approval"), never `session.decide`: that answers only questions asked on the same socket and silently does nothing after a restart, while `decideTool` reads the call from the loaded messages (`connectors/each-user-account.md` "Connect in your app's chat").
- Sign-ins to a connected service: create the state with `signIn: authSessionSignIn({ callbackScheme })` and `session: { returnUrl }` on the app's own scheme in reverse-domain form (`com.example.app:/connected`), as "Connect in your app's chat" shows. Declare that scheme (`scheme` in `app.json`; on RN CLI an intent filter on the main activity): on Android, without an Auth Tab the sign-in comes back as an intent on it (`StreamAgentsAgentController.kt`, in the SDK source, not the docs). With Expo Router, return `null` from `redirectSystemPath` in `app/+native-intent.tsx` for that path, or the app navigates to a page that doesn't exist.

### Voice

- **A real-time call with the agent isn't documented for React Native** (quickstart "Agent Voice UI"). Build the docs' voice mode on the same conversation and tell the developer it isn't a call: dictation listens, `state.createResponse` asks, `expo-speech` reads the reply aloud, and `VoiceGlow` from `@stream-io/stream-agents-react-native/voice` (needs Skia) shows listening, thinking or speaking; `VoiceWave` follows `useDictationAudioLevel()`. Don't build a call on the Video SDK unless the developer asks for it after hearing that.
- Keep the docs' details: voice mode's `useDictation` gets a `source` of its own so the composer underneath ignores it, Markdown is stripped before speaking, and `Speech.speak` keeps `useApplicationAudioSession: false`.
- The way in is a button next to the composer: the composer's `TrailingComposerView` slot (`composerFactory` on `MessageComposer`: documented for React in `ui.md` "`MessageComposer` and `Suggestions`", the same in the React Native source), as the sample's voice mode does, or one in the header.
- `expo-speech` is an Expo module: an RN CLI app adds Expo modules or another text-to-speech library; say which.

### Generative UI

Follow `ui.md` "Show it in your app" and "What the person does" (`React Native` blocks). What they leave to you:

- React Native renders **A2UI only**: there is no OpenUI renderer. The agent's `ui:` in `agent.yaml` names A2UI (`ui.md` "Describe the UI in agent.yaml"), or its `instructions.md` gets the instructions `ui.capabilities()` / `a2uiInstructions` print (`ui.md` "How the agent writes UI").
- `@a2ui/web_core` needs `@babel/plugin-transform-export-namespace-from`. That is the one case an Expo app needs a `babel.config.js`: copy the docs' file as it is (`babel-preset-expo`, the plugin, `react-native-worklets/plugin` last); SKILL.md Setup's "no `babel.config.js`" rule is for an app that needs no plugin.
- Make the `AIUIHost` in the component that shows the conversation, keyed per conversation: its `send` is fixed when it is made (`AIUIHost.ts`, in the SDK source, not the docs), so a host kept across conversations asks the old one. Keep it for as long as the conversation shows, so a form keeps what was typed.
- The agent writes only the components `agent.yaml`'s `ui:` allows. Keep that list and the app's `defineAIUIComponent`s in step, and sync the agent when it changes.

## Gaps on React Native

These sections have no `React Native` block. Say so to the developer, use what is named here, and report each with `getstream docs --feedback`:

- `quickstart.md` "Agent Chat UI" step 3 (`src/session.ts` is `React` only): `auth.md` "Client side".
- `ui.md` component sections ("`AgentSessionScreen`", "`MessageComposer` and `Suggestions`", "`SessionErrorState` and `OfflineBanner`" and the rest): props are in the package's `README.md` and types. In the SDK source (not the docs), `AgentSessionView` takes `state`, `ui`, `suggestions`, `showToolCalls`, `actions`, `markdown`, `componentFactory`, `style`.
- `state.md` "Token generation and user lifecycle", "Querying sessions and showing a session list", "Navigating to a specific session" (Swift and Kotlin only): decisions 1 and 6. The JavaScript calls are in `sessions.md` "Querying", "Searching", "Pinning a session", "Resume a session", under `React (client) and Node.js (server)`: the JavaScript core is the same on React Native.
- `ui.md` "Opening a voice-only session UI", "`VoiceScreen` and voice primitives", "Option 2": no call screen on React Native; use voice mode above.
- `sessions.md` "When the connection drops" is Swift only; see Pitfalls. "Connect from your app" (`connectors/each-user-account.md`) is web only: sign-ins happen in the chat card.

## When the docs fall short

The installed package is the final word: `node_modules/@stream-io/stream-agents-react-native/README.md` (props, slots, native parts, and a table naming each Chat AI component's replacement) and its `src/` (it ships its TypeScript source), and `node_modules/@stream-io/stream-agents/dist/*.d.ts`. Or `GetStream/Agents` at the tags `sdk-react-native-v<version>` and `sdk-js-v<version>`: `sdks/react-native/src`, `sdks/js/src`. The `react_native_assistant` sample (`examples/voice_agents/react_native_assistant`) is an Expo Router app with a drawer of conversations, new conversations opened by their first question, device tools, sign-ins, A2UI and voice mode. Read it for how the parts fit; it uses `stream-chat-expo` only for its shell, which the views don't need. Say when something came from the source or the sample rather than the docs.

## Moving an app off the AI components

An app that shows its agent with `stream-chat-react-native/ai-components` or `stream-chat-expo/ai-components` (`AIConversation`, `AIConversationController`, the AI composer, `isMessageAIGenerated`, `createAuthSessionAuthorizer`), with `@stream-io/chat-react-native-ai`, or with the older Agents guidance (a transport feeding `AIConversationController` from `session.chat()`, `createFromStreamMessage`, `LiveReasoning`):

1. If the agent is the developer's own backend or a bot user writing into a channel, move it to Stream Agents first (Step 0).
2. Replace the conversation, controller and transport with `useAgentSessionState` + `AgentSessionView`; approvals, sign-ins (`authSessionSignIn`) and device tools with what Step 2 describes.
3. Remove the `ai-components` imports and uninstall `@stream-io/chat-react-native-ai` in the same change. Drop `isMessageAIGenerated` from `<Chat>` if nothing else uses it. Re-theme with `AgentThemeProvider`: the AI components' theme doesn't carry over.
4. Rebuild native (`pod install`, or a new development build), and tell the developer what changed and which screens to check.

## Pitfalls

- A question sent into the session's channel (`channel.sendMessage`, the Chat SDK's `MessageComposer` on the `agent` channel) is never answered: ask through `state.createResponse`, which the composer and the UI host already do.
- Don't add `AppState` reconnect logic. The JavaScript SDK redials a dropped socket by itself for 5 minutes, and after that the next question or `state.retry()` opens the session again (the reconnecting is in the `sessions.md` "When the connection drops" note; the 5 minutes and the reopening are in `sdks/js/src/reconnect.ts` and `agent-chat.ts`, in the SDK source, not the docs). Its early wake-ups are browser `online` / `visibilitychange` events, so on React Native expect a wait of up to 30 seconds after the app comes back, and don't promise an offline banner mid-conversation: check it on the device.
- A new conversation's session that was opened but never got a question to the router (its first question failed, or something called `open()`) stays listed as empty: the state closes or detaches it, never deletes it (`release` in `sdks/js/src/agent-session-live.ts`, in the SDK source, not the docs). Delete it with `session.delete()` when that screen goes, as the sample's `agent/conversation.ts` does.
- A token backend on the developer's machine: the iOS simulator reaches `localhost`, the Android emulator `10.0.2.2`, a device the machine's LAN IP (quickstart "Agent Chat UI" step 2, under `Node.js`). Keep the URL in config.
- Links in a reply open only when they are web or email links (`markdown.onLink`, `ui.md` "Option 1"; the UI host's `open`): the agent wrote them. Keep that default.

## Verify before stopping

On a native build (simulator-verification.md):

- `package.json` has `@stream-io/stream-agents` and `@stream-io/stream-agents-react-native` at the same minor, 0.9.0 or later, nothing imports `ai-components` or `@stream-io/chat-react-native-ai`, and the config plugin (Expo) or Podfile flag (RN CLI) is in place. The developer was told which packages were added.
- A question streams in with its reasoning and tool calls; Stop ends it and keeps what was written.
- After a minute in the background, and after airplane mode on and off, the next question is answered.
- An approval card allows and declines; a device tool runs once and its step shows its title; a sign-in opens the system sheet and returns to the same conversation and screen.
- Leaving a conversation and opening it from the list shows its history; a new conversation opened and left adds nothing to the list.
- Dictation fills the composer; voice mode's glow follows listening, thinking and speaking, the reply is read aloud, and hang-up returns to the chat with the exchange in it.
- Generative UI: a reply shows its card in place of its text, and a tap asks the agent and gets an answer.
- No Stream secret or model key is in the bundle, `app.json` or native config.
- `getstream agents simulate <name>` passes, `tsc --noEmit` passes (run as SKILL.md Verify says), and the channel check in agents-docs-map.md matches what the screen shows.
