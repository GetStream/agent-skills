# two-person-review - Report

Part of [`two-person-review.md`](../two-person-review.md).

## Report

Two-person findings go into the review's urgency groups, under the group
names above. As a guide:

- **Fix now:** anyone signed in can join or read a private call, personal
  or regulated data in user, member, or call data, a participant limit
  used as the lock, an automatic rejoin after a kick, and in an app that
  rings, a person left alone in a live call: no auto-leave with a hang-up
  that doesn't end the call, or a hang-up that ends it on a role without
  `end-call`.
- **Fix before scaling:** internal SDK calls on the media path (they work
  until an SDK upgrade changes them, and nothing blocks a release today),
  states or records that depend on leave-reason strings, a bitrate cap
  taken from the wrong codec column, an app that rings on a `reusable`
  call type, an auto-leave with no wait, and for scheduled calls a
  standing room shared by successive clients and no way back in after a
  reload.
- **Worth doing:** requests for a smaller incoming video that do nothing
  with two participants, an oversized bitrate or resolution, a target
  resolution above the weakest device, a remote tile that loads forever,
  call outcomes built by hand instead of `call.ring_settled`, a missing
  lobby, picture-in-picture, the mute indicator.
- **Ask Stream:** the list above, docs gaps, anything the settings checks
  could not read. The settings that could not be read also go to the
  developer as questions: the call type's lifecycle mode and the role's
  `end-call` grant first, for an app that rings.

After the scale answers, add the "Ask Stream" list. Never drop it, even
when every check passes. When the app rings, add one line saying that the
"Scheduled calls" group was skipped, and that ringing itself (push, the
incoming-call screen) was checked with the Calls and Push sections of
integration-review.md.
