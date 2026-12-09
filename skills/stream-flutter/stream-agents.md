# Stream Flutter - AI assistants and agents (Stream Agents)

Use this runbook when the Flutter request involves an **LLM or AI agent**: a ChatGPT-style app, an AI assistant, support bot or copilot, streaming answers, a thinking indicator, "stop generating", the agent's reasoning and tool calls, asking the person before a tool runs, tools that run on the phone, signing in to a connected service, replies that are interactive UI (generative UI, A2UI, OpenUI), a list of past conversations, or a **voice agent**.

Every one of these is built on **Stream Agents**: the agent runs on Stream, and the app shows it with the Agents SDK's Flutter widgets (`stream_agents_ui`, `stream_agents_voice`). Don't use `stream_chat_flutter_ai`'s `AIConversation`, `AIConversationView`, `ChatComposer` or transports, `stream_chat_flutter`'s AI widgets, the old `stream_agents` package, or a list of your own on a Chat channel for an AI conversation. The one exception is the generative UI renderers (below).

Like the rest of this skill, this file is a router, not a copy of the docs. **Read stream skill's agents-docs-map.md first**: it maps each request to the Agents docs page and section, shows how to read one section and its `Dart` and `Flutter` blocks, and lists the rules every client follows. This file adds what is specific to Flutter: packages, ownership of the controller, the decisions the docs leave to you, and the checks.

Agents docs URLs (`https://getstream.io/agents/docs/<page>.md`, index `https://getstream.io/agents/docs/llms.txt`) count as grounded for this skill's URL rule, the same as [`docs-map.md`](docs-map.md). The pages cover every SDK, so cut the section you need (agents-docs-map.md "Reading the docs") rather than spending this skill's 3-page budget on whole pages.

---

## Step 0: The agent

- **New agent:** follow agents-docs-map.md "Rules every client follows" for the agent folder (`getstream agents init`, replace the Acme template, `sync`, `test`). The docs' quickstart "Create an agent" and "Tool calling" steps build one.
- **An existing agent:** ask for its folder name, or list the app's agents with `getstream agents api ListAgentConfigs`. The app opens sessions with that name.
- **The developer has an LLM backend of their own** (Vercel AI SDK, LangChain, a webhook bot): the skill builds on Stream Agents, not on a channel the backend writes to. Map their pieces onto the agent: their model and provider to `router-intro.md` / `llm.md` (or `self-hosting.md` for their own router), their backend code to tools on a dispatch worker (`tool-calling-and-dispatch.md` "Your first tool"), an MCP server to `connectors/mcp.md`, their documents to knowledge. Say so before building.

## Step 1: Install

Run [`setup.md`](setup.md) first for credentials and, in an empty folder, the project. Then add the packages with `flutter pub add`, as the quickstart's "Agent Chat UI" step 1 shows (read its `Dart` and `Flutter` blocks). All need **Dart 3.12+ and Flutter 3.44+**: check `flutter --version` and the pubspec's `environment:` first.

| Package | Add it for | Brings |
|---|---|---|
| `stream_agents_ui` `^0.9.0` | Every app: `StreamAgents`, `AgentSessionController`, `AgentSessionView`. Re-exports `stream_agents_core` | `stream_chat` 10.4.0+, no WebRTC |
| `stream_agents_voice` `^0.9.0` | A call with the agent (`session.voice`, `VoiceView`). Re-exports `stream_agents_ui` | `stream_video_flutter` |
| `stream_chat_flutter_ai`, `stream_chat_flutter_ai_a2ui`, `stream_chat_flutter_ai_openui` `^0.3.0` | Generative UI only (below) | `stream_core_flutter` and native plugins |

- Don't add `stream_agents_core`, `stream_chat` or `stream_video_flutter` yourself. An app that already has `stream_chat_flutter` keeps it; its `stream_chat` must resolve at 10.4.0 or later.
- `stream_agents_voice` brings Stream Video, so [`RULES.md`](RULES.md) "Video -> Build blockers" applies (iOS 15.0 target, `build/**` analyzer exclude, `minSdk`). The call's Android permissions and `NSMicrophoneUsageDescription` are in the quickstart's "Agent Voice UI"; `permission_handler` asks for the mic on Android.
- The composer forces no picker or speech plugin: the ones the app adds bring their keys (`image_picker`: `NSPhotoLibraryUsageDescription`, `NSCameraUsageDescription`; dictation: `NSSpeechRecognitionUsageDescription`, `NSMicrophoneUsageDescription`, `RECORD_AUDIO`), and each device tool needs its own. A missing iOS key closes the app the first time the feature asks.
- Call `StreamAgentsFlutter.ensureInitialized()` once at startup, as the quickstart's `setUpAgents()` does. Without it the SDK hears nothing from the device (the app going to the background, the network changing), and a dead socket is found only by a close or missed healthchecks (in the SDK source, not the docs).
- **An app on the old `stream_agents` package** (`^0.7.0`, 0.8.0) moves to `stream_agents_ui` (+ `stream_agents_voice`). `AgentTransport`, `aiConversation(session)`, `AgentMessage` and `VoiceState` are gone, and `agents.attach` is now `agents.sessions.attach`: apply the rest from the `stream_agents_ui` 0.9.0 CHANGELOG "Breaking" section and tell the developer.

