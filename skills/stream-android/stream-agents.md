# Stream Android - AI assistants and agents (Stream Agents)

Use this runbook when the Android request involves an **LLM or AI agent**: a ChatGPT-style app, an AI assistant, support bot or copilot, streaming answers, a thinking indicator, "stop generating", the agent's reasoning and tool calls, asking the person before a tool runs, tools that run on the phone, signing in to a connected service, replies that are interactive UI (generative UI, A2UI, OpenUI), a list of past conversations, dictating a question, or a **voice agent**.

Every one of these is built on **Stream Agents**: the agent runs on Stream, and the app shows it with the Agents SDK's Compose UI (`io.getstream:stream-agents-android-ui`, plus `-voice`, `-a2ui`, `-openui`). Don't use `stream-chat-android-ai-compose`, `-ai-a2ui`, `-ai-openui`, `-ai-ondevice` or the removed `-ai-assistant`, don't wire `ai_indicator.*` events or a `ChatComponentFactory` AI bubble, and don't build a list of your own on a Chat channel for an AI conversation.

Like the rest of this skill, this file is a router, not a copy of the docs. **Read stream skill's agents-docs-map.md first**: it maps each request to the Agents docs page and section, shows how to read only the `Kotlin` blocks of a page, and lists the rules every client follows. This file adds what is specific to Android: artifacts and Gradle, where the state lives, the decisions the docs leave to you, and the checks. It is the integration step of Track A or B in [`SKILL.md`](SKILL.md).

The Agents docs are their own doc set: manifest `https://getstream.io/agents/docs/llms.txt`, pages `https://getstream.io/agents/docs/<page>.md`, and a local copy from `getstream docs agents`. Use them as one more manifest under [`references/DOCS.md`](references/DOCS.md)'s lookup rules. One page covers every SDK, so cut the section you need with the `Kotlin` label (agents-docs-map.md "Reading the docs") rather than reading whole pages.

---

## Step 0: The agent

- **New agent:** follow agents-docs-map.md "Rules every client follows" for the agent folder (`getstream agents init`, replace the Acme template, `sync`, `test`). The docs' quickstart "Create an agent" and "Tool calling" steps build one.
- **An existing agent:** ask for its folder name, or list the app's agents with `getstream agents api ListAgentConfigs`. The app opens sessions with that name.
- **The developer has an LLM backend of their own** (Vercel AI SDK, LangChain, a webhook bot): the skill builds on Stream Agents, not on a channel the backend writes to. Map their pieces onto the agent: their model and provider to `router-intro.md` / `llm.md` (or `self-hosting.md` for their own router), their backend code to tools on a dispatch worker (`tool-calling-and-dispatch.md` "Your first tool"), an MCP server to `connectors/mcp.md`, their documents to knowledge. Say so before building.
- **A bot inside the app's messenger** (a support bot or "ask AI" next to the person's channels): the agent answers its session, not a channel, so its conversation is a screen of its own, `AgentSessionScreen`, opened from the messenger. Say so before building.

## Step 1: Install

Run [`SKILL.md`](SKILL.md) Step 0.5 ([`credentials.md`](credentials.md)) and Project signals first. Ask only the credentials and token-expiry questions: `getstream env --target android` writes `STREAM_API_KEY` to `local.properties` for `BuildConfig.STREAM_API_KEY`, and `getstream token <user_id> --ttl 2h` gives a development token. Skip channel seeding: each conversation makes its own `agent` channel. Then add the artifacts as the quickstart's "Agent Chat UI" step 1 shows (read its `Kotlin` blocks):

