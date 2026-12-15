# Shared Stream App & CLI Rules

Shared rules referenced by `stream-react`, `stream-react-native`, and other platform skills so they stay consistent in one place.

## App-Wide CLI Writes & Call Types

Writes through `getstream api` (product configuration: channel types, feed groups, moderation policies, and the Video use-case label below) are app-wide. Before the first one, run `getstream status` and tell the user which app it will change, so a stale CLI binding never writes to the wrong (possibly production) app. Ask before each app-wide write, and run it only once the user agrees.

Exception: a new call type changes no existing traffic. When `getstream status` shows a Development environment, create it without asking under a name unique to this app, and mention it in your summary. Elsewhere, ship a one-command `scripts/setup-call-type` and leave running it to the user. Never change an existing call type without asking.

For Video apps, offer to label the use case once (metadata, no runtime effect), and set it once the user agrees:

```bash
getstream api UpdateApp --request '{"video_primary_use_case":"livestreaming"}'
```

Allowed values: `video-calling`, `voice-calling`, `livestreaming`, `audio-rooms`, `ai-agents`, `live-shopping`, `other`. Derive it from what the app is, not from the call type in use (a commerce app running on `livestream` is `live-shopping`). Any commerce signal means `live-shopping`; unsure means `other`.

## Video Access, Membership & Permissions

Video access is call membership plus role grants on the call type:

- A members-only call type grants `join-call` to `call_member`, and not to `user`, `guest`, or `anonymous`. Add people with `updateCallMembers`.
- The built-in types are open. On `default`, `user` and `guest` hold `join-call`; on `livestream`, `user` and `anonymous` do, and a guest joins only as a call member. Read a type before relying on it: `getstream api GetCallType --name <type>`.
- Prefer user tokens. A call token (`call_cids` claim) joins its calls without membership. Removing the member doesn't stop it; blocking the user on the call or revoking the user's tokens (`revoke_tokens_issued_before`) does.
- Grants use the server's permission names (`getstream api ListPermissions`), not the client's `OwnCapability` values.

## Client UI Defaults & Guardrails

- **Keep prebuilt features on:** The prebuilt components ship features users expect (reactions, threads, replies, attachments, typing, read receipts). Keep each one on unless the user asked to remove it or the target design omits it.
- **Named app without a reference:** A named app without a reference ("a Slack-like team chat", "a WhatsApp-style DM app") is a style cue, not a pixel-exact design-matching task - match its broad layout and colors cleanly on the prebuilt components.
- **No client-side moderation dashboards:** Don't build moderation review queues or admin dashboards inside client apps; Stream Dashboard already provides them. Expose only end-user actions (flag, mute, ban) in clients.
