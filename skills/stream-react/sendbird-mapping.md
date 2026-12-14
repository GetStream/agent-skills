# Migrating from Sendbird to Stream Chat React: mapping

This mapping of symbols and behaviors has been compiled against `@sendbird/chat`
4.21.1 + `@sendbird/uikit-react` 3.18.2 and `stream-chat` v9 +
`stream-chat-react` v14. Typecheck your work against the currently installed
versions. When the installed `stream-chat-react` major differs, translate each Stream
symbol through the migration guide for that pair (chat-versions.md), then confirm it
in the installed major's docs and `node_modules` before writing it.

Rows marked **(inferred)** were derived from type definitions, but not verified
in a real-app sample. Take these with extra care.

This mapping lists most common symbols. For the rest, use the local docs
(`getstream docs`) and the installed type definitions.

---

## 1. Init, auth & user

| Sendbird                                                                     | Stream                                                                  | Notes / trap                                                                                                                                                                                                                                                                   |
| ---------------------------------------------------------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `SendbirdChat.init({ appId, modules })`                                      | `new StreamChat(apiKey)` or `useCreateChatClient`                       | No modules array - one client exposes everything. **`StreamChat.getInstance(apiKey)` is a bare process-wide singleton NOT keyed by apiKey** - a second call with a different key silently returns the first client. Client-side, use `useCreateChatClient` (strict-mode safe). |
| `sdk.connect(userId, authToken?)`                                            | `client.connectUser({ id, name, image }, tokenOrProvider)`              | **Sendbird's token-less userId-only connect has NO Stream equivalent** - Stream always requires a signed JWT. `client.devToken(id)` works only while "Disable Auth Checks" is ON for the Stream app; otherwise mint real tokens (runbook section 5).                           |
| `SendbirdChat.setSessionHandler` + `onSessionTokenRequired(resolve, reject)` | `tokenProvider: () => Promise<string>` passed as `tokenOrProvider`      | `resolve(token)` -> `return token`; `reject(err)` -> `throw err`. **A plain string token never refreshes** - anything with expiry needs the function form.                                                                                                                     |
| `onSessionRefreshed` / `onSessionClosed` / `onSessionError`                  | - (gap)                                                                 | No session-lifecycle callbacks; observe `connection.changed` and token-provider failures.                                                                                                                                                                                      |
| `ConnectionHandler` (7-callback reconnect state machine)                     | `client.on('connection.changed' \| 'connection.recovered', cb)`         | Reconnection is automatic in both; Stream reports it via events, not a handler object.                                                                                                                                                                                         |
| `sdk.disconnect()`                                                           | `client.disconnectUser()`                                               | Call before switching users / on logout. `useCreateChatClient` tears down on unmount.                                                                                                                                                                                          |
| `sdk.currentUser`                                                            | `client.user` (+ `client.userID`)                                       | Field renames everywhere: `userId` -> `id`, `nickname` -> `name`, `profileUrl` -> `image`.                                                                                                                                                                                     |
| `sdk.appId`                                                                  | `client.key`                                                            | Accessor -> plain property.                                                                                                                                                                                                                                                    |
| `updateCurrentUserInfo({ nickname, profileUrl })`                            | `client.partialUpdateUser({ id: client.userID, set: { name, image } })` | No dedicated current-user method. `profileImage` file upload has no equivalent - upload first, then set the URL.                                                                                                                                                               |
| `User.createMetaData` / `updateMetaData` / `deleteMetaData`                  | `client.partialUpdateUser({ id, set: {...} })` / `{ unset: [key] }`     | No separate metaData map - custom data is top-level user fields; values widen from string-only to any JSON.                                                                                                                                                                    |
| `UserOnlineState` enum                                                       | `user.online` (boolean) + `user.last_active`                            | -                                                                                                                                                                                                                                                                              |
| Guest / anonymous connect                                                    | -                                                                       | Stream's guest/anonymous users are NOT a substitute for userId-only login - different permission model.                                                                                                                                                                        |
---

## Reference Modules (Load Only What You Need)

| Module | Covers | Size |
|---|---|---:|
| [`references/sendbird-mapping-2-channels-model-queries.md`](references/sendbird-mapping-2-channels-model-queries.md) | 2. Channels: model & queries; 3. Messages: sending & state; 4. Attachments & media | 16.6 KB |
| [`references/sendbird-mapping-5-events-real-time.md`](references/sendbird-mapping-5-events-real-time.md) | 5. Events & real-time; 6. Typing, presence, read state; 7. Pagination: every stateful cursor dies | 14.4 KB |
| [`references/sendbird-mapping-8-membership-roles-moderation.md`](references/sendbird-mapping-8-membership-roles-moderation.md) | 8. Membership, roles & moderation; 9. Polls; 10. Search | 12.4 KB |
| [`references/sendbird-mapping-12-ui-components-uikit-stream-ch.md`](references/sendbird-mapping-12-ui-components-uikit-stream-ch.md) | 12. UI components (UIKit -> stream-chat-react); 13. Context hooks & selectors | 15.7 KB |
| [`references/sendbird-mapping-14-theming-i18n.md`](references/sendbird-mapping-14-theming-i18n.md) | 14. Theming & i18n; 15. Feature gaps - no Stream equivalent, decision required | 12.6 KB |
