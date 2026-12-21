# Stream Video - React (Web)

**Docs lead:** Read the start pages first, write the code from them, then verify what they do not show in ONE search:

```bash
cat "$(getstream docs video/react basics/quickstart.md)"   # install, client, call, rendering, UI components
getstream docs video/react advanced/integration-best-practices.md --section "Client and Call initialization"
getstream docs search video/react "<A> <B> <C>" --limit 6
```

## Non-Negotiable React Video Pitfalls

1. **One client, safe under StrictMode:** Create the client with the get-or-create factory the quick start shows, never with its constructor: a constructed client opens a second WebSocket connection under StrictMode and on every re-render. Disconnect only on logout, never when a child screen unmounts.
2. **Typing the user (TypeScript):** Type a signed-in user as an authenticated user, not as the SDK's broad user type: that type also covers guests, which take no token. Pass the token or the token provider as a definite value, not as two optional fields. `guides/client-auth.md` lists the user types.
3. **Prebuilt UI and lobby:** Use the SDK's preview component in a pre-call lobby (camera and microphone state carries into the call), its call layouts and call controls in the call, and its livestream player for viewers: `ui-components/overview.md`. Chat beside a call is a Stream Chat channel, never Video custom events. Read whether the browser granted camera and microphone access from the camera and microphone state, never from a device's on or off status: `guides/camera-and-microphone.md --section "Camera permissions"`.
4. **Event-driven state (never poll):** Load a call once, then read live and ended state from the call state hooks and call events (`guides/call-and-participant-state.md`). A finished recording arrives as an event and a webhook: list recordings once, never on a timer (`advanced/recording.md`).
5. **Large calls and moderation** (`guides/permissions-and-moderation.md`):
   - Count participants with the participant count hook, never the length of the participants list, which stops at 250.
   - Raise hand is a permission request, not a reaction.
   - Mute everyone with the server-side call, not by walking a list you built: a client-side mute reaches only the publishers on screen.
   - A kick alone lets the user rejoin: block the user, then remove the member. On an exit screen check blocked, then kicked, then ended, in that order.
6. **Call-type changes:** Edits to call-type settings do not apply to calls that already exist - test with a fresh call ID.