## Step 2: Build the screen

Start from the quickstart's "Agent Chat UI" step 4: `AgentSessionView(controller:)` over an `AgentSessionController`, inside a `MaterialApp`. It already handles connecting, offline, errors and retry, streaming Markdown, reasoning, tool calls, approval and sign-in cards, and Stop. Then add what was asked, each from its row in agents-docs-map.md. The decisions the docs leave to you:

1. **Own the controller once.** `AgentSessionController(...)` opens its session as soon as it is created. Make it a `late final` field of the screen's `State` (or of the state holder the app already uses), never in `build`, and call `dispose()` in `State.dispose`. `dispose()` ends the session itself, so there is no separate close step. Pass `closeOnDispose: false` for a conversation the person comes back to, and `dispose()` detaches it instead; leave the default for a one-off. Keep the generative UI host next to it.
2. **Theme without replacing the app's.** A new app passes `AITheme.light()` / `.dark()` / `.brand(primary:)` `.toThemeData()` to `MaterialApp` (`ui.md` "Theme"). `toThemeData` rewrites the color scheme, scaffold background and app bar, even with `base:`, so an existing app doesn't hand it to its `MaterialApp`: add the `AITheme` (and `VoiceTheme`) to the app's own `ThemeData.extensions`, or wrap only the agent screens in a `Theme` (in the SDK source, not the docs). With no `AITheme`, the widgets read the nearest `ThemeData`.
3. **One `StreamAgents` per app**, created at launch, `setUser(StreamUser(id: ...), token: () async => ...)` when the person signs in (a closure that asks the developer's backend; the SDK asks again when the token is refused or expires), `clearUser()` when they sign out (`auth.md` "Client side"). An app that already has a `StreamChatClient` or `StreamVideo` connected as that user hands them over with `agents.useChat(client)` / `agents.useVideo(video)` before the first session, or the SDK opens second connections. After a sign-out, the app connects those again as the next user itself.
4. **Pick the customization level, lowest first** (`ui.md` "Customizing the UI"): `AITheme` and `VoiceTheme`; one slot builder on `AgentSessionView` (`topBarBuilder`, `emptyBuilder`, `messageComposerBuilder`, `errorBuilder`, and `assistantMessageBuilder` / `userMessageBuilder`, in the SDK source, not the docs); `MessageList` + `MessageComposer` on the same controller in a layout of your own; `AgentSessionBuilder` only for a design the slots can't reach. Tell the developer which level you used and why.
5. **A list of conversations.** `AIConversationListController(sessions: agents.agent('<name>').sessions)` lists one agent's conversations, with `setQuery`, `loadMore`, `delete`, `pin` and `rename`. It loads nothing until `reload()`: call it after creating it and each time the list shows again, since the router titles a conversation as it goes (constructor and methods in the SDK source, not the docs). Open a conversation with `AgentSessionController(agents: agents, sessionId: id, closeOnDispose: false, options: ...)`: it shows the saved history at once and connects behind it (Dart has no `sessions.resume`). For "new conversation", pass `lazy: true` and `onSessionStarted` (in the SDK source, not the docs): the session opens once the person starts typing, one never asked anything is deleted on dispose, and `onSessionStarted` hands over the id to select in the list. Key the conversation screen with a value that changes only when the person picks a conversation, not when a new one gets its id, or the controller is rebuilt mid-question (the `flutter_assistant` sample's `main.dart`).
6. **Photos and dictation** (in the SDK source, not the docs). `onPickAttachments` returns `ComposerAttachment`s from whatever picker the app uses. The controller sends each one as a JPEG data URI, so only images work: a PDF fails with "Could not read ... as a photo". `onDictate` / `isDictating` start and show the app's own speech-to-text, which writes into `controller.composer.textEditingController`.

### Tools on the phone, approvals and sign-ins

