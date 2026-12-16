# Stream React - integration review

React (web) checks for a read-only integration review. Run the procedure in
stream skill's integration-review.md; this file uses the same section names,
and each bullet here replaces the generic bullet on the same topic. The
"Livestream" section does the same for stream skill's livestream-review.md,
and "Two-person calls" for stream skill's two-person-review.md.

This file covers Video: the client, calls, livestreams, and two-person
calls. For Chat and Feeds run the generic checks against the SDK's docs; a
section with no heading here has no React detail yet. React Native shares
the Video client but differs on devices, background behaviour, and
playback: use the stream-react-native skill for it.

Video pages are under `getstream docs video/react/v<major>`, for the major
the lockfile pins; Chat SDK pages under `getstream docs chat-sdk/react`. The
Video checklist is `advanced/integration-best-practices.md`: read it first.

Symbols were checked against `@stream-io/video-react-sdk` 1.47.x. Version 2.0
is in beta: for an app on a 2.x prerelease, read the v2 docs and confirm each
name there. Review the versions the lockfile pins: read the SDK source in
`node_modules/@stream-io/video-client` and
`node_modules/@stream-io/video-react-sdk` at those versions, and adapt a
check that names a newer API.

## Measure, don't guess

A code read can't count requests: effects re-run when a dependency changes
identity, and a component that remounts runs them again. Without a running
app, list request counts as unverified. The review changes no code; these
are for a run the developer makes or agrees to:

- Browser DevTools, Network tab, filtered on `stream-io-api.com`: count the
  requests one viewer makes while opening one stream. Loading a call is a
  GET on `/call/<type>/<id>`, joining is a POST on `.../join`. Count the
  requests to the app's own backend on the same path separately. Source:
  SDK code.
- Measure a production build (`next build` and `next start`, `vite build`
  and `vite preview`). In development `StrictMode` runs effects a second
  time, so counts from a development server are too high.
- Video logs: `options: { logOptions: { default: { level: 'debug' } } }`
  on the client. Docs: `guides/client-auth.md`.
- Renders and remounts: the React DevTools Profiler, with "Record why each
  component rendered" on.

## Initialization

- One `StreamVideoClient` per signed-in user, at the app shell:
  `StreamVideoClient.getOrCreateInstance(...)` in an effect with
  `disconnectUser()` in its cleanup. `new StreamVideoClient()` in such an
  effect works but is a weaker pattern; report it. Never in the body of a
  component. FAIL for a client per route or per call screen. Docs:
  `advanced/integration-best-practices.md`.
- The effect that creates the client depends on stable values. A `user`
  object or a `tokenProvider` function built during render and listed as a
  dependency makes a new client, and a new WebSocket, on every render.
  Source: the app code.
- Tokens come from a `tokenProvider`, not from a fixed `token`. The docs
  recommend short-lived tokens with a provider. The token route gives a
  token only for the user of the current session, never for a user id
  taken from the request. Docs: `guides/client-auth.md`.
- Nothing secret is in a `NEXT_PUBLIC_`, `VITE_`, or `REACT_APP_` variable:
  those are compiled into the bundle. The API key is not a secret.
- Next.js: the Stream client and components sit below a `'use client'`
  boundary, and nothing builds the client during server rendering: no
  `new StreamVideoClient` at module level or in a render-time initializer.

## Calls

- `client.call(type, id)` makes a new client-side object every time it
  runs. It is called in an effect or an event handler and kept in state,
  not called during render, and `call.leave()` runs in the cleanup.
  Components below `<StreamCall>` read it with `useCall()`. Docs:
  `advanced/integration-best-practices.md`.
- Every `call.join()` has its rejection handled and shown. So do
  `call.camera.enable()` and `call.microphone.enable()`.
- The UI handles every calling state from `useCallCallingState()`, not
  only `JOINED`. Docs: `guides/calling-state-and-lifecycle.md`.
- Prebuilt UI first: the call screen uses `SpeakerLayout` or
  `PaginatedGridLayout` with `CallControls` (or the SDK's buttons), and
  viewers use `LivestreamPlayer`, unless the product needs something they
  can't do. A hand-built grid, tile, or control bar that repeats them is a
  finding. Docs: `ui-components/`.
- Raise hand is a permission request, not a reaction or a custom event:
  `useRequestPermission(OwnCapability.SEND_AUDIO)` for the participant and
  `PermissionRequests` (or `call.on('call.permission_request', ...)`) for
  the approver. The SDK refuses the request unless the call type has
  `access_request_enabled` for that capability, and the server refuses
  anonymous users. The approver needs `update-call-permissions`: on the
  built-in `default` and `livestream` types the call's creator and admins
  hold it, not every `host` member; on `audio_room` the `host` role holds
  it. FAIL when one approval grants more than was requested. Reject is
  `revokePermissions`, which sends the requester
  `call.permissions_updated`; Dismiss only hides the request locally, and
  the requester is not told. Docs: `guides/reactions.md`,
  `guides/permissions-and-moderation.md`; source: Coordinator and SDK
  code.
- Muting: `call.muteAllUsers('audio')` mutes everyone but the caller, on
  the server. `call.muteOthers('audio')` sends the ids of the remote
  participants this client sees publishing audio, a list that is
  truncated on large calls. To mute a room, use `muteAllUsers`. A loop
  over a hand-built list of user ids is a finding. Docs:
  `guides/permissions-and-moderation.md`; source: Coordinator and SDK
  code.
- Recording: the page learns a recording is ready from the
  `call.recording_ready` event (`call.on('call.recording_ready', ...)`),
  then lists it once (the server can take the same webhook). No timer
  around `call.listRecordings()`. Docs:
  `advanced/recording.md`.
- Access: a call token (`call_cids` claim) joins its calls without
  membership. Removing the member doesn't stop it; blocking the user on
  the call, or revoking the user's tokens (`revoke_tokens_issued_before`),
  does. Removing someone is `blockUser`, then removing the member: FAIL for
  `kickUser()` alone, or no way to remove anyone. Where access must be
  revocable, the app uses user tokens and call
  membership (`updateCallMembers`) on a call type that grants `join-call`
  only to `call_member`. Grants use the server's permission names
  (`getstream api ListPermissions`), not `OwnCapability` values. Docs:
  `guides/client-auth.md`, `guides/joining-and-creating-calls.md`.
---

## Reference Modules (Load Only What You Need)

| Module | Covers | Size |
|---|---|---:|
| [`references/integration-review-livestream.md`](references/integration-review-livestream.md) | Livestream | 13.3 KB |
| [`references/integration-review-two-person-calls.md`](references/integration-review-two-person-calls.md) | Two-person calls | 10.5 KB |
