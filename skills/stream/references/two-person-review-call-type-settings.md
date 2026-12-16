# two-person-review - Call-type settings

Part of [`two-person-review.md`](../two-person-review.md).

### Call-type settings

Read the call type the launch build uses, on the app it points at.

- Calls that ring use the setup the docs recommend for phone-style calls.
  Three parts, each checked:
  - A new call id for every ring, never one call per pair of users that
    is rung again. This is the ringing check under Calls in
    integration-review.md; record a reused id once, there.
  - The `single_use` lifecycle (`settings.lifecycle.mode`). The built-in
    `audio_call` type has it. A video call rings on a type with video on
    and `single_use`, set on the type or for each call with
    `settings_override`; not on `audio_call` with `video: true`. With
    `reusable`, the default for `default` and for custom types, a call
    that was cancelled or not answered stays open: a late tap on a stale
    incoming-call screen puts the person alone in an empty call, and the
    call can be joined and rung again. FAIL for an app that rings on a
    `reusable` type.
  - The `call.ring_settled` webhook, where the backend keeps call logs,
    missed calls, or other call outcomes: one event per ring, sent once
    the ring has a final outcome. FAIL for a backend that builds the
    outcome from `call.accepted`, `call.rejected`, and `call.missed`
    itself; N/A for a backend that records no outcomes.

  Verify the lifecycle as in "Locate the two-person flow": `getstream api
  GetCallType` with `--jq '.settings.lifecycle'` when the CLI is set up
  for the app, else the backend code that creates or updates the call
  type, or the `settings_override` where calls are created. With neither,
  report it as unverified, with the question "which lifecycle mode does
  the production call type have?" Never leave it out of the report.
  Docs: `ring-calls.md` (recommended setup for phone-style calls, call
  lifecycle, `call.ring_settled`) and `call-lifecycle.md` in `getstream
  docs video/api`.
- An audio-only product uses a call type with video off
  (`settings.video.enabled` false and the camera off by default), such as
  the built-in `audio_call` type, not a video type whose camera button is
  left out of the UI. On a video type the SDK can apply the type's camera
  default and ask for the camera, the other side's app version can publish
  video this one doesn't draw, and the role keeps `send-video`. Worth
  doing; FAIL when the app shows a camera permission prompt it never
  needs. With video off, the three bitrate checks below are N/A. Docs:
  `call-types/builtin.md`.
- `settings.video.target_resolution.bitrate` is in bits per second and is
  an upper bound for the best video a publisher sends, not a target. The
  encoder goes below it when the network or the device needs that, and
  never above. The maximum is 6,000,000. 0 means the server default,
  1,500,000; a call type created through the API without a bitrate reads
  back 0, and that is fine. Don't flag 0.
- The same bitrate applies to every codec. FAIL when the value looks taken
  from a per-codec bandwidth table for an efficient codec (the AV1 or VP9
  column): a publisher that ends up on H.264 or VP8 is held to the same
  number and looks worse. The evidence is a comment or a document that
  says where the number came from, or a value well below the H.264 figure
  for the target resolution in `quality/introduction.md`. Take the H.264
  figure for the target resolution and motion, or keep the default. The
  built-in types use 1280x720 at 1,500,000 (`default`) and 1920x1080 at
  3,000,000 (`livestream`). A low cap chosen on purpose to save bandwidth
  is a product decision: report what it costs, not a FAIL.
- A cap far above what the target resolution needs (6,000,000 at 720p)
  lets the encoder use bandwidth a talking-head call gains little from,
  and a target above 1080p between two webcams or phones is rarely held by
  the camera, the encoder, and the uplink together. Worth doing, as a
  question about why it was set.
- The target resolution suits the weakest device the product ships on
  (an entry-level phone or tablet, a dedicated device), not only the
  phones it was tested on. The publisher's device lowers the resolution
  when it can't keep up with encoding, after the fact. Ask which devices
  the product supports, and with a 1080p target and low-end devices in the
  list, Worth doing: 720p, the `default` type's target. Docs:
  `quality/introduction.md` (video quality and resolution).
- `limits.max_participants`: see Access and membership.
  `limits.max_duration_seconds`, if set, is longer than the longest call
  the product expects. When it passes the call ends for both.
