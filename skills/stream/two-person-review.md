# Two-person call review

Extra checks for an integration review of an app whose calls have two
people in them. Two kinds of app are built on such calls:

- Scheduled calls: appointments, consultations, tutoring, coaching,
  interviews. The app's backend matches a provider and a client, and both
  open the call at an agreed time.
- Calls that ring. A user-to-user call: one user rings another from a
  chat, a match, an order, a ride, or a listing. Or an app-placed call:
  the app rings the next available expert, or rings a user when it is
  their turn.

The names are the docs' own: `call-types/builtin.md` in `getstream docs
video/api`, under "How a call starts". Its other two, the agent call (a
person and an AI agent) and the always-on link between two fixed devices,
are not what this module is for.

Run it from integration-review.md when the scope step finds either; that
file's procedure, evidence rules, and report format apply here. The first
five groups of checks apply to every two-person call. The sixth,
"Scheduled calls", applies only to the first kind: skip it for an app
that rings, with one line in the report saying so. What makes a call ring
(push, the incoming-call screen, accept and reject) is covered by the
Calls and Push checks in integration-review.md. This module adds the
call setup that ringing needs (Call-type settings) and what happens when
one side hangs up (Leave and end handling).

A two-person call is not a small group call. Three things differ:

- The call is private to two known people. Who can join it, who can read
  it, and what its data says about them matter more than in an open room.
- With two participants the video is sent differently: one stream that
  adapts, not three layers to choose from. Settings and code written with
  group calls in mind behave differently, and the difference reads as a
  bug.
- When one side goes away the conversation stops for both, so a hang-up, a
  dropped connection, a removal, and the end of the call each need their
  own state.

The platform file's "Two-person calls" section uses the same group names.
Its bullets add SDK detail to the checks here; they don't replace them.
Every requirement in a generic bullet still applies, and each topic is
recorded once. Where a platform has no section yet, cite that SDK's docs
and its source.

Some checks rest on how the server behaves today and the docs have no page
for it yet. They are marked "Source: server behaviour". Cite this file for
them, say that the docs don't state it, and list the missing page under
"Ask Stream". Don't claim to have inspected the server.

## Scope

Add to the review's scope answers. Take them from the code, and ask only
what the code can't answer:

- How a call starts: both sides open a scheduled call (a link, an
  appointment page), or one side rings the other. This decides whether
  the "Scheduled calls" group runs. An app can have both.
- What entitles two people to be in a call together: a booking, a match,
  an open order, a friendship. And what ends it.
- For scheduled calls: one call per appointment, or a standing room
  (one per clinician, tutor, or agent) that successive clients enter, and
  whether one side waits to be let in by the other (a waiting room).
- Audio only, or audio and video. A product whose calls never show video
  is an audio-only call for this review, whatever the call type allows.
- What kind of data the conversation and the user records carry: health,
  legal, financial, minors, or nothing regulated.
- Recording, transcription, and captions: on or off, who starts them, who
  can read the results.
- Whether anyone or anything else can be in the call: a supervisor, an
  interpreter, a parent, a bot.
- What each side joins from: a desktop browser, a phone browser, a native
  app.

## Locate the two-person flow

On top of the review's step 2, find and read:

- Where the call is created: client or server, by which user, with which
  call type, how the id is made, the members, and any per-call settings.
- What the backend writes about people: user objects (name, image, custom
  data), member custom data, call custom data.
- The call type as configured. If the CLI is already set up for the app,
  read it with `getstream api GetCallType --name <type>`; long arrays are
  cut in the default output, so select with `--jq` (for example `--jq
  '.grants.user'`, `--jq '.settings.video'`, `--jq '.settings.limits'`,
  `--jq '.settings.lifecycle'`). Otherwise read the backend code or
  scripts that create or update call types, and the per-call
  `settings_override` where calls are created. With neither, the settings
  and grants checks are unverified: say so in the report, with a question
  for the developer. A call type's setup usually lives in the dashboard or
  a backend script, not in the app, so an app's code alone never passes
  these checks.
- Each side's path into the call, and what each sees while the other has
  not arrived, drops, reloads, leaves, or is removed.
- Every listener on call events: participant joined and left, call ended,
  member removed, kicked or blocked, custom events.
- The layout code: how many participants it expects, the sizes it renders,
  and anything that asks for a resolution or changes what is sent.
- The device code: mute, noise cancellation, device selection,
  picture-in-picture.

Add both sides' paths to the session trace, one line per step with the
Stream calls it makes.

## Checks

### Access and membership

- Who may join is decided by the call type's grants and the call's
  members, on the server. The role ordinary users hold (`user`, and
  `guest` if the app has guests) has no `join-call`; the backend creates
  the call with the two people as members; the member role has
  `join-call`. That is one layout; another that the server enforces just
  as well, with other role names, passes too. On the built-in `default`
  call type the `user` and `guest` roles have `join-call`, so with those
  defaults any signed-in user who learns a call id can walk into the
  call. FAIL, Fix now, when the data is sensitive. Without the grants,
  mark it unverified. Docs: `calls.md` (restrict call access) and
  `call-types/permissions.md`.
- `limits.max_participants: 2` is not access control. FAIL when it is the
  only thing that keeps a third person out: it caps how many are in at
  once, not who, so the first two to arrive are in. It also counts
  sessions, not people. A session that dropped without leaving stays
  counted until the server stops waiting for it to reconnect (tens of
  seconds), and the same person coming back after a page reload, an app
  restart, or on a second device is a new session: they are refused while
  the old one is counted. A reconnect the SDK makes by itself continues
  its own session and is not refused. With membership as the control,
  leave the limit unset or above 2. If the product wants a hard cap
  anyway, the app shows the refused join and offers a retry. Source:
  server behaviour; `call-types/settings.md` lists the field.
- Who may read the call. `read-call` lets a user load the call, its custom
  data, and its members with their user objects, and receive member
  events, without joining. On the built-in types `user` and `guest` have
  it. In a private two-person call only the member role needs it. Docs:
  `call-types/permissions.md`.
- Personal data in what the app writes to Stream: `user.name`,
  `user.image`, user `custom`, member `custom`, call `custom`. Everyone
  who can read the call reads them, and they travel in events and
  webhooks. List what is stored there and who can read it. FAIL for data
  the call does not need: an email address, a phone number, a date of
  birth, a record number, the reason for an appointment. With regulated
  data that is Fix now, and the fix is an opaque user id, a display name
  the policy allows, and the mapping to the real person kept in the app's
  backend. A name or a picture the product decided to show is not a
  finding; say who can read it. Source: the app code.
- The routes that create a call, hand out its id, or change its members
  take the two people from the app's own records (the booking, the match,
  the order), not from the request, and check that the signed-in user is
  one of them or staff. Where the browser or the app creates the call
  itself, the role's `create-call` grant lets a user make a call with any
  member they name: check what stops a user calling someone they have no
  such tie to, and what happens to the right to call when the tie ends
  (a block, an unmatch, a delivered order). The way to have the server
  enforce it: the role can neither create calls (`create-call`) nor add
  members (`update-call-member`), the backend creates the call after its
  own checks, with both people as members and with the ring where the
  call rings, and the app joins without creating. A direct request to
  Stream is then refused and nothing rings. A block in the app is also
  made in Stream: a user who has blocked another no longer gets ringing
  calls or call notifications from them. The token check under
  Initialization still applies. Source: the app code; user blocking is in
  `moderation/overview.md`.
- What each side's role may do matches the product. On the built-in
  `default` type the `user` role may end the call for both, start a
  recording or a transcription, and remove or update members. Decide who
  may end the call, who may record, and who may remove the other person,
  and grant only that. Hiding a button is not enforcement. Docs:
  `call-types/permissions.md`.
- Taking someone out during a call. Removing a member, or changing their
  role, disconnects their live session only when they can no longer join
  without it: membership is what grants `join-call` (the first check), or
  the call is in backstage and they may not join backstage. Where the
  `user` role can join anyway, a removed member stays connected. No timing
  is promised for the disconnect, so no flow depends on it being
  immediate. To take someone out for certain, kick or block them, or end
  the call. Source: server behaviour; kick and block are in
  `moderation/overview.md`.

Docs: `call-types/permissions.md`, `call-types/settings.md`, `calls.md`
(members), and `moderation/overview.md` in `getstream docs video/api`.
---

## Reference Modules (Load Only What You Need)

| Module | Covers | Size |
|---|---|---:|
| [`references/two-person-review-call-type-settings.md`](references/two-person-review-call-type-settings.md) | Call-type settings; Two-person media behaviour; Devices and audio | 19.6 KB |
| [`references/two-person-review-report.md`](references/two-person-review-report.md) | Report | 1.9 KB |
