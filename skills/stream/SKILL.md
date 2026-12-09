---
name: stream
description:
  "Stream overview, CLI, and router for Chat, Video, Feeds, Moderation, and
  Agents. Use for any Stream task: building or integrating Stream into web, iOS,
  Android, React Native, Flutter, Unity, or Unreal apps, building voice or text
  AI agents with Stream Agents, querying Stream data, running getstream CLI
  commands, looking up Stream SDK docs, migrating (from Sendbird, Feeds v2 to
  v3, or a legacy server-side SDK to the generated one), or security-auditing an
  SDK or library. Routes to the right skill."
license: See LICENSE in repository root
metadata:
  author: GetStream
---

# Stream

Stream (getstream.io) provides APIs and SDKs for adding Chat, Video (calls and
livestreaming), Activity Feeds, and Moderation to apps. A Stream account has
organizations; an organization has apps; an app has one or more API key + secret
pairs. All data - users, channels, calls, feeds - is scoped to an app. Client
SDKs cover React, iOS, Android, React Native, Flutter, Unity, and Unreal;
server-side SDKs mint user tokens and call the same API. Most client SDKs
provide UI kits.

You can build and run AI agents with Stream Agents.

## The CLI

The `getstream` CLI is the base tool for everything account- and data-side:
authenticating, onboarding a project (org, app, credentials), calling any API
endpoint, obtaining credentials, minting user tokens, reading the docs, and
installing the other Stream skills. Don't work from memory of it - run
`getstream -h` and `getstream <command> -h` and follow what they print.

If the `getstream` command is missing, ask the user before installing it:

```bash
curl -fsSL https://getstream.io/cli.sh | bash
getstream --version
```

Alternatively, the user can install the CLI from getstream.io/cli. Ensure the
CLI is up-to-date with `getstream update`.

`getstream init` and `getstream login` can open a browser for a user to sign in,
even in non-interactive terminals. Check login with `getstream status`.

If the user has no Stream account or credentials yet, provision a temporary
guest organization and app with $5 in Agents credit (no login required) and
write its API key (and secret for server targets) into the project's env file:

```bash
getstream init --guest
getstream env --target web   # writes STREAM_API_KEY + STREAM_API_SECRET to .env (see `getstream env -h` for vite, next, ios, android, flutter)
```

`getstream init --guest` prints and saves a one-time claim URL so the user can
adopt the app into their own Stream account later with `getstream login --reclaim`,
keeping the same credentials and data. Tell the user when you use a guest app.

## Generated code

Don't edit generated source code, not even to fix a bug or get a build to
pass. The next generator run overwrites the edit, and the real fix is never
made. Reading it is fine. Recognize it by:

- a header such as `Code generated`, `DO NOT EDIT`, `@generated` or
  `auto-generated`;
- a `generated/` or `gen/` folder, or a suffix such as `*.g.dart`,
  `*.freezed.dart`, `*.pb.*` or `*.generated.h`;
- OpenAPI models and API clients. Many Stream SDKs generate theirs from the
  API spec.

Change what the code is generated from instead (the spec, a template, the
generator's config) and rerun the generator the project uses. Or put the
hand-written code in a separate file: an extension, a wrapper, or a subclass.
When the generator or its input isn't in this project, as with an installed
SDK, stop and tell the user which generated file is wrong and why.

## Routing

First match wins:

1. **Build an AI agent** with no app around it (the agent folder, knowledge,
   tools, a phone line, a server-side integration): refer to
   `getstream docs agents`. Quickstart and index are good starting points, and
   agents-docs-map.md maps a request to its page and section. An app that
   shows the agent is platform work (2).

2. **Work on an app for a specific platform** (build, integrate, audit,
   upgrade): use the platform-specific skill.
   - stream-react (React / Next.js)
   - stream-react-native (React Native / Expo)
   - stream-swift (iOS / SwiftUI / UIKit)
   - stream-android (Kotlin / Compose)
   - stream-flutter
   - stream-unity (Chat and Video)
   - stream-unreal (Chat only)

   For a review or audit of an existing integration ("is this ready for
   production?", "prepare for the integration review"), read
   integration-review.md together with the platform skill. A security audit of
   SDK or library code itself (find vulnerabilities, threat-model it, re-check a
   security report), for Stream's SDKs or any other, is not integration work:
   use stream-security-audit skill.

   Install a missing skill with `getstream skills <name>`, then follow it
   (`getstream skills` alone installs every skill; an older CLI installs only
   stream, stream-builder and stream-docs, so `getstream update` first). For a
   web app, or a generic app, pick stream-react. A framework beats an OS: "an
   Unreal chat app for iOS" is stream-unreal.

   AI work is the exception to that default. When the request names an AI
   feature (an AI assistant, a chatbot, a voice agent, generative UI) but no
   platform, and the working directory doesn't show one (an `.xcodeproj`, a
   `build.gradle`, a `pubspec.yaml`, a `package.json`), ask which platform
   before routing. The Agents UI SDKs differ by platform, so a build started on
   the wrong one is thrown away.

   Every AI feature in an app is built on Stream Agents, even when the request
   only says "chatbot", "assistant", "agent" or "voice agent": the agent runs on
   Stream, and the app shows it with the Agents SDK's own UI (`AgentSessionView`
   / `AgentSessionScreen`). Don't build it on the Chat SDK's AI components. The
   platform skill's stream-agents.md builds the app; agents-docs-map.md maps
   each request to the Agents docs page and section, for every SDK. Configure
   the agent from its folder (agents-docs-map.md, "Rules every client
   follows"). React, iOS, Android and Flutter have voice calls with the agent;
   React Native has a voice mode on dictation and text-to-speech instead. Unity
   and Unreal have no Agents client SDK - tell the user before building.

3. **Migrate Feeds v2 to v3:** use stream-feeds-migration skill.
4. **Migrate a server-side SDK** from a legacy hand-written one
   (`stream-chat-go`, `stream-chat-python`, `stream-chat-ruby`,
   `stream-chat-php`, `stream-chat-java`, `stream-chat-net`) to the generated
   OpenAPI SDK: use stream-backend skill.
5. **Migrate from Sendbird:** use the platform-specific skill to migrate the
   code; to move the data itself (users, channels, message history), read
   sendbird-data-migration.md.
6. **Docs / "how does X work" questions:** use the `getstream docs` command,
   with an id from `getstream docs list`. In a command substitution like
   `$(getstream docs <id>)` don't add `2>&1`. The path you need is on stdout. On
   a wrong id stdout is empty and the error goes to stderr, so a bare
   `ls $(getstream docs <id>)` lists the current directory instead. Check the
   result first: `d=$(getstream docs <id>) && ls "$d"`.
7. **Query or mutate app data** ("list channels", "any flagged messages?",
   one-off API calls): use the `getstream api` command.
8. **Genuinely ambiguous:** ask.
