# Stream Video - Swift / iOS

**Docs lead:** Read the start pages first, write the code from them, then verify what they do not show in ONE search:

```bash
cat "$(getstream docs video/ios basics/installation.md)"   # SPM package, permissions, push
cat "$(getstream docs video/ios basics/quickstart.md)"     # client setup, token provider, call view
getstream docs search video/ios "<A> <B> <C>" --limit 6
```

## Non-Negotiable Swift / iOS Video Pitfalls

1. **Client and view model ownership:** Create the video client once at app launch. Keep the call view model as state of the root call view and read call state from it directly: add no bridge or manager layer between your views and the SDK (a thin holder is fine when one app combines Chat and Video).
2. **Prebuilt UI and permissions:** Use the SDK's SwiftUI call views by default. The call container takes a view factory and the view model, and no trailing content closure: place sibling views beside it in a stack (`ui-components/call/call-container.md`). Add the camera and microphone usage descriptions to `Info.plist` (`basics/installation.md --section "Permissions"`).
3. **CallKit + PushKit VoIP ringing:**
   - Let the SDK own PushKit and CallKit. Read `advanced/incoming-calls/callkit-integration.md` (`--section "iOS app integration"`) before writing a push registry delegate of your own: it shows the adapter, the push provider names in the client's push configuration, and how the VoIP device token is registered and removed.
   - Outgoing ring: create the call with both members and the ring flag (`advanced/incoming-calls/ringing.md`).
   - Apple requires **every** incoming VoIP push to report a new incoming call to CallKit synchronously - failing to report makes iOS terminate the app and stop delivering VoIP pushes.
   - Configure the APNs push provider via CLI (`getstream api UpsertPushProvider`) after confirming the target app with `getstream status`.
   - Do not configure the audio session by hand alongside the SDK's CallKit handling (`advanced/audio-session-policies.md`).
4. **Teardown and account switch:** Leave the active call on exit (end it for hosts) and disconnect the client before signing in another user. A token provider completes with the SDK's token type, not a string. Both are in `guides/client-auth.md` and the quick start.
5. **Pre-launch review:** See [`../reviews/swift.md`](../reviews/swift.md) and [`../reviews/two-person.md`](../reviews/two-person.md).
