# Stream Swift - Stream Agents Runbook

Use for any iOS AI assistant, support bot, copilot, RAG chat, generative UI, or voice agent. Build on **Stream Agents** (`GetStream/stream-agents-swift`) - never the Chat SDK's AI package (`stream-chat-swift-ai`) or a custom `/chat` proxy.

**Docs lead:** Shared rules, topic map and CLI commands: the `stream-agents` skill (`SKILL.md`). Read the Swift hub page first, write the code from it, then verify what it does not show in ONE search:

```bash
cat "$(getstream docs agents/swift swift.md)"   # SPM install, session, SwiftUI view, device tools, voice (20 KB)
getstream docs search agents/swift "<A> <B> <C>" --limit 6
```

Other pages, by section: `quickstart.md`, `ui.md`, `state.md`, `auth.md`. You can skip unrelated Chat/Video/Feeds sections of `SKILL.md`.

## 1. Agent, Credentials & Starter Project

1. For credentials without an account: `getstream init --guest` ($5 Agents credit; claim it later with `getstream claim`) + `getstream env --target ios`. Never put `STREAM_API_SECRET` or model keys in the app target.
2. **New iOS project:** Run `getstream init --template swift-ios-text` (or `--template swift-ios-voice`) to scaffold a working SwiftUI Xcode project in `ios/` with packages pre-wired. Never write an Xcode project file by hand.
3. Create/sync the agent: `getstream agents init <name> --template text` (or `voice`), replace template files, then `getstream agents sync <name>` and `getstream agents test <name>`. List existing agents with `getstream agents api ListAgentConfigs`.

## 2. Packages & Xcode Setup (Read `swift.md`)

- SPM repository: `GetStream/stream-agents-swift`. The version rule, the Xcode and Swift tools floors, the products and their iOS floors are in `swift.md --section "Install the Swift and iOS AI SDK (Swift Package Manager)"`: never look a version up.
- Voice is a package trait: leaving it off keeps WebRTC out of a text-only app (`swift.md --section "Swift AI Agent SDK FAQ"`).
- `Info.plist`: add the camera, photo library, microphone and speech recognition usage strings (plus any device-tool permission); a missing one crashes at runtime.

## 3. iOS-Specific Rules & Pitfalls

1. **One client per app**, created at launch: set the user with a closure that fetches a backend token, clear it on sign-out, and hand existing Chat or Video clients to it (`swift.md --section "Connect a user session"`).
2. **State ownership and closing:** Create session state in a state object, or in an observable object that a state object owns - never in a view body or a view initializer. Close it when the view disappears, unless the chat is resumable and stays open. Session state and voice state are observable objects, not observation-macro types (`state-integration.md`).
3. **Customization order:** Appearance -> component factory slots -> the message list and composer on their own -> custom SwiftUI views on the session state (`theming-and-customization.md`, `ui.md`). In UIKit, host the SwiftUI view in a hosting controller.
4. **Conversation list:** Query or search the agent's sessions, resume one by id and give the view that id as its identity, and start a new chat that does not begin until its first message (`state-integration.md`, `session-history-and-forking.md`).
5. **Voice:** Switch between the session view and the voice view, on the session's own voice state or a standalone one, and customize it through the voice view factory (`swift.md --section "Add real-time voice on iOS"`, `voice-ui.md`). Never keep a composer active during a call. Keep Stream Chat and Stream Video imports in separate files when both are used.
6. **Device tools, sign-ins and Generative UI:** Pass tools both when a session is created and when it is resumed (`swift.md --section "Add on-device client tools"`). Connector OAuth uses the SDK's web authentication helper with a callback scheme and a reverse-domain return URL (`connectors/user-connection.md`). Keep the generative UI host next to the state in the same observable object, give async-loading cards a fixed height, and import the A2UI or OpenUI product in each file that uses it (`generative-ui.md`).
7. **Migrating off the Chat AI or legacy Agents packages:** Replace the old conversation type and view with session state and the session view, move to `GetStream/stream-agents-swift`, and remove the old package in the same change.
8. **Source fallback:** When the docs lack a Swift detail, inspect the resolved SPM checkout of the package: its sources and its demo app.

## 4. Verify Before Stopping

- `Package.resolved` pins `stream-agents-swift` at the version `swift.md` gives or later (no Chat AI or legacy package), the project builds, and no secrets exist in the app target.
- Streaming replies, Stop, offline banner, approvals/device tools, voice toggle (if requested), and Generative UI (if requested) work.
- `getstream agents simulate <name>` passes and the channel check in `stream-agents` skill matches the screen.