- Stream's Maven repository, as [`references/MAVEN-REPOSITORY.md`](references/MAVEN-REPOSITORY.md) "Setup" shows, never Maven Central. Read `<release>` of `stream-agents-android-ui` there (0.9.0 on 2026-12-09). Every Agents artifact ships at that one version, so give them one version entry, in `libs.versions.toml` when the project has one.

  | Artifact | Add it for |
  |---|---|
  | `stream-agents-android-ui` | Every app: `AgentSessionState`, `AgentSessionScreen`, `StreamAITheme`. Brings `-core` (`StreamAgents`) |
  | `stream-agents-android-voice` | A voice call with the agent (`rememberVoiceState`, `VoiceScreen`) |
  | `stream-agents-android-a2ui` | Generative UI in A2UI (`A2UIRenderer`) |
  | `stream-agents-android-openui` | Generative UI in OpenUI (`OpenUIRenderer`) |

- **The module needs** `compileSdk` 37, `minSdk` 24, Kotlin 2.3 or newer, the Compose compiler plugin with `buildFeatures { compose = true }`, the Compose BOM, `material3`, `material-icons-extended`, `activity-compose` and `lifecycle-runtime-compose`. In an existing app below that, raise them. If its Android Gradle plugin can't compile against 37, tell the developer and let Android Studio's upgrade assistant pick the version; don't pick one from memory ([`RULES.md`](RULES.md) "Project ownership").
- **Gradle takes the higher version silently.** The 0.9.0 POMs bring `stream-chat-android-client` 7.18.0 (`-core`), `stream-video-android-core` 1.34.0 (`-voice`) and Compose BOM 2026.09.00 (`-ui`). An app on older Chat or Video then runs its UI artifacts against a newer client: raise all its Chat artifacts (and Video ones, with `-voice`) to one version at or above those, and tell the developer which versions changed. An app still on Chat v6 moves to v7 first ([`RULES.md`](RULES.md) "Target SDK version").
- **Manifest:** `INTERNET`, and the `Application` that creates `StreamAgents` named in `android:name`. `-ui` declares only `ACCESS_NETWORK_STATE`, but the composer's dictation button asks for `RECORD_AUDIO` at runtime (in the SDK source, not the docs: `MessageComposer.kt`): declare `RECORD_AUDIO` in the app, or turn dictation off with `MessageComposer(enableVoiceDictation = false)` through the factory's `MessageComposer` slot. `-voice` declares `RECORD_AUDIO` itself. A camera on a call needs `CAMERA`; each device tool needs its own permission (a location tool `ACCESS_COARSE_LOCATION`).
- **An app built on the old guidance** (`stream-agents-android-core` with `stream-chat-android-ai-compose` and an `AIConversationTransport`): see "Moving an app off the AI components" below.

## Step 2: Build the screen

Start from the quickstart's "Agent Chat UI" step 4: `AgentSessionScreen(state)` inside `StreamAITheme`, over the state `rememberAgentSessionState { ... }` returns. It already handles connecting, offline, errors and retry, streaming Markdown, reasoning, tool calls, approvals, Stop, photos and dictation. Then add what was asked, each from its row in agents-docs-map.md. The decisions the docs leave to you:

