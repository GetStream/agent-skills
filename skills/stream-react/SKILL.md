---
name: stream-react
description: "Build, integrate, audit, or upgrade Stream Chat, Video, Feeds, and Moderation in React / Next.js web apps - the default skill for web Chat, Video, and Feeds work. Scaffold a new app, add Stream to an existing project, review an integration, upgrade an SDK major, or migrate from Sendbird. Covers team messaging, DMs, video conferencing, livestreaming, and social feeds. For AI assistants, support bots, and voice agents on Stream Agents, use stream-agents skill directly (which pairs with this skill's stream-agents.md). Web React only - React Native uses stream-react-native."
license: See LICENSE in repository root
metadata:
  author: GetStream
---

# Stream React (web)

## Docs

Don't write Stream SDK code from memory. APIs change between majors, so your
memory is stale. Read the docs first, via the `getstream docs` command:

```bash
cat $(getstream docs chat-sdk/react)/INDEX.md
```

Client and UI: chat-sdk/react, video/react, activity-feeds/react, agents/react.
Node.js backend (e.g. Next.js routes): chat/node, activity-feeds/node,
moderation/node, agents/typescript. Previous majors are available too
(chat-sdk/react/v<major>). For Stream Agents, jump straight to stream-agents.md
and stream skill's agents-docs-map.md (`d=$(getstream docs agents/react)`).

Chat SDK majors can differ deeply (state, layout, configuration). Before any Chat
code, pin the installed major, read only that major's docs (never the unversioned
id on trust), and treat SDK names in this skill and in your memory as leads to
confirm there - follow chat-versions.md.

Video works the same way. Read the installed major with
`node -p "require('@stream-io/video-react-sdk/package.json').version"` and open
that major's docs with `getstream docs video/react/v<major>`. Without
`node_modules`, read the version from `package.json` and the lockfile. A new
project installs the npm `latest` dist-tag, and a prerelease only when the user
asks for it by name. Never bump an installed major.

## Setup

Start with `getstream init` (binds the working dir to a Stream app, existing or
new) and `getstream env` (credentials).

For new apps, Next.js + Tailwind + shadcn with the default theme is a good
choice unless the user says otherwise. Latest shadcn uses Base UI, not Radix: no
`asChild`, and don't wrap trigger components in `<Button>`.

Install the SDKs:

- Chat: `stream-chat stream-chat-react` (see chat-versions.md for which major)
- Video: `@stream-io/video-react-sdk`
- Feeds: `@stream-io/feeds-react-sdk`
- Stream Agents (AI assistants and agents): `@stream-io/stream-agents`
  `@stream-io/stream-agents-react` (stream-agents.md)
- Server-side: `@stream-io/node-sdk`

Don't bump an already-installed Stream major.

For app-wide `getstream api` writes, Development call-type creation, and the
Video `UpdateApp` `video_primary_use_case` label, follow stream skill's
`cli-shared-rules.md`.

## Auth and users

Tokens are minted server-side: a route (e.g. `/api/token`) uses the secret and
returns the token with the apiKey. The secret never reaches the client. An app
that already has auth or a token endpoint gets it extended, not a second one.

Start with a login screen. Don't auto-connect, don't hardcode user credentials,
don't seed demo users or content on app load. The token route upserts only the
requesting user. Keep credentials in React state, not localStorage, so two tabs
can be two users.

For Video call membership, role grants (`default`/`livestream`), user vs call
tokens, and server permission names (`ListPermissions`), follow stream skill's
`cli-shared-rules.md`.

## Building

Clients mount once, at the app shell. Don't `disconnectUser()` in a screen's
cleanup - it kills the client every other screen shares. Per-screen cleanup is
`channel.stopWatching()` or `call.leave()`.

Be careful with client initialization within React Strict Mode. Instead of using
an effect, use specialized hooks:

