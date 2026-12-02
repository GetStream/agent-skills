# Stream Swift - integration review

Swift checks for a read-only integration review. Run the procedure in stream
skill's integration-review.md; this file uses the same section names, and
each bullet here replaces the generic bullet on the same topic.

So far this file covers Video calls that ring between two people: the
Push section and the "Two-person calls" section below. Every other section
has no Swift bullets yet. For those, run the generic checks, with the
pitfalls in RULES.md and the best-practices pages listed in docs-map.md.

Video pages are under `getstream docs video/ios`; ringing, push, and CallKit
are in `advanced/incoming-calls/`. Symbols were read in the source of
`stream-video-swift` 1.57.0. Review the version the app pins (its
`Package.resolved` or `Podfile.lock`), and adapt a check that names a
newer API.

## Measure, don't guess

Without a running app, list what needs one as unverified. When the app can
be run:

- `LogConfig.level = .debug` at app start, before the client is built,
  then filter the Xcode console on the call id. Docs:
  `advanced/troubleshooting-calls.md`.
- What CallKit shows (the incoming screen, its "Audio" or "Video" label,
  the lock screen) needs a device: the simulator gets no VoIP push.

## Push

The generic push chain applies, links 6 and 7 included: the client is built
at launch from the stored session, and a ringing call reaches a killed app
through a VoIP token and CallKit. Docs:
`advanced/incoming-calls/callkit-integration.md`.

- The CallKit label. The incoming call screen names the app followed by
  "Audio" or "Video". It says "Video" only when both hold:
  - the ring says it is a video call: `video: true` where the ring is
    sent (`CallViewModel.startCall(..., ring: true, video: true)` or
    `joinAndRingCall(..., video: true)`, `call.ring(request:
    RingCallRequest(..., video: true))`, or the backend's get-or-create
    with `ring` and `video`). A missing flag reads as false, and the docs
    ask for it on every ring, even when the call was created with it.
  - the CallKit provider supports video: `CallKitService.supportsVideo`,
    false by default, set to true through the injected service
    (`@Injected(\.callKitService) var callKitService`). The provider is
    built the first time a call is reported, so set it at app start,
    before the first ring.

  FAIL, Worth doing, for an app that rings video calls with either one
  missing: every video call is announced as an audio call. An audio-only
  app passes with both false. Source: SDK code (`CallKitService`,
  `CallKitPushNotificationAdapter`). The docs page names only the ring's
  `video` flag: list the provider setting under "Ask Stream" as a docs
  gap.

## Two-person calls

Swift detail for stream skill's two-person-review.md. The bullets add to
the generic checks and don't replace them: every requirement in the
generic bullet still applies. Only the "Leave and end handling" group has
Swift bullets so far. Docs: `advanced/incoming-calls/ringing.md`,
`advanced/incoming-calls/callkit-integration.md`, and
`guides/joining-and-creating-calls.md` in `getstream docs video/ios`.

### Leave and end handling

- Auto-leave. Two objects run a call, each with its own
  `participantAutoLeavePolicy`:
  - `CallKitAdapter`, for calls reported to CallKit (incoming rings, on
    the system call screen). Its default is
    `LastParticipantAutoLeavePolicy`, which leaves when the local user is
    the last one in a ringing call that someone accepted.
  - `CallViewModel`, for every call the app starts or answers in its own
    UI, outgoing rings included. Its default is
    `DefaultParticipantAutoLeavePolicy`, which does nothing.

  So in an app on the defaults, the person who placed the call stays in
  it alone after the other side hangs up (unless that hang-up ended the
  call). FAIL, as in the generic check, for an app that rings through
  `CallViewModel` and doesn't set its policy:
  `callViewModel.participantAutoLeavePolicy =
  LastParticipantAutoLeavePolicy()`, with its own instance, not the one
  the `CallKitAdapter` holds (each consumer replaces the policy's
  callback). `LastParticipantAutoLeavePolicy` waits until the participant
  count has not changed for 1 s, acts only while the call is connected,
  and only follows the latest ringing call. A call that never rang, or an
  app built on `Call` without `CallViewModel`, needs its own auto-leave,
  with the wait the generic check asks for. Docs:
  `advanced/incoming-calls/ringing.md` (AutoLeave Policy),
  `advanced/incoming-calls/callkit-integration.md`; source: SDK code.
- Hang-up and end. `CallViewModel.hangUp()` cancels a ring that is still
  outgoing and otherwise leaves; the call goes on for the other person.
  `call.end()` ends it for both and needs `end-call`
  (`call.currentUserHasCapability(.endCall)` tells the app whether it may).
  The end button on the CallKit screen, the lock screen included, rejects
  a ring and otherwise leaves; it never ends the call. Where a hang-up
  should end the call for both, trace each path. The app's own button
  calls `end()` (or asks the backend to end the call) and shows a failed
  end. The CallKit button only leaves, so there the other side's
  auto-leave is what takes the remaining person out, and the backend ends
  the call when its session ends. Source: SDK code (`CallViewModel`,
  `CallKitService`).
