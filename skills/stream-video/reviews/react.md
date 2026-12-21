# Video Integration Review - React & React Native

Check alongside [`procedure.md`](procedure.md):

- **Client singleton:** Must use `StreamVideoClient.getOrCreateInstance({ apiKey, user, tokenProvider })` - flag any `new StreamVideoClient(...)` (leaks connections in StrictMode) or client creation inside component render.
- **Teardown:** Flag `disconnectUser()` inside child component `useEffect` cleanup; verify `call.leave()` runs on call screen unmount without killing the shared client.
- **Prebuilt UI & lobby:** Flag hand-rolled camera/mic lobbies missing `VideoPreview` or re-implemented participant grids/controls instead of `SpeakerLayout`/`PaginatedGridLayout`/`CallControls`/`LivestreamPlayer`.
- **No polling:** Flag `setInterval` / timer loops polling `call.get()`, `call.listRecordings()`, or live/ended status instead of `useIsCallLive()`, `useCallEndedAt()`, and `call.recording_ready`.
- **Scale & moderation:** Flag `useParticipants().length` (250 cap -> use `useParticipantCount()`), `kickUser()` without `blockUser()` (user can rejoin), exit screens checking `endedAt` before blocked/kicked, and chat implemented over Video custom events.