- Chat: `useCreateChatClient()`
- Feeds: `useCreateFeedsClient()`
- Video: `StreamVideoClient.getOrCreateInstance({ apiKey, user, tokenProvider })`
  in a `useEffect` at the app shell, with `disconnectUser()` cleanup; it is
  synchronous, no timer or mounted flag needed. Never `new StreamVideoClient()`,
  and never a client per page, room, or call screen.
  Define the `tokenProvider` inside that effect - an inline provider in the
  dependency array is a new identity every render and recreates the client.
  Never use a `useRef` flag as a run-once guard in an effect with cleanup: the
  ref survives the remount, so the second mount skips setup entirely.

Start with prebuilt Stream SDK components. Customize them via documented props
and hooks. Feeds has no prebuilt UI - build from its hooks.

Land on a channel list, lobby, or feed by default - never directly in a call or
a camera prompt. Camera/mic permission is requested only on an explicit action
(Join, Go Live), behind a preview. Empty states say what to do next.

Chat:

- Custom reaction types are slugs (`[A-Za-z0-9_.-]`; emoji are rejected
  server-side) and must be registered in `reactionOptions` - unregistered types
  silently don't render. Fallback: render pills from `message.reaction_groups`.
- Feature gating: the source of truth is the connected user's
  `channel.data?.own_capabilities` (a server-side query lists all capabilities,
  so it's useless here). `useCanCreatePoll()` is poll-form validity, not
  permission - don't gate menu visibility on it.

Feeds:

- A social feed needs a visible follow control - a timeline without follows is
  permanently empty. Follows go through the timeline feed instance, not
  `client.follow()`, so the feed hooks update. Follow your own user feed too, or
  your own posts never appear in your timeline.

Video:

- Before writing Video code, read `advanced/integration-best-practices.md` in
  the installed major's docs. Common mistakes:
  - Rebuilding UI the SDK ships. Use `SpeakerLayout` or `PaginatedGridLayout`
    with `CallControls`, and `LivestreamPlayer` for viewers.
  - A lobby without `VideoPreview`. Camera and microphone state set before
    `join()` carries into the call.
  - Polling for the live or ended state, or for recordings. Load once with
    `call.get()`, then read `useIsCallLive()`, `useCallEndedAt()`, and call
    events. A recording is ready on `call.recording_ready` (a call event and a
    webhook); list once with `call.listRecordings()`, never on a timer.
  - Raise hand as a reaction or a custom event. It is a permission request:
    `useRequestPermission()` for the participant, `PermissionRequests` for the
    approver. Approving needs `update-call-permissions`: on the built-in
    `default` and `livestream` types only the call's creator and admins have
    it. See `guides/reactions.md`.
  - Muting a hand-built list of user ids. `muteAllUsers('audio')` mutes
    everyone but you, on the server. `muteOthers('audio')` sends only the
    remote participants this client sees publishing, a list truncated on large
    calls.
  - A hand-rolled exit screen, or one that checks "ended" first. A kick and a
    block also set `endedAt`. Check in order: blocked
    (`useCallBlockedUserIds()` holds your id), kicked (a `call.kicked_user`
    listener for your id), then ended (`useCallEndedAt()`, `useCallEndedBy()`).
    `kickUser({ block: true })` sends only `call.blocked_user`.
  - No way to remove someone, or only `kickUser()`, which lets them rejoin.
    Call `call.blockUser({ user_id })`, then remove the member. Blocking ends
    the session, refuses later joins (call tokens too), and sends
    `call.blocked_user`. Removal alone reads as an ended call to the client.
  - Chat over custom events. Chat next to a call is a Stream Chat channel.
  - Counting or listing with `useParticipants()`, which is truncated at 250.
    Use `useParticipantCount()`, and call members for a roster.
- Call-type setting changes don't apply to existing calls - test with a fresh
  call id.

Moderation:

- Follow stream skill's `cli-shared-rules.md` (no client review-queue UIs) and
  `moderation.md` for server-side flagging, blocklists, and webhook verification.
- `CreateBlockList` 400s if the list already exists - check `ListBlockLists`
  first. Custom moderation rules return 403 on free plans - use blocklist + config.

## Defaults to keep

Keep prebuilt component defaults on unless the user turns one off by name (see
stream skill's `cli-shared-rules.md`). Override the smallest slot and merge into
existing `WithComponents` overrides rather than replacing whole regions:

- A custom `MessageUI` / `VirtualMessage` (`Message` before v15) must preserve
  text/markdown (`renderText`), attachments, quoted message, polls, reactions
  (`MessageReactions` + `reactionOptions`), replies count (`<Thread />`),
  actions, timestamp, and read status.
- A custom `MessageComposerUI` must preserve attachment picker/previews,
  drag-and-drop upload, link previews, quoted-message preview, voice recording,
  and the send button.

## Verify

Type-check and build, run the dev server, and test multi-user flows in two tabs
as two different users through browser integration or automation. Run the check
for each default in Defaults to keep. Report what was verified and what wasn't,
and list each default that is off with the user's words that turned it off.

## Auditing an integration

When asked, perform a read-only audit: check the code against the docs, report
findings, and fix only if asked. For a pre-launch review, or for an app that
livestreams or is built on two-person calls, follow the stream skill's
integration-review.md together with integration-review.md, which has the
React checks for Video, livestreams, and two-person calls.

## Upgrading an SDK version

When asked, read the upgrade notes for both the installed and the target major
(use the versioned docs: chat-sdk/react/v<major>), apply them, then verify as if
you're building an app. For Chat, follow the AI migration guide for the exact pair
of majors (chat-versions.md), one major per pass.

## Matching a reference design

When the request carries an explicit target appearance (screenshot, Figma frame,
"make it look like WhatsApp"), follow design-matching.md. See stream skill's
`cli-shared-rules.md` for named-app cues without a reference.

## Migrating from Sendbird

For the code migration, follow sendbird-migration.md. When the user also wants
their existing data moved (users, channels, message history), follow the stream
skill's sendbird-data-migration.md.

## AI assistants, support bots, agents

Every AI feature is built on Stream Agents: a ChatGPT-style app, an assistant or copilot,
a support bot or help desk answering from the user's docs, an agent that uses tools or
answers with UI (generative UI: A2UI, OpenUI), and any voice agent. The agent runs on
Stream (`getstream agents`, an `agents/<name>/` folder), and the app shows it with
`@stream-io/stream-agents-react`. Follow stream-agents.md; the stream skill's
agents-docs-map.md maps each request to its Agents docs page.

Don't build it on the Chat SDK's AI components (`stream-chat-react/ai-components`,
`@stream-io/chat-react-ai`), and no LLM provider key or Stream secret goes in the client
bundle.

## Other skills

This skill covers Stream. For general React and Next.js work, use these skills
if they're installed:

- vercel-react-best-practices: performance - request waterfalls, bundle size,
  re-renders, data fetching.
- vercel-composition-patterns: the app's own component APIs - compound
  components, context providers, React 19 changes.

For Next.js APIs, read the docs that ship with the installed version in
`node_modules/next/dist/docs/` (`next dev` on 16.3+ also writes an AGENTS.md
pointing there), not memory.

Where general advice conflicts with this skill, this skill wins for Stream
code:

- Stream components and client hooks run in `'use client'` modules. Keep pages
  and layouts as server components where you can, and put the Stream subtree in
  a client component.
- Create clients as described in Building, even if a performance rule suggests
  restructuring the effect or memoizing differently.
- Customize Stream UI through its documented overrides (`WithComponents`,
  props, hooks), not by rebuilding it as your own compound components.
  Defaults to keep applies.

If these skills aren't installed, carry on without them. Don't install skills
yourself; mention them once in the final summary:

```bash
npx skills add vercel-labs/agent-skills --skill vercel-react-best-practices --skill vercel-composition-patterns
```
