# Stream Agents - Flutter Quick Reference

Flutter chat, real-time voice, device tools, and A2UI/OpenUI generative UI using `stream_agents_ui` and `stream_agents_voice`.

## Install & Setup

Requires **Dart 3.12+** and **Flutter 3.44+**. Do not add `stream_agents_core`, `stream_chat`, or `stream_video_flutter` manually.

```bash
flutter pub add stream_agents_ui                       # ^0.9.0 (re-exports stream_agents_core, zero WebRTC)
flutter pub add stream_agents_voice permission_handler # ^0.9.0 (re-exports stream_agents_ui + Stream Video)
flutter pub add flutter_web_auth_2                     # only for per-user OAuth connectors
# Generative UI ONLY (only place stream_chat_flutter_ai is used):
flutter pub add stream_chat_flutter_ai stream_chat_flutter_ai_a2ui stream_chat_flutter_ai_openui
```

- **Startup hook (mandatory):** call `WidgetsFlutterBinding.ensureInitialized(); StreamAgentsFlutter.ensureInitialized();` before `runApp`.
- **Permissions:** Android `RECORD_AUDIO`, `MODIFY_AUDIO_SETTINGS`, `BLUETOOTH_CONNECT`, `INTERNET`, `ACCESS_NETWORK_STATE`; iOS `NSMicrophoneUsageDescription` (plus camera/photos/speech keys if used).
- **Theme:** new apps use `AITheme.light().toThemeData()` / `.dark()` / `.brand(primary:)`; existing apps add `AITheme` + `VoiceTheme` to `ThemeData.extensions`.

## Client Init & Auth

One `StreamAgents` singleton at launch. Dart's `setUser` takes an async token function (never a raw string). Never embed `STREAM_API_SECRET`.

```dart
import 'package:flutter/widgets.dart';
import 'package:stream_agents_ui/stream_agents_ui.dart';

final agents = StreamAgents(apiKey: 'your_api_key');

void setUpAgents() { WidgetsFlutterBinding.ensureInitialized(); StreamAgentsFlutter.ensureInitialized(); }
void signIn(String userId) => agents.setUser(StreamUser(id: userId), token: () async => yourBackend.fetchAgentToken());
// Optional before first session: agents.useChat(existingChat); agents.useVideo(existingVideo);
void signOut() => agents.clearUser(); // Handed-over clients stay connected.
```

## Drop-In Chat UI

Own `AgentSessionController` as a `late final` field in `State` (never in `build`) and call `dispose()` in `State.dispose`. Dart has no `sessions.resume` -- pass `sessionId:` to attach with history.

```dart
import 'package:flutter/material.dart';
import 'package:stream_agents_ui/stream_agents_ui.dart';
import 'session.dart';

class AgentChatScreen extends StatefulWidget {
  const AgentChatScreen({super.key, this.sessionId});
  final String? sessionId;
  @override State<AgentChatScreen> createState() => _AgentChatScreenState();
}

class _AgentChatScreenState extends State<AgentChatScreen> {
  late final _session = AgentSessionController(
    agents: agents, agent: 'my-agent', sessionId: widget.sessionId,
    closeOnDispose: false, lazy: widget.sessionId == null, // lazy deletes empty unsent sessions on dispose
    options: const SessionOptions(returnUrl: 'com.example.assistant:/connected'),
    onSignIn: openConnectorSignIn, // FlutterWebAuth2(..., preferEphemeral: true)
  );
  @override void dispose() { _session.dispose(); super.dispose(); }
  @override Widget build(BuildContext context) =>
      Scaffold(appBar: AppBar(title: const Text('Agent')), body: AgentSessionView(controller: _session));
}
```

## Custom UI & State Layer

Customize via `AgentSessionView` slot builders (`topBarBuilder`, `emptyBuilder`, `messageComposerBuilder`, `errorBuilder`), standalone `MessageList` + `MessageComposer`, or `AgentSessionBuilder`.