- Device tools are `AgentTool`s in `SessionOptions(tools:)`, given as the controller's `options:`. Give a controller that opens a conversation by `sessionId` the same options: it attaches with those tools, and a reopened conversation without them can't run them. Follow agents-docs-map.md's rule on executors: no approval -> `executor: ToolExecutor.client` with a `displayTitle`; with an `approval` -> leave the executor unset. Ask for the OS permission inside `run` and throw a readable error when it's denied (`tool-calling-and-dispatch.md` "Client-side tools").
- `AgentSessionView` shows the approval and sign-in cards itself. For a sign-in to a connected service, give the controller `onSignIn` (it opens the page with `flutter_web_auth_2` and `preferEphemeral: true`) and `SessionOptions(returnUrl:)` on the app's own scheme in reverse-domain form, with `flutter_web_auth_2`'s callback activity for that scheme in `AndroidManifest.xml` (`connectors/each-user-account.md` "Connect in your app's chat"). Without `onSignIn` the card has no Connect action (in the SDK source, not the docs).

### Voice

- **Voice next to the chat:** add `stream_agents_voice`, pass `onVoicePressed` to `AgentSessionView`, and push `VoiceView(voice: _session.voice, autoStart: true, onRequestPermission: ..., onClose: ...)`, calling `_session.voice.leave` when the route pops, as the quickstart's "Agent Voice UI" does. Chat and call share one session and one transcript. Hang up with `leave()`: `voice.end()` ends the whole session, chat included.
- **A voice-only screen:** `VoiceController.standalone(agents:, agent:)` with `VoiceView`, and `end()` then `dispose()` in `State.dispose` (`sessions.md` "Voice UI: transcript, captions and status").
- Change the visuals with `visual: VoiceVisual.wave`, `visualizerBuilder`, `controlsBuilder` and `VoiceTheme` (and `captionBuilder`, in the SDK source, not the docs). No composer while the call is on. The camera: `video.md` "Share the camera from your app" (on the controller, `voice.start(camera: true)`, in the SDK source, not the docs).

### Generative UI

Follow `ui.md` "Show it in your app" (Dart) and "Describe the UI in agent.yaml". `stream_agents_ui` has only the `uiBuilder` slot and the `AIUIDocument` / `AIUIAction` models: no UI host and no renderers (checked in the 0.9.0 source, whose pubspec has no Chat AI dependency). So this is the one place the Chat AI packages belong, because the Agents docs name them for Flutter generative UI: `stream_chat_flutter_ai` for `AIUIHost`, `AIUIView` and the component types, and `stream_chat_flutter_ai_a2ui` / `_openui` for the renderers. Use nothing else from them. What the page leaves to you:

- Import `stream_chat_flutter_ai` with a prefix (`as genui_ai`) wherever `stream_agents_ui` is imported too: dozens of names clash, not only the four the page lists. In the components' file, import it with `show` and the component types it names (`AIUIComponent`, `AIUIComponentDefinition`, `AIUIParameter`, `AIUIArguments`, `AIUIComponentContext`, ...), as the sample's `trip_components.dart` does.
- Keep the `AIUIHost` next to the controller, created once and disposed with it, so a form keeps what the person typed. Its `send` asks with `controller.sendUIAction(...)`: catch the error there to tell the person asking failed (`ui.md` "What the person does").
- Pass `onError` to each renderer and log it, as the sample does, then check one real reply. The cards take their style from the renderers' `A2UITheme` / `OpenUITheme`, not from `AITheme` (the sample's `brand_theme.dart`).
- Tell the developer what these packages bring (pub.dev 0.3.0): `stream_core_flutter`, `image_picker`, `photo_manager`, `speech_to_text`, `share_plus`, and for A2UI `video_player`, `just_audio` and `chewie`. Add them only when generative UI is asked for, and build both platforms once after adding them.
- The agent writes only the components `agent.yaml`'s `ui:` allows. Keep that list and the host's `components` in step, and re-sync the agent when it changes.
- On a call: `VoiceView(uiBuilder: (context, turn, document) => ...)` with a host of its own, the same renderers and components, and `voice_ui: true` (`ui.md` "UI on a call").

## Gaps on Flutter

- **Other SDKs' names.** The shared text and tables use the other SDKs' types. In Flutter: `AgentSessionScreen` -> `AgentSessionView`, `AgentSessionState` -> `AgentSessionController`, `VoiceScreen` -> `VoiceView`, `VoiceState` -> `VoiceController`, the component factory -> `AgentSessionView`'s slot builders, `sessions.resume(id)` -> `AgentSessionController(sessionId:)` or `agents.sessions.attach(id)`.
- `ui.md` "Components", "Customizing the composables" (Options 1-3), "Opening a voice-only session UI" and "What reaches Stream Chat" have no Dart block. Use the slot names in the quickstart and `ui.md` "Theme", and read each widget's constructor in the source.
- `state.md` has Dart only in the Flutter note of "Overview of state objects": the lifecycle, token, session list and navigation sections have none. Use that note, Step 2 above and the sample.
- `responses-create.md` "Send a PDF or Word document" has no Dart block, and `responses.create` in Dart 0.9.0 takes no files (in the SDK source). Tell the developer it isn't in the Flutter SDK yet.
- `connectors/each-user-account.md` "Connect from your app" is web only: in Flutter the sign-in is the chat card above.

