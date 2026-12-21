# Stream for AI coding agents

Build with [Stream](https://getstream.io) Chat, Video, Activity Feeds, Moderation, and Agents from your AI coding agent. Skills are organized by **product** so your agent loads focused guidance for the exact product you are building across React / Next.js, React Native / Expo, Swift / iOS, Kotlin / Android, Flutter, Unity, Unreal, and all 7 server languages (Node/TS, Go, Python, Java, Ruby, PHP, .NET). The Stream MCP server signs in with your Stream account and lets the agent list your apps and call the Stream API on them.

Full documentation lives at [getstream.io/agent-skills](https://getstream.io/agent-skills/) - start with the [Quickstart](https://getstream.io/agent-skills/docs/quickstart/), or read up on [how the skills compare to MCP](https://getstream.io/agent-skills/docs/concepts/skills-vs-mcp/).

## Install

### Claude Code

```
/plugin marketplace add GetStream/agent-skills
/plugin install getstream@getstream
```

Then run `/mcp` and sign in to the `getstream` server.

### Cursor

Open **Customize**, search for Stream, and select **Install**. Sign in to the `getstream` MCP server when Cursor asks.

### Gemini CLI

```bash
gemini extensions install https://github.com/GetStream/agent-skills
```

Then run `/mcp auth getstream` and sign in.

### Antigravity

```bash
agy plugin install https://github.com/GetStream/agent-skills
```

Then open `/plugin`, expand **getstream** under Installed, and choose **Sign in**.

### Any agent, with the Stream CLI

Install the [Stream CLI](https://getstream.io/cli/docs/install/):

```bash
curl -fsSL https://getstream.io/cli.sh | bash
```

The CLI is also available as an npm package for Node.js 22.15 or newer: `npm install -g @stream-io/cli`.

Then install the skills:

```bash
getstream skills
```

With no arguments, it installs every skill below. To install a subset, name the product skills, such as `getstream skills stream-chat stream-video`; the `stream` router skill is installed alongside them. Run `getstream skills -h` for installation options. To set up a project (auth, org/app selection, credentials), run `getstream init`.

Step-by-step instructions are in the [installation guide](https://getstream.io/agent-skills/docs/installation/).

## Skills

Use `/stream` for generic routing and CLI operations, or invoke a product skill directly by name.

| Skill | Use for |
|---|---|
| [`/stream`](https://getstream.io/agent-skills/docs/skills/stream/) | Start here: routes requests to the right product skill, runs `getstream` CLI commands for data queries, app config, and docs lookup, and provides a 7-language server SDK quick reference |
| `/stream-chat` | Stream Chat messaging across all 7 Client SDKs (React, React Native, Swift/iOS, Android, Flutter, Unity, Unreal) and all 7 Server SDKs, including custom UI/design matching, Sendbird migrations, and legacy `stream-chat-*` server SDK migrations |
| `/stream-video` | Stream Video & Audio calling, livestreams, audio rooms, screen sharing, CallKit/VoIP ringing, and pre-launch integration reviews across all 6 Client SDKs (React, React Native, Swift/iOS, Android, Flutter, Unity) and all 7 Server SDKs (`video/api`) |
| `/stream-feeds` | Stream Activity Feeds v3 timelines, follows, reactions, threaded comments, and notifications across all 5 Client SDKs (React, React Native, Swift/iOS, Android, Flutter) and all 7 Server SDKs, plus full Feeds v2 -> v3 migrations |
| `/stream-moderation` | Stream Moderation across all 7 Server SDKs and CLI: flagging, review actions, automod configs, blocklists, and raw-body HMAC-SHA256 webhook signature verification |
| `/stream-agents` | Stream Agents across all 12 Client and Server SDKs (React, RN, Swift, Kotlin, Flutter, TypeScript, Python, Go, Ruby, PHP, .NET, Rust) and the `getstream agents` CLI |
| `/stream-security-audit` | Read-only security audit of an SDK or library, Stream's or any other: 160 explicit checks, verified findings, a calibrated report, and a coverage ledger |

`stream-builder` and `stream-docs` are deprecated and kept temporarily only for older CLI installations (`<= v1.25.2`); newer CLIs skip them automatically and map legacy skill names to the product skills above.

## What your agent can do

- **Build Stream Chat anywhere** - drop prebuilt or custom-styled messaging into React, React Native/Expo, Swift/iOS, Android, Flutter, Unity, or Unreal, migrate from Sendbird, or upgrade legacy `stream-chat-*` backends (`/stream-chat`)
- **Build Stream Video & Livestreams** - wire 1:1 calling, group meetings, audio rooms, livestreams, and CallKit/VoIP ringing across web, mobile, and Unity, or run a pre-launch integration review (`/stream-video`)
- **Build Activity Feeds v3** - wire headless timelines, self-follow/follow controls, reactions, threaded comments, and notifications across web, mobile, and 7 server SDKs, or plan a Feeds v2 -> v3 migration (`/stream-feeds`)
- **Configure Moderation & Webhooks** - set up flagging, blocklists, automod configs, moderator actions, and raw-body HMAC-SHA256 webhook handlers across all 7 server SDKs (`/stream-moderation`)
- **Build & deploy Stream Agents** - scaffold `agent.yaml` folders, `RunDispatch` tool workers, generative UI, voice agents, connectors, and evals across 12 SDKs (`/stream-agents`)
- **Query live data & configure apps** - run `getstream api`, `getstream webhook`, `getstream ingress`, `getstream token`, and `getstream docs` directly from your agent (`/stream`)
- **Security-audit an SDK** - walk 160 explicit checks and emit a calibrated report with a coverage ledger (`/stream-security-audit`)

## What gets installed

Skills are Markdown instructions and supporting files. The Stream MCP server is hosted by Stream at `https://mcp.getstream.io/mcp`.

The plugins do not include the `getstream` CLI, which skills use for data queries, app config, and SDK docs (`getstream docs`). When a skill needs it and it is not installed, the `stream` skill asks you, then runs Stream's install script (`curl -fsSL https://getstream.io/cli.sh | bash`). Tool permissions are managed by your agent harness.

## Network access and privacy

The skills and plugins connect to:

- **Stream MCP server** (`mcp.getstream.io`), once you sign in with your Stream account.
- **Stream API**, through the `getstream` CLI.
- **Docs and SDK source**: skills fetch Stream SDK docs via `getstream docs` (`getstream.io`) and SDK source from `github.com` / `raw.githubusercontent.com` when needed.
- **Feeds migration**: when a sample is needed, the skill writes a temporary `fetch_sample.py` into the working directory and deletes it after the run. That script reads `STREAM_API_KEY` and `STREAM_API_SECRET` from the environment, signs a short-lived token locally, and reads activities from the Stream v2 API (`api.stream-io-api.com`). The secret itself is never sent.
- **Security audit**: reads the audited code locally and sends nothing to Stream.

Stream's [privacy policy](https://getstream.io/legal/privacy/) covers the data sent to Stream.

## Contributing

How the skills route requests, the repository layout, and how to check the plugin are in [`CONTRIBUTING.md`](CONTRIBUTING.md).
