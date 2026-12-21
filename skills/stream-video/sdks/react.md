# Stream Video - React (Web)

**Docs lead:** Read the start pages first, write the code from them, then verify what they do not show in ONE search:

```bash
cat "$(getstream docs video/react basics/quickstart.md)"   # install, client, call, rendering, UI components
getstream docs video/react advanced/integration-best-practices.md --section "Client and Call initialization"
getstream docs search video/react "<A> <B> <C>" --limit 6
```

## Non-Negotiable React Video Pitfalls

1. **One client, safe under StrictMode:** Create the client with `StreamVideoClient.getOrCreateInstance({ apiKey, user, token | tokenProvider })`, never `new StreamVideoClient(...)` (the constructor opens duplicate WebSockets under StrictMode and on re-renders). Call `disconnectUser()` only on logout, never when a child screen unmounts.
2. **Typing the user (TypeScript):** Type a signed-in user as `Extract<User, { type?: "authenticated" }>` (or check `user.type`), not the broad `User` union (which includes guest users that take no token). Pass `token` or `tokenProvider` as a definite value, not two optional fields (`guides/client-auth.md`).
3. **Prebuilt UI & lobby:** Use `VideoPreview` in a pre-call lobby (camera/mic state carries into the call), `SpeakerLayout` / `PaginatedGridLayout` + `CallControls` in the call, and `LivestreamPlayer` for viewers (`ui-components/overview.md`). Chat beside a call is a Stream Chat channel, never Video custom events. Check browser permissions via `camera.state.hasBrowserPermission` / `microphone.state.hasBrowserPermission`, not enabled/disabled status (`guides/camera-and-microphone.md --section "Camera permissions"`).
4. **Event-driven state (never poll):** Load a call once, then read live/ended state from `useCallStateHooks()` and call events (`guides/call-and-participant-state.md`). A finished recording arrives via `call.recording_ready` event and webhook - call `listRecordings()` once, never on a timer (`advanced/recording.md`).
5. **Large calls & moderation (`guides/permissions-and-moderation.md`):**
   - Count participants with `useParticipantCount()`, never `participants.length` (capped at 250).
   - Raise hand is `requestPermissions`, not a reaction.
   - Mute everyone server-side (`muteAll`), not by iterating client participants (which only reaches visible publishers).
   - A kick alone lets the user rejoin: call `blockUser()` + `updateCallMembers({ remove_members })`. On an exit screen check `blocked -> kicked -> ended` in order.
6. **Call-type changes:** Edits to call-type settings do not apply retroactively to existing calls - test with a fresh call ID.
