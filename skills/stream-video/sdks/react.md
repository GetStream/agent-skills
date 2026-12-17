# Stream Video - React (Web)

**Docs lead:** Fetch and search `video/react` (start at `$d/INDEX.md` and `$d/advanced/integration-best-practices.md`) before writing code:

```bash
d=$(getstream docs video/react)
getstream docs search video/react "<symbol>" --limit 6
```

## Non-Negotiable React Video Pitfalls

1. **StrictMode singleton (`getOrCreateInstance`):** Always initialize via `StreamVideoClient.getOrCreateInstance({ apiKey, user, tokenProvider })` - never `new StreamVideoClient(...)` (leaks duplicate WebSocket connections in React StrictMode/re-renders). In strict TypeScript, do **not** annotate an authenticated `user` as the broad `User` union (or `Omit<User, ...>`) because `User` includes `GuestUser` where `token`/`tokenProvider` are `never` - type authenticated users explicitly as `{ id: string; name?: string; image?: string; type?: 'authenticated' }` (or inline `{ id, name, type: 'authenticated' as const }`). Disconnect only on logout, never on child screen unmount.
2. **Prebuilt UI & lobby:** Use `VideoPreview` in pre-call lobbies (camera/mic state carries into `join()`). Use `SpeakerLayout` or `PaginatedGridLayout` with `CallControls`, and `LivestreamPlayer` for viewers. Side-by-side chat is a Stream Chat channel, never Video custom events.
3. **Event-driven state (never poll):** Load once with `call.get()`, then read `useIsCallLive()`, `useCallEndedAt()`, and call events. Recordings signal readiness via `call.recording_ready` (event + webhook) - list once with `call.listRecordings()`, never on a timer.
4. **Large calls & moderation controls:**
   - Count participants with `useParticipantCount()`, never `useParticipants().length` (truncated at 250).
   - Raise hand is a permission request (`useRequestPermission()` + `PermissionRequests`), not a reaction.
   - Use server-side `muteAllUsers('audio')` rather than mutating a hand-built list (`muteOthers` only hits visible remote publishers).
   - `kickUser()` alone allows rejoining: call `call.blockUser({ user_id })` then remove the member. On exit screens, check in order: blocked (`useCallBlockedUserIds()`), kicked (`call.kicked_user`), then ended (`useCallEndedAt()`).
5. **Call-type changes:** Edits to call-type settings do not apply retroactively to existing calls - test with a fresh call ID.
