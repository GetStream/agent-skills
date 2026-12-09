# Stream Agents - docs map for app work (every client)

Shared by the platform skills' stream-agents.md runbooks (stream-react, stream-react-native,
stream-swift, stream-android, stream-flutter). It maps what the user asks for to the Agents
docs page and section that answers it, shows how to read only your SDK's part of a page,
and lists the rules every client follows. The platform runbook adds the packages, the
wiring decisions and the gaps for its SDK.

Every AI feature in an app is built on Stream Agents: the agent, its models, knowledge,
tools and guardrail run on Stream, and the app shows the session with the Agents SDK's own
UI (`AgentSessionView` / `AgentSessionScreen`, built on `AgentSessionState`;
`AgentSessionController` in Flutter). Don't build an AI conversation with the Chat SDK's AI
components, the standalone AI packages, or a list of your own on top of a Chat channel.

## Reading the docs

The Agents docs are one doc set for every SDK. Each page has the code for every language.

- **CLI copy:** `d=$(getstream docs agents) && ls "$d"`. Pages are `$d/<page>.md`;
  `$d/INDEX.md` lists them. There are no per-SDK ids (`agents/swift` doesn't exist).
- **Web:** `https://getstream.io/agents/docs/<page>.md`, index
  `https://getstream.io/agents/docs/llms.txt`. The web index can list pages the CLI copy
  doesn't have yet. A `?client=` parameter doesn't filter the Markdown.
- **Labels:** each SDK's code and notes sit under a bold label line, such as
  `**Swift (client)**`, `**Swift only**` or `**Kotlin, React, React Native only**`, and code
  fences carry `label="Swift"`. Text without a label is for every SDK. The labels per
  platform: React `React`, React Native `React Native`, iOS `Swift`, Android `Kotlin`,
  Flutter `Dart` and `Flutter`. React Native shares the JavaScript core
  (`@stream-io/stream-agents`) with React: on the session pages (`sessions.md`,
  `responses-create.md`, `memory-and-persistence.md`) its code is under
  `**React (client) and Node.js (server)**`.
- **Read one section, not a whole page.** `ui.md` and `sessions.md` are over 100 KB. List
  the page's headings, then read the one section you need by its line numbers:

```bash
d=$(getstream docs agents)
grep -n '^#' "$d/ui.md"          # headings with line numbers
sed -n '18,137p' "$d/ui.md"      # one section ("Theme"): its heading up to the next one
```

  Inside a section, skip the blocks labeled for other SDKs.
- **When the docs and the SDK disagree, the installed SDK wins:** its types or source at the
  resolved version. The SDKs live in `GetStream/Agents` under `sdks/` (`swift`, `kotlin`,
  `dart`, `js`, `react`, `react-native`). Say when something came from the source rather
  than the docs.
- **Sample apps** are in `GetStream/Agents` `examples/voice_agents/` (`react_assistant`,
  `react_native_assistant`, `swift_assistant`, `android_default`, `android_assistant`,
  `flutter_assistant`). Read them for how the parts fit; build on Stream's hosted router as
  the quickstart does, and don't copy their tokens, hosts or router settings.
- **Report docs gaps:** `getstream docs --feedback "<what you looked for, where, what was wrong>"`.

## Map: what the user asks -> where it is

Page names are relative to the doc set; sections are headings in that page. Read the
section with your SDK's labels. A row whose section has no block for your SDK is a gap: the
platform runbook says what to do.

### Start

| The user asks for | Page: section |
|---|---|
| An AI assistant, ChatGPT-style app, chatbot, copilot, support bot, "add an agent to my app" | `quickstart.md`: "Create an agent", "Tool calling", "Agent Chat UI" |
| A voice agent, "talk to the assistant", a voice mode next to the chat | `quickstart.md`: "Agent Voice UI"; `ui.md`: "Opening a voice-only session UI" |
| The agent's instructions, persona, model per agent, `agent.yaml` keys | `creating-an-agent.md`: "Text agent", "Voice agent", "agent.yaml" |
| Answers from the user's docs, FAQ, URLs, PDFs (RAG, knowledge base) | `knowledge-and-skills.md`: "Knowledge", "Adding URLs to knowledge", "Large documents, PDFs and OCR" |
| A procedure the agent follows (refunds, booking), scripts it runs | `knowledge-and-skills.md`: "Skills", "Executing scripts"; `harness-and-sandbox.md` |
| Keep it on topic, refuse abuse, jailbreaks | `guardrails.md` |
| Test the agent, evals, regression conversations | `simulations-and-evals.md`: "Simulations in the agent folder", "Run a simulation" |
| Which model (Claude, GPT, Gemini, open models), fallbacks, its own model | `router-intro.md`: "Predefined routes"; `llm.md`; `open-models-finetuning.md`; `self-hosting.md` |

### The conversation screen

| The user asks for | Page: section |
|---|---|
| The drop-in chat screen and its parameters | `ui.md`: "`AgentSessionScreen`" |
| Streaming Markdown, code, LaTeX, citation chips, reply actions (copy, rate, regenerate) | `ui.md`: "`MessageList`, `AIMessageItem`, and `LatexBlock`" |
| The composer, Send / Stop, photo picker, dictation, starter prompts | `ui.md`: "`MessageComposer` and `Suggestions`" |
| Show the agent's reasoning and tool calls, a thinking indicator | `ui.md`: "`ToolCallsPanel`"; `state.md`: "`ThinkingStatus`", "`ToolCall`"; `tool-calling-and-dispatch.md`: "Show tool calls on the reply", "Tool title Updates" |
| Stop generating | `ui.md`: "`MessageComposer` and `Suggestions`"; `sessions.md`: "Interrupt" |
| Connecting, offline, errors and retry | `ui.md`: "`SessionErrorState` and `OfflineBanner`"; `state.md`: "`SessionConnectionState`"; `sessions.md`: "When the connection drops" |
| Colors, fonts, corner radii, dark mode, localized labels | `ui.md`: "Theme" |
| Replace one part: header, empty state, bubbles, composer, sign-in card | `ui.md`: "Option 1: Override `AgentSessionComponentFactory` on `AgentSessionScreen`" |
| Lay out the list and composer in a screen of your own | `ui.md`: "Option 3: Compose `MessageList` and `MessageComposer` directly" |
| Match a design, a screenshot or a Figma file; a fully custom agent UI | `state.md`: "`AgentSessionState`", "`AIMessage` and `MessagePart`", "`ToolCall`", "OAuth and Tool Approval" |
| Previews and UI tests with fake state | `state.md`: "Previews and tests" |

### Conversations and history

| The user asks for | Page: section |
|---|---|
| Where the state lives, closing the session when the screen goes away | `state.md`: "Tying the state to a screen's lifecycle" |
| A list of past conversations, a sidebar, search, pinning | `state.md`: "Querying sessions and showing a session list"; `sessions.md`: "Querying", "Searching", "Pinning a session", "Pagination" |
| Open a conversation by id, deep link, "continue where I left off" | `state.md`: "Navigating to a specific session"; `sessions.md`: "Resume a session" |
| Rename, title, delete or close a conversation | `sessions.md`: "Title, description and review", "Delete or close a session" |
| Regenerate a reply, edit a question, go back | `responses-create.md`: "Regenerate and edit", "Rewind" |
| Branch a conversation | `sessions.md`: "Fork" |
| A private chat that isn't saved | `memory-and-persistence.md`: "Incognito", "Show an incognito chat" |
| The agent remembers the user, "forget me" | `memory-and-persistence.md`: "Authenticated user", "Forgetting" |
| The same memory across the app chat, SMS and WhatsApp | `omni-channel.md`; `connectors/channels.md` |

### Asking

| The user asks for | Page: section |
|---|---|
| Send a photo or a camera picture with a question | `responses-create.md`: "Send an image" |
| A voice note, a PDF or Word file, a video clip | `responses-create.md`: "Send a voice note", "Send a PDF or Word document", "Send a video" |
| Shorter answers, more or less reasoning | `responses-create.md`: "Set the length and reasoning" |
| Read the conversation from code | `responses-create.md`: "Reading responses and history" |
| The agent draws pictures | `image-generation.md` |

### Tools, approvals and sign-ins

| The user asks for | Page: section |
|---|---|
| The agent does something on the device: location, calendar, contacts, open a screen | `tool-calling-and-dispatch.md`: "Client-side tools" |
| Ask the person before a tool runs (approval card) | `tool-calling-and-dispatch.md`: "Client-side tools"; `state.md`: "OAuth and Tool Approval"; `ui.md`: "`ToolApprovalCard` and `ToolAuthorizationCard`" |
| The agent calls the app's backend, API or database | `tool-calling-and-dispatch.md`: "Your first tool", "Where tools run"; `connectors/http.md` |
| An MCP server | `connectors/mcp.md` |
| GitHub, Linear, Google, Slack and other services; the user signs in to their own account | `connectors.md`; `connectors/catalog.md`; `connectors/each-user-account.md`: "Connect in your app's chat"; `connectors/sign-in.md` |
| One account the whole app shares | `connectors/shared-account.md` |
| Run code, a sandbox | `harness-and-sandbox.md`: "Sandbox"; `connectors/sandbox.md` |

### Voice, camera and phone

| The user asks for | Page: section |
|---|---|
| A mic button that switches the chat into a call | `quickstart.md`: "Agent Voice UI" |
| A voice-only screen | `ui.md`: "Opening a voice-only session UI" |
| The glow or wave, captions, mute and hang up, custom call controls | `ui.md`: "`VoiceScreen` and voice primitives", "Option 2: Customize `VoiceScreen` visuals and controls"; `state.md`: "`VoiceState`, `CallConnectionState`, and `VoiceCaption`" |
| What was said on the call, the agent's status | `sessions.md`: "Voice", "Voice UI: transcript, captions and status" |
| The agent sees the camera | `video.md`: "Give the agent eyes", "Share the camera from your app" |
| Voices and speech models | `creating-an-agent.md`: "Voice agent"; the web index's STT and TTS pages |
| A phone number, inbound or outbound calls, transfer to a person | `telephony/` pages |

### Generative UI

| The user asks for | Page: section |
|---|---|
| Replies with cards, forms, maps, charts; A2UI; OpenUI | `ui.md`: "How the agent writes UI", "Show it in your app" |
| Tell the agent which components it may use | `ui.md`: "Describe the UI in agent.yaml" |
| The app's own components inside replies | `ui.md`: "Show it in your app" |
| UI that builds up while it streams | `ui.md`: "Show it as it streams" |
| UI during a voice call | `ui.md`: "UI on a call" |
| A tap or a form in the reply goes back to the agent | `ui.md`: "What the person does"; `responses-create.md`: "Send what the person did in a reply's UI" |
| No UI in one session | `ui.md`: "Turn UI off for one session" |
| A complete example | `ui.md`: "Generative UI examples" |

### Users and production

| The user asks for | Page: section |
|---|---|
| Sign the user in, a token endpoint, sign out | `auth.md`: "Client side", "Generating a token"; `state.md`: "Token generation and user lifecycle" |
| No login, guests | `auth.md`: "Guests" |
| Spend limits per user, key or team | `spend-limits.md` |
| Monitoring, metrics, reviewing sessions | `agent-monitoring.md` |
| HIPAA, data residency, keeping data out of model vendors | `hipaa.md`; `sovereign-ai.md` |
| An error code from the API | `api/errors.md` |

## Rules every client follows

- **The agent folder is the agent.** `getstream agents init <name> --template text` (or
  `voice`) writes an example agent for "Acme Corp": replace its `agent.yaml` description,
  `instructions.md`, `guardrail.md`, `knowledge/`, skills and simulations before the first
  sync. `getstream status` shows which app a sync goes to; `getstream agents credit` shows
  the balance and claims the trial. `getstream agents sync <name>`, then
  `getstream agents test <name>` and `getstream agents simulate <name>`.
- **No model key or Stream secret in the app.** The app holds the API key and a user token
  that the developer's backend mints (`auth.md`). One token signs the user in to Agents,
  Chat and Video. For development, `getstream token <user_id> --ttl 2h`. If the project has
  no credentials yet, `getstream init --guest` provisions a temporary guest organization and
  app with $5 in Agents credit (no login required), and `getstream env` writes the API key
  (and secret on server targets); the user can adopt the app later with
  `getstream login --reclaim`.
- **Go server SDK (`github.com/GetStream/Vision-Agents/sdks/go`):** packages are
  `sdks/go/agents`, `sdks/go/client`, `sdks/go/stream`, `sdks/go/tools`, and
  `sdks/go/acceleration` (generated API types live directly under `sdks/go/acceleration`,
  not `generated/acceleration`). Every tool registered with `tools.Register` (whether passed
  in `SessionOptions.Tools` or hosted by a dispatch worker) must also be declared in a
  `tools:` group in `agent.yaml` (e.g. `tools: [{name: orders, tools: [get_order_status], loading: full}]`)
  and synced before opening a session. Set `Incognito: true` on `SessionOptions` for
  stateless server turns that should not persist history. When reading a complete reply from
  `session.Events()`, prefer `event.Text` on the final `responded` event (`!event.PendingWork`)
  or `turn.Items.All(ctx)` over concatenating every `response_delta` across tool rounds.
- **Ask the session, never the channel.** The conversation is kept in an `agent` Chat
  channel, but the agent doesn't answer a message sent to it. The composer, a tap in a
  reply's UI and the app's own code all ask through the session state (`createResponse`).
- **Where tools run** (`tool-calling-and-dispatch.md`): tools the app passes when it opens
  the session run in the app, over the session's socket. Tools on `agent.tools` run where a
  dispatch worker hosts them. Connectors and MCP servers run on Stream. In a typed chat,
  only the app's own tools ask the person first; a tool the server hosts asks only on a
  voice call. Validate what a tool receives: the arguments are model output.
- **Not every tool call shows on the reply** (`tool-calling-and-dispatch.md` "Show tool
  calls on the reply"). A call has a step only when it asks first, runs with the client
  executor, is named in the agent config's `visible_tools`, or is held by the router for an
  approval or a sign-in. So: a device tool without an approval gets the client executor and
  a display title; a device tool with an approval keeps the default executor (with the
  client one, its question never shows and the call runs until its timeout, 30 seconds by
  default); a server or connector tool the person should see is named in `visible_tools`,
  which has no `agent.yaml` key and is set after the first sync with
  `getstream agents api PatchAgentConfig`, as that section shows.
- **One session state per conversation**, owned by the screen's state holder, closed or
  detached when the screen goes away (`state.md` "Tying the state to a screen's
  lifecycle"). A conversation the user comes back to keeps running (`closeOnDispose`
  false), and opens again by id.
- **No composer while voice is on.** A typed turn on a call is not marked finished, so the
  next question is refused (`sessions.md` "Voice UI: transcript, captions and status").
  Switch the chat screen for the call screen, as the quickstart does.
- **Generative UI needs both sides:** the agent is told which components it may write
  (`ui.md` "Describe the UI in agent.yaml"), and the app passes a UI host with the matching
  renderers to the view. Without the first, replies are prose; without the second, they
  fall back to their text.
- **Connect clients directly to Stream Agents, and use `state.md` for custom designs.**
  Follow this order:
  1. Set up and sync the agent folder (`getstream agents init`, `sync`, `test`), host any
     server tools with `RunDispatch`, and expose a user-token endpoint on your backend
     (`auth.md`).
  2. Connect each client app directly to Stream's hosted Agents router with the client SDK
     (`@stream-io/stream-agents`, `StreamAgentsCore`, etc.), authenticating via your
     backend's token route (`setUser`). Do **not** bypass the client SDKs by building a
     custom `/chat` HTTP proxy on your backend.
  3. Choose the UI layer that fits the design: use `AgentSessionView` / `AgentSessionScreen`
     (`ui.md`) for a default or lightly themed chat UI, or build custom designs directly on
     `AgentSessionState` (`state.md` "`AgentSessionState`", "`AIMessage` and `MessagePart`",
     "`ToolCall`") so you own the layout and styling cleanly without fighting prebuilt styles.
     Tell the developer which layer you used and why.

## Check the conversation

The session's conversation is the Chat channel `agent:<session id>`. When the UI shows
nothing, or not what was expected, read it before debugging app code:

```bash
getstream api QueryChannels --request '{"filter_conditions":{"cid":"agent:<session-id>"},"message_limit":20}' \
  --jq '.channels[0].messages[] | {user: .user.id, text: (.text // "" | .[0:60]), attachments: [.attachments[]?.type], ui: ((.custom.ai_ui // .ai_ui) | if . then {format, status} else null end)}'
```

Questions show as the person's messages and replies as the agent's. A tool call with a step
shows as an `ai_tool_call` attachment, and a reply's generative UI as `ai_ui` (`ui.md`
"What reaches Stream Chat"). A reply missing there is a router or agent problem to report
(or `getstream agents test` it), not app code to add.
