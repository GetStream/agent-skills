# Stream React - Video Pitfalls

Before writing Video code, read `advanced/integration-best-practices.md` in the installed major's docs (`d=$(getstream docs video/react/v<major>)`). Common mistakes to avoid:

- **Rebuilding shipped UI:** Use `SpeakerLayout` or `PaginatedGridLayout` with `CallControls`, and `LivestreamPlayer` for viewers.
- **Lobby without `VideoPreview`:** Camera and microphone state set before `join()` carries into the call.
- **Polling for live/ended/recordings:** Load once with `call.get()`, then read `useIsCallLive()`, `useCallEndedAt()`, and call events. A recording is ready on `call.recording_ready` (event + webhook); list once with `call.listRecordings()`, never on a timer.
- **Raise hand as a reaction or custom event:** It is a permission request (`useRequestPermission()` for the participant, `PermissionRequests` for the approver). Approving needs `update-call-permissions` (creator/admin by default on `default` and `livestream`). See `guides/reactions.md`.
- **Muting a hand-built list of user ids:** `muteAllUsers('audio')` mutes everyone else server-side. `muteOthers('audio')` sends only currently visible remote publishers (truncated on large calls).
- **Hand-rolled exit screen checking "ended" first:** A kick and a block also set `endedAt`. Check in order: blocked (`useCallBlockedUserIds()`), kicked (`call.kicked_user`), then ended (`useCallEndedAt()`, `useCallEndedBy()`). `kickUser({ block: true })` sends only `call.blocked_user`.
- **Only calling `kickUser()` (lets user rejoin):** Call `call.blockUser({ user_id })`, then remove the member. Blocking ends the session, refuses later joins (including call tokens), and sends `call.blocked_user`.
- **Chat over custom events:** Chat next to a call is a Stream Chat channel.
- **Counting/listing with `useParticipants()`:** Truncated at 250. Use `useParticipantCount()`, and call members for a roster.
- **Call-type changes on existing calls:** Settings don't apply retroactively - test with a fresh call id.