When a section you need has no `Dart` block, read the SDK source (below) and say so.

## When the docs fall short

The source at the resolved version is the final word: `GetStream/Agents` `sdks/dart/stream_agents_core`, `sdks/dart/stream_agents_ui` and `sdks/dart/stream_agents_voice` (each with its `CHANGELOG.md`), read from the pub cache as [`docs-map.md`](docs-map.md) "When the docs fall short" shows, or from GitHub at the tag `sdk-dart-v<version>`. The `flutter_assistant` sample (`examples/voice_agents/flutter_assistant`) shows a full app: a list of conversations, new conversations opened lazily, photos, voice mode, sign-ins, device tools and generative UI. Read it for how the parts fit, and build on the hosted router. Its code uses `stream_chat_flutter_ai` only for the generative UI host, whatever its pubspec comment says; don't copy its `stream_core_flutter` screens or its pinned `stream_chat` / `stream_video_flutter` versions.

## Moving an app off the AI components

An app that shows its agent with `stream_chat_flutter_ai` (`AIConversation`, `AIConversationView`, `ChatComposer`, an `AgentTransport` or a channel transport), with `stream_chat_flutter`'s AI widgets in a message list, or with the old `stream_agents` package:

1. If the agent is the developer's own backend, move it to Stream Agents first (Step 0).
2. Replace the conversation, transport, `AIConversationView` and `ChatComposer` with `AgentSessionController` + `AgentSessionView`, and the approver, authorizer and device-tool runner with what the controller and `AgentTool` already do.
3. Remove `stream_chat_flutter_ai`, its `_a2ui` package and `stream_agents` in the same change (keep `stream_chat_flutter_ai` and the renderers only when replies show generative UI), and re-theme with `AITheme` (`ui.md` "Theme").
4. Tell the developer what changed and which screens to check.

## Pitfalls

- A question sent with `channel.sendMessage` into the session's channel is never answered: ask through the controller (`send`, `sendUIAction`), which the composer and the UI host already do.
- The socket reconnects by itself after a drop or the background (`sessions.md` "Resume a session"): don't add reconnect logic of your own.
- In an app that also uses `stream_chat_flutter`, both packages export `StreamingMessageView`, `AITypingIndicatorView`, `TypewriterController` and `TypewriterValue`, so a file that imports both and names one doesn't compile: keep the agent screens in files of their own, or `hide` those names.
- A `StreamBuilder` over a core `LiveValue` (`session.conversation`, a voice session's `call`) takes its `value` as `initialData`, or the first frame has no data (`sessions.md` "Voice UI: transcript, captions and status").
- Local backend for tokens: the iOS simulator reaches `localhost`; the Android emulator reaches the host as `10.0.2.2`, or `adb reverse tcp:<port> tcp:<port>` puts it on the device's own `localhost`; a physical device needs the machine's LAN IP or an https tunnel. Android refuses plain `http://`: allow it for debug builds only, with `android:usesCleartextTraffic="true"` in `android/app/src/debug/AndroidManifest.xml`. Keep the URLs in config.

## Verify before stopping

- `pubspec.lock` has `stream_agents_ui` (and `stream_agents_voice` for voice) at 0.9.0 or later, `stream_chat` at 10.4.0 or later, no `stream_agents`, and `stream_chat_flutter_ai` with its renderers only when replies show generative UI. The developer was told which packages and versions were added.
- A question streams in with its reasoning and tool calls; Stop ends it and keeps what was written; turning the network off shows the offline banner and the conversation carries on when it's back.
- An approval card allows and declines; a device tool runs once and its step shows its title; a sign-in opens the sheet and returns to the same conversation.
- Leaving a conversation and opening it again from the list shows its history; a new conversation left without a question doesn't stay in the list.
- Voice: the mic button opens the call, the glow follows who is talking, captions show, mute works, and hang-up returns to the chat with what was said in it.
- Generative UI: a reply shows its card in place of its text, and a tap asks the agent and gets an answer.
- The channel check in agents-docs-map.md matches what the screen shows, `getstream agents simulate <name>` passes, `flutter analyze` is clean, and no Stream secret or model key is in the app.
