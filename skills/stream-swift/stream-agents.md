# Stream Swift - AI assistants and agents (Stream Agents)

Use this runbook when the iOS request involves an **LLM or AI agent**: a ChatGPT-style app, an AI assistant, support bot or copilot, streaming answers, a thinking indicator, "stop generating", the agent's reasoning and tool calls, asking the person before a tool runs, tools that run on the phone, signing in to a connected service, replies that are interactive UI (generative UI, A2UI, OpenUI), a list of past conversations, or a **voice agent**.

Every one of these is built on **Stream Agents**: the agent runs on Stream, and the app shows it with the Agents Swift SDK's SwiftUI views (`StreamAgentsUI`, `StreamAgentsVoice`). Don't use `StreamChatAI`, `StreamChatA2UI`, `StreamChatOpenUI`, the standalone `stream-chat-swift-ai` package, or a list of your own on a Chat channel for an AI conversation.

Like the rest of this skill, this file is a router, not a copy of the docs. **Read stream skill's agents-docs-map.md first**: it maps each request to the Agents docs page and section, shows how to read only the `Swift` blocks of a page, and lists the rules every client follows. This file adds what is specific to iOS: packages, ownership of the state, the decisions the docs leave to you, and the checks.

Agents docs URLs (`https://getstream.io/agents/docs/<page>.md`, index `https://getstream.io/agents/docs/llms.txt`) count as grounded for this skill's URL rule, the same as [`docs-map.md`](docs-map.md). The pages cover every SDK, so cut the section you need (agents-docs-map.md "Reading the docs") rather than spending this skill's 3-page budget on whole pages.

---

## Step 0: The agent

- **New agent:** follow agents-docs-map.md "Rules every client follows" for the agent folder (`getstream agents init`, replace the Acme template, `sync`, `test`). The docs' quickstart "Create an agent" and "Tool calling" steps build one.
- **An existing agent:** ask for its folder name, or list the app's agents with `getstream agents api ListAgentConfigs`. The app opens sessions with that name.
- **The developer has an LLM backend of their own** (Vercel AI SDK, LangChain, a webhook bot): the skill builds on Stream Agents, not on a channel the backend writes to. Map their pieces onto the agent: their model and provider to `router-intro.md` / `llm.md` (or `self-hosting.md` for their own router), their backend code to tools on a dispatch worker (`tool-calling-and-dispatch.md` "Your first tool"), an MCP server to `connectors/mcp.md`, their documents to knowledge. Say so before building.

## Step 1: Install

Run [`setup.md`](setup.md) first for credentials (if no Stream credentials exist yet, use `getstream init --guest` and `getstream env --target ios` / `getstream env --target web` to provision a temporary app with $5 in Agents credit that the user can later reclaim with `getstream login --reclaim`) and, in an empty folder, the project: `getstream init --sdk swift-ios --template text` (text agents) or `--template voice` (voice agents) writes it with the Agents package and its products already added, so skip the package list below. Otherwise add the Agents package as the quickstart's "Agent Chat UI" step 1 shows (read its `Swift` blocks):

