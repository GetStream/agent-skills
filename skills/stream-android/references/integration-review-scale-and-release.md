# integration-review - Scale and release

Part of [`integration-review.md`](../integration-review.md).

## Scale and release

- High-volume channel types are in `ignoredOfflineChannelTypes`, with
  `MessageLimitConfig.channelMessageLimits` set. It's unset by default, which is
  why memory grows in long livestream sessions.
- `messageBufferConfig` drops the oldest events when full: only where that's
  acceptable. `userPresence = false` if presence isn't shown;
  `fastEventParsing` for very high event throughput.
- `isAutomaticSyncOnReconnectEnabled = false` with nothing replacing it
  leaves gaps after reconnects.
- Offline sends older than `syncMaxThreshold` are dropped, not retried ("my
  queued message never sent").
- Release builds use `ChatLogLevel.NOTHING` or `ERROR`, and don't enable
  StrictMode or opt into `InternalStreamChatApi` in app code. Source: the app
  code.
- The base network security config doesn't permit cleartext, and release
  signing doesn't fall back to the debug keystore.
- Video release builds don't pass a `loggingLevel` at `DEBUG` or `VERBOSE`
  (the default is `ERROR`), and don't opt into `InternalStreamVideoApi`.
  Source: SDK code.
- All `stream-chat-android-*` artifacts are on one version, and so are all
  `stream-video-android-*` artifacts. Crashes or missing
  classes only in minified builds mean the consumer R8 rules aren't applied.
  Docs: `basics/troubleshooting.md`.
- On v6, scope the v7 upgrade with the migration guide under
  `migration-guides/`.

Docs: `basics/offline-support.md`, `client/livestream-chat.md`, and, for
`isAutomaticSyncOnReconnectEnabled` and `syncMaxThreshold`,
`client/state-layer-overview.md` and
`migration-guides/migrating-from-v6-to-v7.md`.

## Two-person calls

Android detail for stream skill's two-person-review.md, group by group. The
bullets here add to the generic checks and don't replace them: every
requirement in the generic bullet still applies. "Scheduled calls" at the
end is only for apps where both sides open a call at a booked time; skip it
for calls that ring. Ringing itself is in Calls and Push above.

Symbols were read in the source of `stream-video-android` v1.38.0, and the
section was run against a test app on 1.37.1. Review the version the build
pins, from the sources in the Gradle cache, and adapt a check that names a
newer API. Docs: `guides/joining-and-creating-calls.md`,
`guides/call-and-participant-state.md`, `guides/keeping-the-call-alive.md`,
and `advanced/incoming-calls/ringing.md` in `getstream docs video/android`.

### Access and membership

- A plain `call.join()` never creates a call: `create` defaults to false.
  `call.create(memberIds = ..., ring = true)` and `call.join(create = true)`
  in the app, with the other person's id taken from a screen or an intent,
  let a signed-in user call anyone they can name when their role has
  `create-call`. That is how a call button is usually built: run the
  generic check on what ties the two people together, and read the role's
  grants, not only the arguments the app passes. Source: SDK code.
- Where the backend creates the ringing call for a person who placed it,
  it sets that person as the creator (`created_by_id`). The caller's app
  loads the call and joins without `create`. To show the SDK's outgoing
  state it registers the call with
  `streamVideo.state.addRingingCall(call, RingingState.Outgoing())`: the
  SDK treats a ringing call as outgoing when its creator is the local
  user. `call.ring()` from the app sends a ring but doesn't put the SDK
  in the outgoing state. This is a lead for apps that use that state, not
  a requirement: a call the backend places for nobody has no outgoing
  screen. Source: SDK code, not run.
- The `User` given to `StreamVideoBuilder` is sent to Stream when the
  client connects: its `name`, `image`, and `custom` are stored on the
  user. Run the personal-data check on it (a phone number in `custom` is
  the usual one), as well as on what the backend writes. Source: SDK code.
- A join refused by the participant limit comes back as a
  `Result.Failure` from `join()`. Where the product keeps a hard cap, the
  failure is shown with a way to try again; record it once, under the
  Calls check on shown failures.

### Call-type settings

- An app whose calls are voice only describes them as such where it
  creates the ringing call (`video = false`), and never enables
  `call.camera`. The generic check on the call type still applies: the
  built-in `audio_call` type has video off. Source: SDK code.
- At join the SDK applies the call type's device defaults. With
  `camera_default_on` it turns the camera on and starts the call on the
  loudspeaker. Without it, the loudspeaker is used only when
  `audio.default_device` is `speaker` or `speaker_default_on` is set.
  FAIL for a voice-only call whose join path can start camera capture:
  the camera default is on and the app holds, or asks for, the camera
  permission. The loudspeaker start goes under the audio route check.
  Source: SDK code.

### Two-person media behaviour

For an audio-only call the resolution and internal-call bullets are N/A,
as the generic file says. The layout bullet always applies.

- Receiver-requested resolution: in this SDK "the size the receiver asks
  for" is the size of the SDK's video renderer and
  `call.setPreferredIncomingVideoResolution()`. The generic check says what
  they do in a two-person call. `call.setIncomingVideoEnabled(false)` is
  not a resolution request. Source: SDK code.
- Internal calls: anything behind `@InternalStreamVideoApi` needs an
  opt-in to compile. `@OptIn(InternalStreamVideoApi::class)` in app code,
  or the same opt-in as a compiler option, is where to start looking, not
  the finding. FAIL for an internal call the app really makes on the
  media path, and name it. Source: SDK code.
- Layout: `call.state.participants` and `call.state.remoteParticipants`
  hold sessions, and `call.state.me` is the local one. A screen that
  draws the other person, in a voice call too, has a state for an empty
  remote list, and for a list of two: the same person on a second device
  is another session. Source: the app code.
- A remote tile with no frames: `ParticipantVideoRenderer` (and
  `ParticipantVideo`, which uses it) falls back to the participant's
  avatar. `VideoRenderer` called directly with the default
  `videoRenderConfig()` falls back to a loading spinner, drawn behind the
  video, so a published, unmuted track that never sends a frame shows
  the spinner for as long as the call lasts. An app that calls
  `VideoRenderer` for the other person passes a `fallbackContent` (an
  avatar or a "no video" state), or uses `ParticipantVideoRenderer`.
  Source: SDK code.

### Leave and end handling

- Leave reasons: `CallSessionParticipantLeftEvent.reason` is a nullable
  string. FAIL when a screen state, an automatic action, or a record
  depends on comparing it with fixed strings; writing it to a log is
  fine. The default reason of this SDK's `call.leave()` is "user", the
  app can pass its own, and other SDKs use other texts. Where a hang-up
  ends the call, use the ended state, as the generic check says. A custom
  event (`call.sendCustomEvent(...)`, handled as `CustomVideoEvent` from
  `call.events` or `call.subscribeFor(CustomVideoEvent::class.java)`) is
  for apps where a hang-up only leaves, and never a reason to add
  `send-event` in an app that rings through its backend. Source: SDK
  code.
- Hang-up and end: `call.leave()` takes this user out and the call goes
  on; `call.end()` ends it for both and needs `end-call`. Where a hang-up
  should end the call for both, as in a phone call, trace every
  deliberate hang-up: the button, the back gesture, and the action on an
  ongoing-call notification if the app has one. Each ends the call,
  through `end()` or through the backend, and a failed `end()` is not
  shown as a finished call. The SDK's own hang-up leaves, and the
  single-use lifecycle doesn't end an answered call, so an app that
  changes nothing keeps the other person in a live call that can be
  joined and rung again. `StreamCallActivity` started with
  `leaveWhenLastInCall` closes the last person's screen, and that is not
  an end either. Source: SDK code; `ring-calls.md` in `getstream docs
  video/api`.
- Auto-leave: the SDK's is `StreamCallActivity` started with
  `leaveWhenLastInCall = true` (the default is false). After a
  participant leaves it waits until the participant list has not changed
  for 1 s (`getParticipantUpdateDebounce`, 1,000 ms) and leaves if one
  participant or none is left. A custom call screen writes its own. FAIL
  for one that leaves as soon as `call.state.remoteParticipants` (or
  `participants`) drops to the local user alone: a reconnect on the
  other side removes and adds them again, and the call ends for nothing.
  It waits about a second and leaves only if the other person is still
  gone, for example with `debounce(1_000)` on the flow before the check.
  Source: SDK code.
- The end of the call: on `CallEndedEvent` the SDK sets
  `call.state.endedAt` and leaves by itself. The screen closes or shows an
  ended state, and nothing joins again. Source: SDK code.
- Kicked, removed, or blocked: being taken out by the server reaches the
  SDK as the media server's call-ended event, and the SDK handles it like
  the end: it sets `call.state.endedAt` and leaves, although the call goes
  on for the other person. `endedAt` alone can't tell the two apart.
  `KickedUserEvent` and `BlockedUserEvent` with the local user's id say
  the person was taken out. The order of the events is unverified without
  a test, so the screen doesn't depend on it: it shows that the call
  closed for this person, and nothing joins again by itself. Source: SDK
  code.
- Own connection: `call.state.connection` is `Reconnecting` or `Migrating`
  while the SDK recovers, and the screen shows that without leaving or
  joining again. `ReconnectingFailed` and `Failed` are shown with a way
  to try again that the person has to press, offered only while the call
  is open and they may still join. Source: SDK code.

### Devices and audio

- Audio route: `call.microphone.devices` lists the routes as
  `StreamAudioDevice` (`Earpiece`, `Speakerphone`, `WiredHeadset`,
  `BluetoothHeadset`), `call.microphone.selectedDevice` is the active one,
  and `call.microphone.select(device)` picks one.
  `call.speaker.setSpeakerPhone(true)` turns the loudspeaker on;
  `(false)` turns it off, and the route that results depends on what is
  connected. The route control reads `selectedDevice`, not the last
  button pressed, and a headset that disconnects doesn't end the call.
  Source: SDK code.
- Bluetooth: the SDK's own permission helper
  (`rememberCallPermissionsState`) asks for `BLUETOOTH_CONNECT` on
  Android 12 and later, and the SDK's manifest declares it. An app with
  its own permission request asks for it too when its users call with
  Bluetooth headsets, and a refusal leaves the other routes usable.
  Source: SDK code.
- Background: the SDK keeps a joined call alive with a foreground service.
  The check is that the app has not turned it off
  (`runCallServiceInForeground` in the call service configuration)
  without a service of its own that does the same job, and that the
  merged manifest keeps the SDK's foreground-service permissions (Push
  above). With it off for a call type, the SDK's notification handler
  also shows nothing for a ringing push of that type: the phone rings
  only while the app is open. Report that under Push, as a FAIL in an
  app that rings. What the call does with the screen off is unverified
  without a device test. Docs: `guides/keeping-the-call-alive.md`;
  source: SDK code.
