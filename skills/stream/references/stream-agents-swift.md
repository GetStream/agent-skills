# Stream Agents - Swift / iOS Quick Reference

SwiftUI chat, real-time voice, device tools, and A2UI/OpenUI generative UI on iOS using `StreamAgentsUI`, `StreamAgentsVoice`, `StreamAgentsA2UI`, and `StreamAgentsOpenUI`.

## Install & Setup

Requires **iOS 15+** (`StreamAgentsOpenUI` requires **iOS 17+**) and **Xcode 26+** (`swift-tools-version:6.1`).

```swift
// Package.swift -- standalone repo per quickstart.md (monorepo https://github.com/GetStream/Agents.git from 0.9.0 has same products)
platforms: [.iOS(.v15)],
dependencies: [
    .package(url: "https://github.com/GetStream/stream-agents-swift.git", from: "0.9.1", traits: ["Voice"]), // omit traits for zero WebRTC
],
targets: [.target(name: "MyApp", dependencies: [
    .product(name: "StreamAgentsUI", package: "stream-agents-swift"),     // re-exports StreamAgentsCore
    .product(name: "StreamAgentsVoice", package: "stream-agents-swift"),  // needs "Voice" trait
    .product(name: "StreamAgentsA2UI", package: "stream-agents-swift"),   // A2UI 1.0 (iOS 15+)
    .product(name: "StreamAgentsOpenUI", package: "stream-agents-swift"), // OpenUI 1.0 (iOS 17+)
])]
```

- **Info.plist** (missing keys crash on first tap): `NSCameraUsageDescription`, `NSPhotoLibraryUsageDescription`, `NSMicrophoneUsageDescription`, `NSSpeechRecognitionUsageDescription` (plus tool keys like `NSLocationWhenInUseUsageDescription`).
- **Theme:** set `InjectedValues[\.aiAppearance] = AIAppearance(tokens: tokens)` once at launch on `@MainActor`.

## Client Init & Auth

One `StreamAgents` singleton at launch with a Stream `TokenProvider` closure backed by your server. Never embed `STREAM_API_SECRET`.

```swift
import StreamAgentsCore
import StreamChat

@MainActor final class AgentContainer {
    let agents = StreamAgents(apiKey: Config.streamAPIKey)

    func signIn(user: AppUser) {
        agents.setUser(User(id: user.id, name: user.name)) { completion in
            Task {
                do { completion(.success(try Token(rawValue: try await yourBackend.fetchAgentToken()))) }
                catch { completion(.failure(error)) }
            }
        }
    }
    // Optional before first session: agents.use(existingChatClient); agents.use(existingStreamVideo)
    func signOut() { agents.clearUser() } // Handed-over clients stay connected.
}
```

## Drop-In Chat UI

Create `AgentSessionState` inside `StateObject(wrappedValue:)` (never in `body`) and call `await state.close()` in `.onDisappear` (no `deinit`). Give navigation destinations `.id(sessionID ?? "new-session")`.

```swift
import StreamAgentsCore
import StreamAgentsUI
import SwiftUI

struct ConversationScreen: View {
    @StateObject private var state: AgentSessionState
    init(agents: StreamAgents, sessionID: String? = nil) {
        _state = StateObject(wrappedValue: AgentSessionState.create(
            closeOnDispose: false, startsImmediately: sessionID != nil,
            signIn: AIWebAuthentication.signIn(callbackURLScheme: "com.example.assistant")
        ) {
            if let sessionID { return try await agents.sessions.resume(sessionID) }
            var opt = SessionOptions(); opt.returnURL = URL(string: "com.example.assistant:/connected")
            return try await agents.agent("my-agent").sessions.create(opt)
        })
    }
    var body: some View { AgentSessionView(state: state).onDisappear { Task { await state.close() } } }
}
```

## Custom UI & State Layer

`AgentSessionState` is a `@MainActor ObservableObject`: observe directly with `@StateObject` / `@ObservedObject`.

