# Stream Swift - Stream Agents Runbook

Use for any iOS AI assistant, support bot, copilot, RAG chat, generative UI, or voice agent. Build on **Stream Agents** (`GetStream/stream-agents-swift`) - never the Chat SDK's AI package (`stream-chat-swift-ai`) or a custom `/chat` proxy.

**Docs lead:** Shared rules, topic map, and CLI commands live in `stream-agents` (`SKILL.md`). Read the Swift hub page first, write the code from it, then verify what it does not show in ONE search:

```bash
cat "$(getstream docs agents/swift swift.md)"   # SPM install, session, SwiftUI view, device tools, voice
getstream docs search agents/swift "<A> <B> <C>" --limit 6
```

Other pages, by `--section`: `quickstart.md`, `ui.md`, `state.md`, `auth.md`. Skip unrelated Chat/Video/Feeds sections.

## 1. Agent, Credentials & Starter Project

1. For credentials without an account: `getstream init --guest` ($5 Agents credit; claim later with `getstream claim`) + `getstream env --target ios`. Never put `STREAM_API_SECRET` or model keys in the app target.
2. **New iOS project:** Run `getstream init --template swift-ios-text` (or `--template swift-ios-voice`) to scaffold a working SwiftUI Xcode project in `ios/` with packages pre-wired. Never hand-write `project.pbxproj`.
3. Create/sync the agent: `getstream agents init <name> --template text` (or `voice`), replace template files, then `getstream agents sync <name>` and `getstream agents test <name>`. List existing agents with `getstream agents api ListAgentConfigs`.

## 2. Packages & Xcode Setup (Read `swift.md`)

- SPM repository: `GetStream/stream-agents-swift`. Check version rule, Xcode/Swift tools floors, products (`StreamAgentsCore`, `StreamAgentsUI`, `StreamAgentsVoice`, `StreamAgentsA2UI`, `StreamAgentsOpenUI`), and iOS floors in `swift.md --section "Install the Swift and iOS AI SDK (Swift Package Manager)"`.
- Voice is an SPM package trait (`Voice`): leaving it off keeps WebRTC out of a text-only app (`swift.md --section "Swift AI Agent SDK FAQ"`).
- `Info.plist`: add `NSCameraUsageDescription`, `NSPhotoLibraryUsageDescription`, `NSMicrophoneUsageDescription`, and `NSSpeechRecognitionUsageDescription` (plus any device-tool permission); a missing key crashes at runtime.

## 3. iOS-Specific Rules & Pitfalls

1. **One `StreamAgents` client per app**, created at launch: call `setUser` with an async backend token closure, `clearUser()` on sign-out, and reuse existing Chat/Video clients when present (`swift.md --section "Connect a user session"`).
2. **State ownership & closing:** Hold `AgentSessionState` in `@StateObject` (or inside an `ObservableObject` owned by `@StateObject`) - never in `body` or a SwiftUI `View.init`. Call `close()` on disappear unless the chat is resumable (`closeOnDispose: false`). `AgentSessionState` and `VoiceState` are `ObservableObject`s, not `@Observable` macro types (`state-integration.md`).
3. **Customization order:** `AIAppearance` -> `AgentSessionComponentFactory` slots -> `MessageList` + `MessageComposer` -> custom SwiftUI views on `AgentSessionState` (`theming-and-customization.md`, `ui.md`). In UIKit, host in `UIHostingController`.
4. **Conversation list:** Query/search sessions, resume by ID with `.id(sessionId)` on the view, and start new chats lazily (`lazy: true`) (`state-integration.md`, `session-history-and-forking.md`).
5. **Voice:** Switch `AgentSessionView` <-> `VoiceView` using `state.voice` (or standalone `VoiceState`), customized via the voice view factory (`swift.md --section "Add real-time voice on iOS"`, `voice-ui.md`). Never keep a composer active during a call. Keep `StreamChat` and `StreamVideo` imports in separate files when both are used.
6. **Device tools, OAuth & Generative UI:** Pass `tools` on both create and resume (`swift.md --section "Add on-device client tools"`). Connector OAuth uses `ASWebAuthenticationSession` via the SDK helper with a callback scheme and reverse-domain return URL (`connectors/user-connection.md`). Hold `AIUIHost` alongside `AgentSessionState` in the same `ObservableObject`, give async-loading cards a fixed height, and import `StreamAgentsA2UI` / `StreamAgentsOpenUI` in each file using them (`generative-ui.md`).
7. **Migrating off Chat AI or legacy Agents packages:** Replace the old conversation type/view with `AgentSessionState` + `AgentSessionView`, move to `GetStream/stream-agents-swift`, and remove the old package in the same change.
8. **Source fallback:** When docs lack a Swift detail, inspect the resolved SPM checkout's sources and demo app.

## 4. Verify Before Stopping

- `Package.resolved` pins `stream-agents-swift` at the version in `swift.md` or later (no Chat AI or legacy package), the project builds, and no secrets exist in the app target.
- Streaming replies, Stop, offline banner, approvals/device tools, voice toggle (if requested), and Generative UI (if requested) work.
- `getstream agents simulate <name>` passes and the channel check in `stream-agents` skill matches the screen.