1. **One `StreamAgents` per app**, created in `Application.onCreate` with `context = applicationContext` (`state.md` "Token generation and user lifecycle"). `setUser` with a token lambda that asks the developer's backend, both at sign-in and in `onCreate` for a user still signed in after process death; `clearUser()` at sign-out. Without the context, an `AgentSessionState.create` that is given none fails a kept conversation with "StreamAgents needs an Android Context" (in the SDK source, not the docs: `AgentSessionState.kt`).
2. **An app that already has Chat or Video.** `ChatClient` and `StreamVideo` are one per process. Connect the app's client as the user `setUser` names first, then hand it over with `agents.use(ChatClient.instance())` / `agents.use(StreamVideo.instance())` (the extensions in `io.getstream.agents.android.core` and `io.getstream.agents.android.voice`, `sessions.md`). A `ChatClient` connected as nobody yet, or as someone else, fails the session with `AgentsException.Configuration` (in the SDK source, not the docs: `Chat.kt`). The Agents `User`, `TokenProvider`, `MessageList` and `MessageComposer` share names with Chat's: use import aliases in a file that needs both.
3. **Where the state lives decides when it closes** (`state.md` "Tying the state to a screen's lifecycle"). `rememberAgentSessionState { ... }` keeps the state in a `ViewModel` (the navigation entry's, the fragment's, or one of its own under the Activity), so it isn't the `remember { }` that [`RULES.md`](RULES.md) "Client lifetime" forbids, and closes it when the entry pops or the composable leaves. A screen with logic of its own, or a generative UI host, creates it in its `ViewModel` with `AgentSessionState.create(scope = viewModelScope) { ... }`, closed when the `ViewModel` is cleared. The session opens as soon as the state is created. `closeOnDispose = false` detaches instead of closing, for a conversation the person comes back to; `fromSession` defaults to false (in the SDK source, not the docs).
4. **Pick the customization level, lowest first** (`ui.md` "Customizing the UI"): `StreamAITheme` with a `colorScheme` copied from `StreamAIThemeDefaults` and the brand's colors, `shapes`, and the `stream_ai_*` string resources (`ui.md` "Theme"). It sets a `MaterialTheme` of its own: Stream's colors unless you pass a scheme, and the typography of the app's theme around it (in the SDK source, not the docs: `StreamAITheme.kt`). Then one slot of `AgentSessionComponentFactory` (header, empty state, bubbles, composer, reply actions, sign-in card); then `MessageList` + `MessageComposer` in a layout of your own (`ui.md` "Option 3"); a UI of your own on `AgentSessionState` only for a design the slots can't reach. Tell the developer which level you used and why.
5. **A list of conversations.** Query with `agents.sessions.query` / `search`, keep the ones with a `conversationId`, and route to one with a `sessionId: String?` argument; the screen uses `rememberAgentSessionState(key = sessionId ?: "new-session", closeOnDispose = false)` with `agents.sessions.resume(id)` or `sessions.create(...)` (`state.md` "Querying sessions and showing a session list", "Navigating to a specific session"). Android has no deferred open (Swift and React's `startsImmediately: false`): a "new conversation" screen opened and left adds an empty conversation to the list. The `android_assistant` sample (on `main`) owns the new conversation's state in its `ViewModel` and, when that state's scope ends before `state.hasMessages` turned true, deletes the session (`agents.sessions.delete(id)`); do the same from the `ViewModel`, or tell the developer the list will show them.
6. **XML / View apps:** the Agents UI is Compose only. Host `AgentSessionScreen` in a `ComposeView` in the existing Fragment or Activity, where `rememberAgentSessionState` keeps the state in that fragment's store. Don't convert the rest of the app ([`RULES.md`](RULES.md) "Project ownership").
7. **Insets:** `AgentSessionScreen` pads itself with `WindowInsets.safeDrawing` (`ui.md` "`AgentSessionScreen`"). Inside the app's own `Scaffold` or under its top bar, pass `contentWindowInsets` for the edges the app doesn't already pad, or the bars are padded twice.

### Tools on the phone, approvals and sign-ins

- Device tools are `AgentTool`s passed in `SessionOptions(tools = ...)` when creating the session, and again in `agents.sessions.resume(id, tools = ...)`: a resumed conversation that isn't given them can't answer their calls (in the SDK source, not the docs: `Sessions.kt`). Follow agents-docs-map.md's rule on executors: no approval -> `executor = AgentTool.Executor.Client` with a `displayTitle`; with an `approval` -> keep the default executor, and give a question that needs thought a `timeout` longer than the 30-second default (`tool-calling-and-dispatch.md` "Show tool calls on the reply").
- A tool runs on the session's socket, outside any screen: build it with the `Application` context, never an Activity. It can't ask for a runtime permission itself, so ask from an activity before the session opens (`tool-calling-and-dispatch.md` "Client-side tools"), or have the activity on screen lend a permission launcher the tool asks through (the `android_assistant` sample's `Permissions.kt`). Throw a readable error when it's denied, and let `CancellationException` through.
- `AgentSessionScreen` shows approval and sign-in cards itself, and answers a card from a resumed conversation's history itself (in the SDK source, not the docs: `ConversationState.kt`). For sign-ins to a connected service, pass `signIn` to the state and `SessionOptions(returnUrl = "<app scheme, reverse-domain>:/connected")` to the session (`connectors/each-user-account.md` "Connect in your app's chat"). Without `signIn`, the card's Connect fails (`state.md` "OAuth and Tool Approval"); writing it is a gap on Android (below).

### Voice

- **Voice next to the chat:** add `-voice`, put a mic button in the `TopBar` slot that switches `AgentSessionScreen` for `VoiceScreen(state = voiceState, autoStart = true, ...)`, with a `VoiceComponentFactory.Controls` whose hang-up returns to the chat, as the quickstart's "Agent Voice UI" does. The voice state is `rememberVoiceState(session = state.session)`, or `VoiceState.forSession(viewModelScope, state.session, context)` in a `ViewModel` (`sessions.md` "Voice UI: transcript, captions and status"). Chat and call share one session and one transcript.
- Give `rememberVoiceState` the same per-conversation `key` as the chat state: it takes the session flow once per key (in the SDK source, not the docs: `RememberVoiceState.kt`), so switching conversations in one place under the default key leaves the voice state on the first conversation.
- **A voice-only screen:** `rememberVoiceState { VoiceSession.start(...) }` or `VoiceSession.resume(...)` (`ui.md` "Opening a voice-only session UI").
- Change the glow, wave, captions or controls through `VoiceComponentFactory` (`ui.md` "Option 2"). `VoiceScreen` asks for `RECORD_AUDIO` itself. No composer while the call is on.
- **The camera:** `VoiceScreen` and `VoiceState` have no camera switch and don't expose their `VoiceSession` (in the SDK source, not the docs). A call with the camera is a call screen of your own on a `VoiceSession` its `ViewModel` holds, with `join(camera = true)` / `setCameraEnabled` (`video.md` "Share the camera from your app") and the voice primitives (`ui.md` "`VoiceScreen` and voice primitives"), asking for `CAMERA` and `RECORD_AUDIO` first. The `android_assistant` sample's `VoiceMode.kt` is one.

### Generative UI

Follow `ui.md` "Show it in your app" (Kotlin) and "Describe the UI in agent.yaml". What it leaves to you:

- Add `-a2ui` and/or `-openui` for the formats the agent writes (both `minSdk` 24). Keep the `AIUIHost` in the same `ViewModel` as the state, for as long as the conversation shows: the docs' `remember(state)` loses what the person typed into a form on rotation. The host is confined to the main thread.
- The agent writes only the components `agent.yaml`'s `ui:` allows. Keep that list and the app's `AIUIComponent`s in step, and re-sync the agent when it changes.
- A component's arguments are the agent's JSON as it streams: show nothing until they fit, rather than cast them blind.
- UI on a call gets a host of its own with the same renderers and components (`ui.md` "UI on a call").

## Gaps on Android

The Agents docs have Kotlin code for almost every section. Where they don't:

- **The sign-in callback.** iOS has `AIWebAuthentication`; the Kotlin UI has no helper. The app writes `signIn`: open the URL in an Auth Tab (`androidx.browser`'s `AuthTabIntent`) where the browser supports one, else in a Custom Tab, with an exported activity whose intent filter takes the return URL's scheme; return true when the return URL's `status` is `connected`. Declare a `<queries>` intent for `android.support.customtabs.action.CustomTabsService`. The `android_assistant` sample's `SignIn.kt` does all of it. "Connect from your app" (`connectors/each-user-account.md`) is web only.
- **No deferred open** for a new conversation: decision 5.
- "When the connection drops" (`sessions.md`) is Swift only; the Kotlin behavior is the Kotlin note in "Resume a session".
- Sending a PDF, a Word file or a video clip (`responses-create.md`) has only server code, and the Kotlin `responses.create` takes images and audio (in the SDK source, not the docs: `Responses.kt`). Send those from the developer's backend, and say so.
- "What reaches Stream Chat" (`ui.md`) has no Kotlin code, since `AgentSessionScreen` reads it for you.

When a section you need has no `Kotlin` block, read the SDK source (below) and say so.

## When the docs fall short

The source at the resolved version is the final word: `GetStream/Agents` at tag `sdk-kotlin-v<version>`, `sdks/kotlin/{core,ui,voice,a2ui,openui}/src/main/kotlin/io/getstream/agents/android/`, and `sdks/kotlin/README.md` (reconnects, the local network, handing over clients). The `android_default` sample is a minimal chat and voice app on `AgentSessionScreen`, `VoiceScreen` and `StreamAITheme`; `android_assistant` (on `main`) shows a list of conversations, device tools, sign-ins, voice mode with the camera, and generative UI. Read them for how the parts fit, and build on the hosted router as the quickstart does; don't copy their tokens, hosts or router settings (`android_assistant` talks to a router on the developer's machine).

## Moving an app off the AI components

An app that shows its agent with `stream-chat-android-ai-compose` (`AIConversation`, `AIConversationState`, `ChatComposer`, `StreamingText`, an `AIConversationTransport`), its A2UI / OpenUI renderers, or the v6 `stream-chat-android-ai-assistant`:

1. If the agent is the developer's own backend, move it to Stream Agents first (Step 0), and drop the app's `ai_indicator.*` handling and `ChatComponentFactory` AI overrides with it.
2. Replace the conversation, transport, `AIConversation` and `ChatComposer` with `AgentSessionState` + `AgentSessionScreen`, and the tool approver and device-tool runner with what `AgentSessionScreen` and `AgentTool` already do.
3. Remove every `stream-chat-android-ai-*` artifact in the same change, swap a bare `stream-agents-android-core` for `-ui` at the current release (Step 1), and re-theme with `StreamAITheme`. `AIOnDeviceModel` (the Gemini Nano fallback in `-ai-ondevice`) has no counterpart: say it goes.
4. Tell the developer what changed and which screens to check.

## Pitfalls

- A question sent with `ChatClient` into the session's `agent` channel is never answered: ask through the state (`createResponse`), which the composer and the UI host already do.
- The socket reconnects by itself after a drop or the background (`sessions.md` "Resume a session"): don't add reconnect logic of your own.
- **Local backend for tokens:** the emulator reaches the computer at `10.0.2.2`, a phone at its address on the local network (quickstart "Agent Chat UI" step 2). An app targeting SDK 37 reaches either only with `ACCESS_LOCAL_NETWORK`, declared and granted at runtime, or the request times out (in the SDK's README, not the docs); a backend on plain `http` also needs cleartext allowed for that host in debug builds (as the `android_assistant` sample's manifest does). Keep the URL in config.
- OpenUI charts are drawn with Compose Canvas (in the SDK source, not the docs: `ChartComponents.kt`): no Chart.js asset or WebView to ship.

## Verify before stopping

- On an emulator or device: a question streams in with its reasoning and tool calls; Stop ends it and keeps what was written; turning the network off shows the offline banner and the conversation carries on when it's back; dictation fills the composer.
- An approval card allows and declines; a device tool runs once and its step shows its title; a sign-in opens the browser and returns to the same conversation.
- Leaving a conversation and opening it again from the list shows its history; a new conversation starts empty, and one left without a question doesn't stay in the list (or the developer was told it will).
- Rotating the screen keeps the conversation, and a form in a reply keeps what was typed.
- Voice: the mic button opens the call, the glow follows who is talking, captions show, mute works, and hang-up returns to the chat with what was said in it.
- Generative UI: a reply shows its card in place of its text, and a tap asks the agent and gets an answer.
- Gradle resolves one version for each Stream SDK, no `stream-chat-android-ai-*` artifact is left, and the developer was told which versions were added or raised.
- The channel check in agents-docs-map.md matches what the screen shows, and `getstream agents simulate <name>` passes.
- The project builds, and no Stream secret or model key is in the app module.