```swift
struct CustomChatView: View {
    @ObservedObject var state: AgentSessionState
    @State private var text = ""
    var body: some View {
        VStack {
            ScrollView { ForEach(state.messages) { msg in Text(msg.text) } }
            HStack {
                TextField("Ask anything", text: $text)
                Button(state.status.isBusy ? "Stop" : "Send") {
                    if state.status.isBusy { state.interrupt() } else { state.createResponse(text); text = "" }
                }
            }
        }
    }
}
// Session list (skip incognito rows with empty conversationID):
// let page = try await agents.sessions.query(filter: .projectID("support"), sort: [.pinned, .lastMessageAt()], limit: 50)
// let visible = page.items.filter { !$0.conversationID.isEmpty } // also .search(), .pin(), .unpin()
```

## Client Tools, Voice & Generative UI

List every device tool under `tools:` in `agent.yaml`, and pass `tools:` to both `sessions.create(SessionOptions(tools:))` and `sessions.resume(id, tools:)`. Executor rule: with `approval` -> omit `executor`; without `approval` -> `executor: .client` + `displayTitle`.

```swift
import StreamAgentsA2UI
import StreamAgentsCore
import StreamAgentsOpenUI // iOS 17+ only; use AIUIHost<A2UIRenderer> on iOS 15-16
import StreamAgentsUI
import StreamAgentsVoice
import SwiftUI

let locationTool = AgentTool(
    name: "get_location", description: "Read current coordinates.",
    parameters: .strings(["reason": "why needed"], required: ["reason"]),
    displayTitle: "Checking where you are", approval: .init(title: "Share your location?", reasonArgument: "reason")
) { _ in "37.7749, -122.4194" } // Request CLLocationManager permission & read live coordinates.

@MainActor final class AgentModel: ObservableObject {
    let state: AgentSessionState
    let ui: AIUIHost<AIUIRendererPair<A2UIRenderer, OpenUIRenderer>>
    init(agents: StreamAgents) {
        let s = AgentSessionState.create { try await agents.agent("my-agent").sessions.create(SessionOptions(tools: [locationTool])) }
        self.state = s
        self.ui = AIUIHost(components: []) { A2UIRenderer(); OpenUIRenderer() } send: { [weak s] a in s?.createResponse(a.label, uiAction: a.json) }
    }
}

struct ChatAndVoiceView: View {
    @StateObject private var model: AgentModel
    @State private var inVoice = false
    init(agents: StreamAgents) { _model = StateObject(wrappedValue: AgentModel(agents: agents)) }
    var body: some View {
        Group {
            if inVoice { VoiceView(state: model.state.voice, autoStart: true).onDisappear { model.state.voice.hangUp() } } // hangUp keeps chat; end closes all
            else { AgentSessionView(state: model.state, ui: model.ui).toolbar { Button("Voice") { inVoice = true } } }
        }.onDisappear { Task { await model.state.close() } }
    }
}
```

## Common Pitfalls

- **Always call `await state.close()`:** `AgentSessionState` has no `deinit`; skipping it leaks sockets and network monitors.
- **Do not wrap `AgentSessionState` or `VoiceState` in `@Observable`:** `@Observable` will not forward `@Published` changes.
- **Enable the `Voice` trait** in SPM for `StreamAgentsVoice`, and keep `StreamChat` / `StreamVideo` imports in separate files.
- **No `StreamChatAI` / `stream-chat-swift-ai`:** ask via `state.createResponse` (never `ChatClient`), and add no manual reconnect loops.
- **Pass `tools:` on `sessions.resume(id, tools:)`** too, or resumed sessions cannot invoke device tools.

## Deeper Docs

- Local docs: `d=$(getstream docs agents)` (`$d/quickstart.md`, `$d/state.md`, `$d/ui.md`, `$d/sessions.md`, `$d/tool-calling-and-dispatch.md`)
- Platform runbook: `skills/stream-swift/stream-agents.md`
