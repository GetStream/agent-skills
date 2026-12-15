# Stream Swift - Stream Agents Runbook

Use this for any iOS AI assistant, support bot, copilot, RAG chat, generative UI, or voice agent. Build on **Stream Agents** (`StreamAgentsUI`, `StreamAgentsVoice`) - never `StreamChatAI`, `StreamChatA2UI`, `StreamChatOpenUI`, `stream-chat-swift-ai`, or a custom `/chat` proxy.

**Docs are the source of truth.** Shared rules, topic map, and CLI commands live in `stream-agents` skill (`SKILL.md`). Fetch the Swift-only docs via CLI:

```bash
d=$(getstream docs agents/swift)
```

Start with `$d/swift.md` and `$d/INDEX.md`, then read only the page you need (`$d/quickstart.md`, `$d/ui.md`, `$d/state.md`, `$d/auth.md`). You can skip unrelated Chat/Video/Feeds sections of `SKILL.md`.

## 1. Agent, Credentials & Starter Project

1. For credentials without an account: `getstream init --guest` ($5 Agents credit; reclaim later with `getstream login --reclaim`) + `getstream env --target ios`. Never put `STREAM_API_SECRET` or model keys in the app target.
2. **New iOS project:** Run `getstream init --sdk swift-ios --template text` (or `--template voice`) to scaffold a working SwiftUI Xcode project in `ios/` with packages pre-wired. Never hand-write a `project.pbxproj`.
3. Create/sync the agent: `getstream agents init <name> --template text` (or `voice`), replace template files, then `getstream agents sync <name>` and `getstream agents test <name>`. List existing agents with `getstream agents api ListAgentConfigs`.

## 2. Packages & Xcode Setup (Read `$d/swift.md`)

- SPM repo: `https://github.com/GetStream/stream-agents-swift.git`, **Up to Next Major from `0.9.1`** (requires **Xcode 26+**, `swift-tools-version:6.1`).
- Products: `StreamAgentsUI` (re-exports `StreamAgentsCore`, iOS 15+), `StreamAgentsVoice` (iOS 15+, requires package trait **`Voice`**: `traits: ["Voice"]`), `StreamAgentsA2UI` (iOS 15+), `StreamAgentsOpenUI` (iOS 17+).
- Leaving the `Voice` trait off keeps `stream-video-swift` and WebRTC out of text-only apps. If the app already pins `stream-video-swift` below 1.54.0, raise it and report the change.
- `Info.plist`: add `NSCameraUsageDescription`, `NSPhotoLibraryUsageDescription`, `NSMicrophoneUsageDescription`, `NSSpeechRecognitionUsageDescription` (plus any device-tool permissions) to avoid runtime crashes.

## 3. iOS-Specific Rules & Pitfalls

1. **One `StreamAgents` client per app**, created at launch (`setUser` with a backend token closure, `clearUser()` on sign-out). Reuse existing Chat/Video clients via `agents.use(_:)`.
2. **State ownership & closing:** Create `AgentSessionState.create` inside `@StateObject` (or an `ObservableObject` owned by `@StateObject`) - never in `body` or view `init`. Call `await state.close()` on `.onDisappear` (pass `closeOnDispose: false` for resumable chats). Observe `AgentSessionState` and `VoiceState` as `ObservableObject` (`@StateObject` / `@ObservedObject`, not `@Observable`).
3. **Customization order:** `AIAppearance` (`InjectedValues[\.aiAppearance]`) -> `AgentSessionComponentFactory` slots -> `MessageList` + `MessageComposer` -> custom SwiftUI views on `AgentSessionState`. Host in UIKit via `UIHostingController`.
4. **Conversation list:** Query with `agents.sessions.query` / `search`, resume with `sessions.resume(id)` + `.id(sessionID)`, and start new chats with `startsImmediately: false`.
5. **Voice:** Switch between `AgentSessionView(state:)` and `VoiceView(state: state.voice, autoStart: true, ...)` (or standalone `VoiceState`). Customize via `VoiceViewFactory`. Never keep a composer active during a call. Keep `StreamChat` and `StreamVideo` imports in separate files if both are used.
6. **Device tools, sign-ins, and Generative UI:** Pass `tools` to both `SessionOptions(tools:)` and `sessions.resume(id, tools:)`. For connector OAuth, use `AIWebAuthentication.signIn(callbackURLScheme:)` + reverse-domain `returnURL`. Keep `AIUIHost` alongside the state in the same `ObservableObject` (fixed height for async-loading cards; import `StreamAgentsA2UI` / `StreamAgentsOpenUI` explicitly in each file).
7. **Migrating off `StreamChatAI` / legacy Agents packages:** Replace `AIConversation` / `AIConversationView` with `AgentSessionState` + `AgentSessionView`, move to `stream-agents-swift` `from: "0.9.1"`, and remove `StreamChatAI` / `stream-chat-swift-ai` in the same change.
8. **Source fallback:** When docs lack a Swift detail, inspect the resolved `stream-agents-swift` SPM checkout (`Sources/StreamAgents*` and `DemoApp/SwiftAssistant`).

## 4. Verify Before Stopping

- `Package.resolved` pins `stream-agents-swift` `>= 0.9.1` (no `StreamChatAI` or legacy packages), the project builds, and no secrets exist in the app target.
- Streaming replies, Stop, offline banner, approvals/device tools, voice toggle (if requested), and Generative UI (if requested) work cleanly.
- `getstream agents simulate <name>` passes and the channel check in `stream-agents` skill matches the screen.