```dart
AgentSessionBuilder(
  controller: _session,
  builder: (context, snapshot) {
    final busy = snapshot.status != AIConversationStatus.idle;
    return Column(children: [
      Expanded(child: ListView(children: [for (final m in snapshot.messages) Text(m.text)])),
      ElevatedButton(
        onPressed: () => busy ? _session.session?.interrupt() : _session.send('Hello'),
        child: Text(busy ? 'Stop' : 'Send'),
      ),
    ]);
  },
)
// Session list controller + direct query:
// final list = AIConversationListController(sessions: agents.agent('my-agent').sessions);
// await list.reload(); // Loads nothing until reload(); also setQuery, loadMore, pin, rename, delete
// final page = await agents.agent('my-agent').sessions.query(
//   filter: const SessionFilter.projectId('support'), sort: const [SessionSort.pinned, SessionSort.lastMessageAt()], limit: 20);
```

## Client Tools, Voice & Generative UI

Declare every device tool under `tools:` in `agent.yaml` and pass `SessionOptions(tools:)` on both new and `sessionId`-attached controllers. Executor rule: with `approval` -> omit `executor`; without `approval` -> `executor: ToolExecutor.client` + `displayTitle`.

```dart
import 'dart:async';
import 'dart:io' show Platform;
import 'package:flutter/material.dart';
import 'package:permission_handler/permission_handler.dart';
import 'package:stream_agents_voice/stream_agents_voice.dart';
import 'package:stream_chat_flutter_ai/stream_chat_flutter_ai.dart' as genui_ai;
import 'package:stream_chat_flutter_ai_a2ui/stream_chat_flutter_ai_a2ui.dart';
import 'package:stream_chat_flutter_ai_openui/stream_chat_flutter_ai_openui.dart';

final locationTool = AgentTool(
  name: 'get_location', description: 'Read current coordinates.',
  parameters: AgentTool.strings({'reason': 'why needed'}, required: ['reason']),
  displayTitle: 'Checking where you are',
  approval: const ToolApproval(title: 'Share your location?', reasonArgument: 'reason'),
  run: (_) async => '37.7749, -122.4194', // Check permission & respect AgentTool.cancelled.
);

// Voice toggle from AgentSessionView(controller: _session, onVoicePressed: () => openVoice(context, _session)):
void openVoice(BuildContext context, AgentSessionController session) {
  unawaited(Navigator.of(context).push<void>(MaterialPageRoute(
    builder: (route) => Scaffold(body: VoiceView(
      voice: session.voice, autoStart: true,
      onRequestPermission: () async => !Platform.isAndroid || (await Permission.microphone.request()).isGranted,
      onClose: () => Navigator.pop(route),
    )),
  )).whenComplete(session.voice.leave)); // leave() keeps chat; end() closes whole session
}

// Generative UI host (keep beside _session & dispose both; bridge via AgentSessionView(uiBuilder:)):
genui_ai.AIUIHost createUIHost(AgentSessionController s) => genui_ai.AIUIHost(
  renderers: [A2UIRenderer(), OpenUIRenderer()], components: const [],
  send: (a) => s.sendUIAction(AIUIAction(
    messageId: a.messageId, format: AIUIFormat(a.format), name: a.name, label: a.label, payload: a.payload,
  )),
);
```

## Common Pitfalls

- **Call `StreamAgentsFlutter.ensureInitialized()` at startup** or lifecycle and connectivity listeners never register.
- **Leave shared voice with `session.voice.leave()`:** calling `voice.end()` terminates the whole chat session.
- **Prefix `stream_chat_flutter_ai` (`as genui_ai`)** to avoid symbol clashes; keep `stream_chat_flutter` imports in separate files (or `hide` colliding exports).
- **Drop the old `stream_agents` (`0.7`/`0.8`) package:** use `stream_agents_ui` + `stream_agents_voice` `^0.9.0`.
- **Pass `initialData` on `LiveValue` streams** (`StreamBuilder(stream: lv.stream, initialData: lv.value, ...)`), and never ask via `channel.sendMessage`.

## Deeper Docs

- Local docs: `d=$(getstream docs agents)` (`$d/quickstart.md`, `$d/state.md`, `$d/ui.md`, `$d/sessions.md`, `$d/tool-calling-and-dispatch.md`)
- Platform runbook: `skills/stream-flutter/stream-agents.md`