- Recording, transcription, and captions are in the mode the product and
  its consent flow need. Trace what starts them: `auto-on` starts them for
  every call of the type from the first join, so a product that records
  only after consent can't use it, and every other start path waits for
  the consent too. Check who can list and read the results
  (`list-recordings` and `list-transcriptions` are on the `user` role of
  the built-in `default` type), the app's own routes that list or
  download them, where they are stored, and what deletes them.
- `audio.noise_cancellation.mode` is `available` or `auto-on` when the app
  uses noise cancellation. With `disabled` the SDK refuses to turn it on.
- Backstage is off, unless the product uses it on purpose. With backstage
  on, nobody without `join-backstage` gets in before Go Live.
- Compare the call type on the app that was tested with the one on the
  production app. Differences in grants, limits, the bitrate, and the
  recording modes are findings.
- Per-call overrides in the code that creates calls don't contradict the
  type.

Docs: `call-types/builtin.md` (call type settings: the unit of `bitrate`,
its maximum, and what 0 means), `call-types/settings.md`,
`call-types/permissions.md`, and `quality/introduction.md` (bandwidth by
resolution and codec) in `getstream docs video/api`.

### Two-person media behaviour

How it works, so the checks below make sense. While a call has two
participants, each publishes one video stream that adapts, not the three
simulcast layers a group call uses. The receiver's bandwidth estimate is
passed to the sender, whose encoder lowers the bitrate when the receiver's
network can't take more. The resolution goes down when the sender's device
can't keep up with encoding. Nothing in the app turns this on or off. Two
exceptions publish layers even with two participants: a publisher on
Firefox, and any call of the `livestream` type. When a third participant
joins and subscribes, the publishers switch to three layers during the
call, and back to one stream when it is two again. Docs:
`quality/introduction.md` (two-participant calls) in `getstream docs
video/api`.

In an audio-only call none of this applies: record the resolution, the
internal-call, the renderer, and the encodings checks below as N/A in one
line. The layout check and the `livestream` type check still apply.

- Receiver-requested resolution. In a two-person call the size the
  receiver asks for (the size of the video element, or an explicit
  preferred-resolution call) does not change what the sender encodes:
  there is one stream and the receiver gets it, at the bitrate the link
  allows. Code that asks for a smaller incoming video to save the
  receiver's bandwidth or CPU does nothing while the call has two
  participants. Report it as "no effect in a two-person call", Worth
  doing, and say that it works once a third participant is there. The
  two exceptions above still publish layers, so on the `livestream` type,
  or with the other person on Firefox, the request does take effect:
  don't report it there. Going from a small tile to full screen needs no
  call at all: the full stream is already arriving. Docs:
  `quality/introduction.md` (two-participant calls, requested
  resolution); the SDK's manual video quality selection page has the same
  note.
- Nothing changes the sent video through internal SDK calls. An app that
  shrinks what its own camera sends when the other side shows it small
  (often on a message from the other side) usually reaches for calls the
  SDK marks internal: they can change without notice, and some do nothing
  after the join. FAIL. The platform file names them, and says whether
  that SDK version has a public call for it. The public control is the
  call type's target resolution.
- The layout does not assume exactly two. It has a state for one (the
  other person has not arrived, or has left), and it survives a third
  entry in the participant list: the list holds sessions, so the same
  person joined from a second tab or device is another participant.
  Source: the app code.
- Video is drawn with the SDK's renderer, not by attaching a track to an
  element by hand. The platform file says why.
- A remote tile that gets no frames shows the other person's avatar or a
  "no video" state within a few seconds, not a loading indicator that
  never ends. A published, unmuted track can still deliver no frames (a
  camera that fails to start, a publisher in the background), and with
  two people that one tile is the whole screen. The platform file names
  the renderer whose fallback does this. Worth doing. Source: the app
  code.
- A two-person product is not built on the `livestream` call type. It has
  backstage on and publishes layers even with two participants, so neither
  the join flow nor the media behaviour above applies. Worth doing, with a
  question about why it was chosen.
- Code that reads the publisher's encodings or layer stats (a quality
  indicator, a debug panel) handles one encoding and three. Source: the
  app code.

### Leave and end handling

