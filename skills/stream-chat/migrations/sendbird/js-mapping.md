# Sendbird -> Stream Chat JS/TS Concept Map

Shared mapping for **React** and **React Native** migrations. It maps concepts and says what behaves differently; every Stream name comes from the pinned major's docs (`chat-sdk/react/v<major>` or `chat-sdk/react-native/v<major>`), several symbols per search.

## 1. Core Concept Mapping

| Sendbird | Stream Chat | Key Behavioral Difference |
|---|---|---|
| SDK init with an app id and a module list | One chat client, created by the SDK's client hook | Stream creates and connects once at app root; no module list |
| Connect and disconnect with a user id and access token | Connect a user with a token or a token provider | Never disconnect when a child screen unmounts |
| Group channel / open channel | A channel of type `messaging` / `livestream` | A distinct 1:1 channel omits the id and passes its member list |
| Channel URL | Channel id, plus the cid (`type:id`) | A Stream id is at most 64 characters (letters, digits, `_`, `-`); hash or map long Sendbird URLs |
| My-group-channels list query | A channel query with filter, sort and options, or the channel list component | Stream watches the matching channels automatically over the WebSocket |
| User message with a custom type and a data string | A message with text and custom fields | Structured custom fields directly; no JSON string to parse |
| File message | Upload the file or image, then send a message with attachments | The upload returns a CDN URL, passed in the attachments |
| Custom type + data on a message | Custom fields, or an attachment with a custom type | Prefer a custom attachment type with a custom renderer |
| Add / delete a reaction by key | Send / delete a reaction by type | Reaction types are slug strings; one row per user, not aggregated |
| Mark as read / unread message count | Mark read / unread count on the channel, total on the user | Updated by the read and new-message events |
| Thread reply through a parent message id | A reply carries the parent's id; replies are fetched per parent | The shipped thread component handles thread UI |
| Channel handler callbacks (message received, typing, ...) | Event listeners on the client or on a channel | Always unsubscribe with the handle the listener returns |
| Ban / mute / freeze | Ban, mute, and the channel's frozen flag | Gate UI on the channel's own capabilities, not operator checks |

Pages: `state/channels-and-threads/read-state-and-unread-counts.md` (unread counts), `state/state-and-entities/data-conventions.md` (custom data), `getting-started/quick-start.md` (client, providers).

## 2. Common Migration Traps

- **Remove ALL `@sendbird/*` packages and imports** (`@sendbird/chat`, `@sendbird/uikit-react`, `@sendbird/uikit-react-native`) from `package.json` and every source file.
- **No Sendbird app id or access token fallback:** Mint Stream user JWTs on the server (`STREAM_API_SECRET` never in clients).
- **Custom message data:** Replace code that parses the data string and switches on the custom type with typed Stream custom properties or custom attachments.
- **Feature gaps:** Document any Sendbird-specific feature with no 1:1 client equivalent (for example scheduled messages on older tiers, supergroup operator-only nuances) and search the pinned major's docs for Stream's equivalent.
- **Data migration:** For exporting Sendbird users/channels/messages and importing via `getstream import chat`, read [`data-migration.md`](data-migration.md).