- Package `https://github.com/GetStream/stream-agents-swift.git`, **Up to Next Major from `0.9.1`** (the docs' rule; its tags are plain `X.Y.Z`). Products:

  | Product | Add it for | Needs |
  |---|---|---|
  | `StreamAgentsUI` | Every app: the views and `AgentSessionState`. Re-exports `StreamAgentsCore` | iOS 15 |
  | `StreamAgentsVoice` | A voice call with the agent (`state.voice`, `VoiceView`) | iOS 15 |
  | `StreamAgentsA2UI` | Generative UI in A2UI | iOS 15 |
  | `StreamAgentsOpenUI` | Generative UI in OpenUI | iOS 17 |

- **The `Voice` trait** for `StreamAgentsVoice`: in `Package.swift`, `.package(url: "https://github.com/GetStream/stream-agents-swift.git", from: "0.9.1", traits: ["Voice"])`; in Xcode, turn on **Voice** in the package's **Traits** column under the project's **Package Dependencies**. Without it `StreamAgentsVoice` doesn't build. A text-only app leaves it off and never downloads Stream Video or WebRTC.
- **Xcode 26 or newer** (`swift-tools-version:6.1`, package traits). The package brings `stream-core-swift` 0.18.0 or later, not the Chat SDK; the `Voice` trait brings `stream-video-swift` 1.54.0 or later. In an app that already pins `stream-video-swift` below that, SPM can't resolve the graph: raise it, and tell the developer which versions changed.
- With the `Voice` trait, the first resolve downloads `stream-video-swift` and its WebRTC binary. Tell the developer it takes a while.
- `Info.plist`: the composer's photos and dictation need `NSCameraUsageDescription`, `NSPhotoLibraryUsageDescription`, `NSMicrophoneUsageDescription` and `NSSpeechRecognitionUsageDescription`; a call needs `NSMicrophoneUsageDescription`; each device tool needs its own (a location tool `NSLocationWhenInUseUsageDescription`). A missing one crashes the app the first time the feature is used.
- **An app built on the old guidance** (the package at `https://github.com/GetStream/Agents.git`, product `StreamAgents` at `exact: "0.3.0"`, or a `branch:`) moves to `stream-agents-swift` `from: "0.9.1"` and the products above, with the `Voice` trait for calls; the modules are `StreamAgentsCore` / `StreamAgentsUI` / `StreamAgentsVoice`.

## Step 2: Build the screen

Connect directly to Stream's hosted Agents router using `StreamAgentsCore` and `AgentSessionState` (do **not** bypass the client SDK by building a custom `/chat` HTTP proxy on your backend). For a default chat UI, render `AgentSessionView(state:)`, which already handles connecting, offline, errors and retry, streaming Markdown, reasoning, tool calls, approvals, Stop, photos and dictation. For custom designs or brand mockups, build your SwiftUI views directly on `AgentSessionState` (`state.md`) rather than fighting prebuilt styles. The decisions the docs leave to you:

1. **Own the state once.** `AgentSessionState.create` opens a session as soon as it is called. Create it inside `StateObject(wrappedValue:)`, or in an `ObservableObject` that a `@StateObject` owns (the place to keep the generative UI host too). Never in `body`, a computed property, or a view's `init` outside `StateObject`.
2. **Close it when the screen goes.** On iOS the state has no `deinit`: call `await state.close()` from `.onDisappear` (or from its owner), as `state.md` "Tying the state to a screen's lifecycle" does. Pass `closeOnDispose: false` for a conversation the person comes back to; leave the default for a one-off.
3. **Observe it as an `ObservableObject`.** `AgentSessionState` (and `VoiceState`) are `ObservableObject`s, for the SDK's iOS 15 floor. An `@Observable` model that holds one doesn't pass its changes on: observe it with `@StateObject` / `@ObservedObject` in the view that reads it.
4. **One `StreamAgents` per app**, created at launch, `setUser` when the person signs in (a token closure that asks the developer's backend), `clearUser()` when they sign out (`state.md` "Token generation and user lifecycle"). An app that already has a `ChatClient` or `StreamVideo` for that user hands it over with `agents.use(_:)`, or the SDK opens a second connection as the same user.
5. **Pick the customization level, lowest first** (`ui.md` "Customizing the UI"): `AIAppearance` through `InjectedValues[\.aiAppearance]` for colors and fonts; one slot of `AgentSessionComponentFactory` (header, empty view, bubbles, composer, reply actions, sign-in card); `MessageList` + `MessageComposer` in a layout of your own; a UI of your own on `AgentSessionState` only for a design the slots can't reach. Tell the developer which level you used and why.
6. **A list of conversations.** Query with `agents.sessions.query` / `search`, and open each conversation by id: `sessions.resume(id)` shows its saved history at once. Give each conversation destination `.id(sessionID)` (and a fixed id for "new") so SwiftUI makes a new state per conversation (`state.md` "Querying sessions and showing a session list", "Navigating to a specific session"). For "new conversation", create the state with `startsImmediately: false` (in the SDK source, not the docs): the session then opens with the first question, so a screen opened and left doesn't add an empty conversation to the list.
7. **UIKit:** the views are SwiftUI. Host `AgentSessionView` in a `UIHostingController`; keep the state's owner outside the hosting controller's view.

### Tools on the phone, approvals and sign-ins

- Device tools are `AgentTool`s passed to the session: `SessionOptions(tools:)` when creating it, and `sessions.resume(id, tools:)` when resuming, or a resumed conversation can't run them. Follow agents-docs-map.md's rule on executors: no approval -> `executor: .client` with a `displayTitle`; with an `approval` -> keep the default executor. Ask for the OS permission inside the tool and throw a readable error when it's denied (`tool-calling-and-dispatch.md` "Client-side tools").
- `AgentSessionView` shows approval and sign-in cards itself. For sign-ins to a connected service, create the state with `signIn: AIWebAuthentication.signIn(callbackURLScheme:)` and give the session `returnURL` on the app's own scheme in reverse-domain form (`connectors/each-user-account.md` "Connect in your app's chat").

### Voice

- **Voice next to the chat:** add `StreamAgentsVoice`, and switch the chat for `VoiceView(state: state.voice, autoStart: true, ...)` from a mic button, with hang-up returning to the chat, as the quickstart's "Agent Voice UI" does. Chat and call share one session and one transcript.
- **A voice-only screen:** a standalone `VoiceState` with `VoiceSession.start` / `resume` (`ui.md` "Opening a voice-only session UI").
- Change the glow, wave, captions or controls through `VoiceViewFactory` (`ui.md` "Option 2"). No composer while the call is on.
- In an app that also imports `StreamChat` and `StreamVideo` itself, keep them in separate files ([`RULES.md`](RULES.md) "Chat + Video name collisions"). `StreamAgentsUI` re-exports only `StreamAgentsCore` and `StreamCore`.

### Generative UI

Follow `ui.md` "Show it in your app" (Swift) and "Describe the UI in agent.yaml". What it leaves to you:

- Keep the `AIUIHost` next to the state, in the same `ObservableObject`, for as long as the conversation shows, so a form keeps what the person typed. With a deployment target below iOS 17, give the host only `A2UIRenderer`.
- The agent writes only the components `agent.yaml`'s `ui:` allows. Keep that list and the app's components in step, and re-sync the agent when it changes.
- **An app component that loads something** (a photo, the person's calendar) keeps its height from the first frame: reserve the space (a fixed frame, placeholder rows), and animate what loads only while `context.isStreaming` is true. A reply opened from history is laid out and scrolled before the content arrives, so a card that grows then pushes the conversation.
- Xcode 27's app template turns on member import visibility: each file that names `A2UIRenderer` or `OpenUIRenderer` imports `StreamAgentsA2UI` / `StreamAgentsOpenUI` itself.

## Gaps on iOS

The Agents docs have Swift code for almost every section. Two exceptions: "Connect from your app" (`connectors/each-user-account.md`) is web only, so on iOS the sign-in happens in the chat card above; and "What reaches Stream Chat" (`ui.md`) has no Swift code, since `AgentSessionView` reads it for you. When a section you need has no `Swift` block, read the SDK source (below) and say so.

## When the docs fall short

The source at the resolved tag is the final word: `GetStream/stream-agents-swift` `Sources/StreamAgentsCore`, `Sources/StreamAgentsUI` (with `Sources/StreamAgentsA2UI`, `Sources/StreamAgentsOpenUI`), `Sources/StreamAgentsVoice`, read from the local SPM checkout as [`docs-map.md`](docs-map.md) "When the docs fall short" shows, or from GitHub at the tag in `Package.resolved`. The repo's demo app (`DemoApp/SwiftAssistant`, with its agent and Go backend in `DemoApp/`) shows a full app: a list of conversations, photos, voice mode, sign-ins, device tools and generative UI. Read it for how the parts fit, and build on the hosted router.

## Moving an app off StreamChatAI

An app that shows its agent with `StreamChatAI` (`AIConversation`, `AIConversationView`, an `AgentTransport` or a channel transport):

1. If the agent is the developer's own backend, move it to Stream Agents first (Step 0).
2. Replace the conversation, transport and `AIConversationView` with `AgentSessionState` + `AgentSessionView`, and the composer, approvals and device-tool runner with what `AgentSessionView` and `AgentTool` already do.
3. Remove the `StreamChatAI`, `StreamChatA2UI` and `StreamChatOpenUI` products (and the `stream-chat-swift-ai` package) in the same change, and re-theme with the Agents SDK's `AIAppearance` (`ui.md` "Theme").
4. Tell the developer what changed and which screens to check.

## Pitfalls

- A question sent with `chatClient` into the session's channel is never answered: ask through the state (`createResponse`), which the composer and the UI host already do.
- The socket reconnects by itself after a drop or the background (`sessions.md` "When the connection drops"): don't add reconnect logic of your own.
- Local backend for tokens: the simulator reaches `localhost`, a device needs the Mac's LAN IP or a tunnel. Keep the URL in config. For a location tool in the simulator, set one with `xcrun simctl location booted set <lat>,<lon>`.

## Verify before stopping

- `Package.resolved` has `stream-agents-swift` at 0.9.1 or later (and `stream-video-swift` when the app has voice), no `GetStream/Agents`, and no `StreamChatAI` or `stream-chat-swift-ai`. The developer was told which packages and versions were added or raised.
- A question streams in with its reasoning and tool calls; Stop ends it and keeps what was written; turning the network off shows the offline banner and the conversation carries on when it's back.
- An approval card allows and declines; a device tool runs once and its step shows its title; a sign-in opens the browser sheet and returns to the same conversation.
- Leaving a conversation and opening it again from the list shows its history; a new conversation starts empty.
- Voice: the mic button opens the call, the glow follows who is talking, captions show, mute works, and hang-up returns to the chat with what was said in it.
- Generative UI: a reply shows its card in place of its text, and a tap asks the agent and gets an answer.
- The channel check in agents-docs-map.md matches what the screen shows, and `getstream agents simulate <name>` passes.
- The project builds, and no Stream secret or model key is in the app target.
