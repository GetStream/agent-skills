# Video Integration Review - React & React Native

Check alongside [`procedure.md`](procedure.md). The current API for each point is in `video/react` (or `video/react-native`): `advanced/integration-best-practices.md`, `guides/call-and-participant-state.md` and `guides/permissions-and-moderation.md`.

- **Client singleton:** The client must come from the SDK's get-or-create factory - flag a client made with its constructor (leaks connections in StrictMode) or created inside a component render.
- **Teardown:** Flag a client disconnect inside a child component's effect cleanup; verify the call is left when the call screen unmounts without killing the shared client.
- **Prebuilt UI and lobby:** Flag hand-rolled camera/mic lobbies that skip the SDK's preview component, and re-implemented participant grids or controls where the SDK's layouts, call controls or livestream player fit.
- **No polling:** Flag interval or timer loops that re-read the call, its recordings or its live/ended status instead of the call state hooks and the recording event.
- **Scale and moderation:** Flag participant counts taken from the length of the participants list (capped at 250), a kick without a block (the user can rejoin), exit screens that check ended before blocked and kicked, and chat built on Video custom events.