- Noise cancellation: the processor is given to `StreamVideoBuilder`
  (`audioProcessing`), one instance for the whole app.
  `call.setAudioProcessingEnabled(true)` does nothing but log when the
  call's settings or the user's capabilities don't allow it, or are not
  loaded yet. The app turns it on after the call is loaded, and shows the
  state the SDK reports (`call.isAudioProcessingEnabled()`, or an
  observer of the same state), not a flag of its own. Source: SDK code.
- Mute and the recording indicator: `call.state.speakingWhileMuted` is the
  signal for the hint; it is not a capture control. Whether the system's
  microphone indicator stays on while muted was not verified for this
  file: list it as unverified, and test it on a device when the product
  needs capture to stop on mute.
- Permissions: see Calls above. For call media, a voice-only app requests
  `RECORD_AUDIO` and not `CAMERA`.

### Scheduled calls

- `StreamCallActivity` started with `leaveWhenLastInCall` closes the
  screen as soon as the other person is gone, a dropped connection
  included. An appointment wants the waiting state of the generic check
  there. Source: SDK code.
- Nothing in the SDK brings a call back after the process dies. The app
  can find the appointment again (from its backend, or from what it
  stored), checks that it is still open and that the person may enter,
  and offers a new join. An activity that is only recreated, on a
  rotation for example, keeps the same `Call` and doesn't join a second
  time (Calls above). Source: SDK code.