- No branching on the `reason` string of `call.session_participant_left`.
  The values are not a documented contract: some are set by the server,
  clients can send their own text, the SDKs differ, and they change between
  versions. FAIL when the UI's states or the backend's records depend on
  matching it. Use it as a hint in logs. Where a hang-up ends the call (the
  next check), an ended call is the signal: a participant who is gone from a
  call that has not ended did not hang up, so show them as absent, without a
  cause. Where a hang-up only leaves, the leaving side can send a custom
  event and then leave, without holding the hang-up on it for long. That is
  a hint for the other person's screen, not a record: the send can fail, and
  a closed tab or a crash sends nothing. A participant who goes without one
  is "gone, reason unknown", not "connection lost". Custom events need the
  `send-event` grant, and the same grant lets a client ring the call's
  members again: don't add it for this in an app that keeps ringing to its
  backend. Billing and the app's own records come from the server (below).
  Docs: `webhooks/events.md` (the field is a free string); the SDK's
  custom-events page. Source for the grant: server behaviour.
- The end of the call is handled on both sides: on `call.ended` each side
  shows an ended state and nothing tries to join again. Hanging up
  (leaving) and ending the call for both are different actions in the
  API. Where the product offers both, the second is behind a confirmation
  and a grant. Where a hang-up by either side should end the call, as in
  a phone call, the hang-up ends it, and the backend ends the call when
  its session ends, which covers an app that was killed. A call that is
  only left is not ended: it can be joined again, and rung again. The
  single-use lifecycle ends a call that was cancelled or not answered,
  not one that was answered. Docs: `ring-calls.md` (recommended setup for
  phone-style calls) in `getstream docs video/api`.
