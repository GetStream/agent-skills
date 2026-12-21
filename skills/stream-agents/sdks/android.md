# Stream Android - Stream Agents Runbook

Build Android AI assistants, copilots, generative UI, and voice agents on **Stream Agents** (`io.getstream:stream-agents-android-ui`, plus its voice, A2UI and OpenUI artifacts) - never the Chat SDK's AI artifacts (`stream-chat-android-ai-*`) or a custom `/chat` proxy.

**Docs lead:** Read the Kotlin hub page first, write the code from it, then verify what it does not show in ONE search (other pages by section: `ui.md`, `state.md`, `auth.md`):

```bash
cat "$(getstream docs agents/kotlin kotlin.md)"   # install, sign in, session, Compose screen, device tools, voice
getstream docs search agents/kotlin "<A> <B> <C>" --limit 6
```

## Setup & Artifacts

- Credentials: `getstream init --guest`, `getstream env --target android`, `getstream token <user_id> --ttl 2h`. Never embed `STREAM_API_SECRET` or model keys in the app.
- Use the Stream Maven repository (`stream-io-repo.com`), never Maven Central. Pin every Agents artifact to one shared version, the one `kotlin.md --section "Install the Kotlin AI Agent SDK"` gives. The UI artifact is required; voice, A2UI and OpenUI are optional.
- The SDK level, Kotlin and Compose floors are in the same section. If the app also uses Stream Video and Gradle reports a version conflict, raise the app's Video version and report the change.
- Manifest: the internet permission, record audio (or turn voice dictation off on the composer, `ui.md`), camera for video calls, and your application class.

## Non-Negotiable Android Pitfalls

1. **One client per app**, created in the application class with the application context: without the context, resumed sessions break (`kotlin.md --section "Sign in and open a session"`). Set the user at sign-in and at cold start, and clear it on sign-out. A user's name is a non-null string: pass an empty string, never null. Hand an existing Video client to it. Chat and Agents share type names (user, token provider, message list, composer): alias the imports that collide.
2. **State lifecycle and insets:** Create session state with the SDK's remember function, or in a view model on its scope, which a generative UI host requires. Keep it open on dispose for resumable chats, pass window insets when the screen sits in an existing scaffold, and host it in a Compose view in XML apps (`state-integration.md`, `ui.md`).
3. **Customization order:** Theme and string resources -> component factory slots -> the message list and composer on their own -> custom UI on the session state (`theming-and-customization.md`).
4. **Conversation list:** Query or search the agent's sessions and keep the rows that have a conversation id. Key the screen by session id, with a fixed key for a new session. Delete a new session that never got a message when its view model is cleared (`session-history-and-forking.md`, `state.md`).
5. **Voice:** Give the voice state the same key and the same session, and switch between the session screen and the voice screen (`kotlin.md --section "Voice calls on Android"`, `voice-ui.md`). Never show a composer during a call.
6. **Device tools, OAuth and Generative UI:** Pass tools on create and on resume, with the application context, never an activity (`kotlin.md --section "Add on-device client tools"`). Connector sign-in runs in an auth tab or a custom tab, which needs a queries entry in the manifest (`connectors/user-connection.md`). Keep the generative UI host in the view model and guard against partial JSON arguments while a tool call streams (`generative-ui.md`).
7. **Local dev and migration:** The emulator reaches your machine at `10.0.2.2`; a device uses the LAN IP, which needs the local network permission on SDK 37+ and cleartext allowed in debug for plain HTTP. Migrating off the Chat AI artifacts: swap the old conversation type for session state and the session screen, and remove every `stream-chat-android-ai-*` artifact.