- Where a hang-up ends the call from the app, a role the users hold in
  the call has `end-call`. Verify it the way the lifecycle is verified
  under Call-type settings: `--jq '.grants.<role>'` for each role they
  hold (their user role, `user` by default, and `call_member` for the
  call's members), else the backend code that sets the grants. FAIL when
  the app's hang-up ends the call and no role grants it: the end is
  refused, and the other person stays in a live call. Without the
  grants, mark it unverified with the question. Docs:
  `call-types/permissions.md`; `calls.md` (restrict call access) for the
  `call_member` role.
- In a call that rings, the side that remains leaves when the other
  person has gone: they hung up and the hang-up only left, or their app
  was killed. A person left alone in a live call keeps publishing their
  microphone and camera. The platform file names the SDK's auto-leave and
  its default. An auto-leave the app writes itself waits about a second
  before leaving, and leaves only if the other person is still gone:
  during a reconnect the other participant can be removed and added
  again, and leaving at once ends calls that would have recovered. The
  SDKs' own auto-leave waits for that reason. FAIL when a side has no
  auto-leave and the other side's hang-up doesn't end the call, and for
  an auto-leave with no wait. Where every hang-up ends the call, a
  missing auto-leave only matters when an app dies: Worth doing. Check
  each platform the app ships on; they often differ. For scheduled calls
  the person who remains waits instead (Scheduled calls below). Source:
  SDK code.
- Being removed, kicked, or blocked has its own state. The person sees
  that the call was closed for them, not a network error, and nothing
  joins again by itself: a kicked user is allowed back in, so an automatic
  rejoin undoes the kick. FAIL for a rejoin loop.
- Call length for billing or records comes from the server (session and
  participant events over webhooks, or the call's session data), not from
  a timer in one client. Source: the app code; `webhooks/events.md`.

Docs: `call-lifecycle.md`, `webhooks/events.md`, and
`moderation/overview.md` in `getstream docs video/api`; the SDK's
calling-state and events pages.

### Devices and audio

- Mute and the recording indicator. With the microphone muted the SDK may
  keep listening so that it can tell users they are speaking while muted,
  and the browser or OS goes on showing that the microphone is in use. If
  the product needs capture to stop on mute, turn that detection off with
  the SDK's public call. Changing the SDK's internal mute mode is a FAIL.
  The platform file names both.
- Noise cancellation is turned on only once the call's settings are
  loaded: it depends on the call type's setting and on the user's
  permissions, and before that the SDK refuses. The app also reacts when
  the filter turns itself off because the device is overloaded, at least
  with a notice. The platform file names the API and the first version
  that has it.
- The audio route fits how the call is held. A voice call on a phone
  starts on the earpiece, a video call on the speaker, and the call
  type's `audio.default_device` says which. The app offers the speaker,
  follows a wired or Bluetooth headset when one is connected, and shows
  which route is active. FAIL for a voice call that can only play
  through the speaker, or that has no way to reach it. The platform file
  names the calls.
- On a phone the call goes on when the app is in the background or the
  screen is off: a voice call is often held with the screen dark. The
  platform file names the setup. What the device really does is
  unverified without a test.
- An audio-only app asks for the microphone, not the camera.
- Web and WebView: a blocked-audio prompt. A person who lands in the call
  without a click on the page may hear nothing until they make one. N/A
  on native.
- Picture-in-picture, where the product offers it: the control is shown only
  where the browser or platform supports the API in use (any equivalent
  feature check counts), a refused request doesn't break the call, and the
  app follows the window being closed. What a phone browser does with the
  camera when the page is in the background or the screen locks can't be
  read from code: unverified, test it on a device.
- A device that disappears during the call (a headset unplugged) is shown,
  and the app doesn't end the call over it.

Docs: the SDK's camera-and-microphone, noise-cancellation, blocked-audio,
and picture-in-picture pages.

### Scheduled calls

Only for apps where both sides open a call at a booked time. Skip the
group for calls that ring.

- One call per appointment, with a new id each time, not a standing room
  that one client after another enters. In a standing room the next client
  can arrive while the last one is still there, everyone who was ever
  added stays a member until removed, and the recordings, transcripts, and
  state of every session hang on one call. A call per appointment keeps
  each client's session apart by construction; its members and grants are
  still checked under Access and membership. Where the product keeps a
  standing room, check that earlier clients are removed and can then
  neither join nor read it, and that two clients can't overlap. Source:
  the app code.
- Waiting to be let in: a person who waits can't see who else is waiting,
  and can't join or receive media before they are admitted. A shared room
  where every waiting client is a member with `read-call` shows each of
  them the others' member rows, and a Join button that is only hidden is
  not a waiting room: find the grant or membership change that admits a
  person, and who may make it. With a call per appointment the only other
  member is the person they came to see. Source: the app code;
  `call-types/permissions.md`.
- `limits.max_duration_seconds`, if set, is longer than the longest
  appointment plus an overrun, unless the product wants a hard stop, and
  then both sides are warned before it.
- The other side dropping is not the end. A person whose connection broke
  can stay in the participant list for a while as their SDK reconnects,
  and can come back as a new session after they have left it. The person
  who remains sees a state for it and is not thrown out of the call at
  once. How long to wait before treating the other side as gone is a
  product decision made in the app, with a timer. Source: the app code.
- A reload, a crash, or a closed tab does not end the appointment for that
  person. The page they come back to knows which appointment it was, and
  offers the way back in while the appointment is open and the person may
  still enter. An appointment that has ended, or one they were removed
  from, shows that state. The SDKs don't carry a call across a reload: it
  is a new session (see the participant limit under Access and
  membership).
- After the appointment the backend ends the call, so an old link doesn't
  open a live room, and the roles in use have no `join-ended-call`. A call
  that is only left stays joinable. Source: the app code;
  `call-lifecycle.md`.
- A person who never arrives: the one who waits gets a state and a way
  out, from the app's own timer. Source: the app code.
- Before the appointment each person can check camera, microphone, and
  speaker, and a denied permission is explained (the generic Calls check).
  A lobby is Worth doing where one failed start costs a paid session.

Docs: `call-types/permissions.md`, `call-types/settings.md`, and
`call-lifecycle.md` in `getstream docs video/api`.

### Ask Stream

These can't be checked in code. Print them in the report every time, with
whatever the code or the developer says about each:

- With health or other regulated data: confirm that the agreement covering
  it (a BAA, a DPA) names Video, not only Chat.
- Ask how long Stream keeps participants' IP addresses and per-session
  call statistics. There is no app setting for it today.
- Tell Stream the launch date, the expected number of calls a day, and
  where the users are.
- Every check above whose source was "server behaviour": name the docs
  page that should say it.
