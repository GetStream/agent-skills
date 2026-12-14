# Migrating from Sendbird to Stream Chat React Native: mapping

This mapping of symbols and behaviors has been compiled against `@sendbird/chat`
4.22.7 + `@sendbird/uikit-react-native` 3.12.7 and `stream-chat` 9.50.2 +
`stream-chat-react-native` / `stream-chat-expo` 9.7.0, with the RN UI symbols
re-checked against 9.12.1. Typecheck your work against the currently installed
versions. When the installed Chat RN major differs, translate each Stream symbol
through the migration guide for that pair (chat-versions.md), then confirm it in
the installed major's docs and `node_modules` before writing it.

Import UI symbols from the flavor package (`stream-chat-react-native` or
`stream-chat-expo` - same names) and client symbols from `stream-chat`.

Rows marked **(inferred)** were derived from type definitions, but not verified
in a real-app sample. Take these with extra care.

This mapping lists most common symbols. For the rest, use the local docs
(`getstream docs`) and the installed type definitions.

---

## 1. Init, auth & user

| Sendbird                                                                                        | Stream                                                                                         | Notes / trap                                                                                                                                                                                                                                                                                                |
| ----------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SendbirdChat.init({ appId, modules, localCacheEnabled })`                                      | `useCreateChatClient({ apiKey, tokenOrProvider, userData, options })`                          | No modules array - one client exposes everything. **`StreamChat.getInstance(apiKey)` is a first-call-wins process singleton NOT keyed by apiKey** - a second call with another key silently returns the first client. Offline cache: section 5.                                                             |
| `SendbirdChat.connect(userId, authToken?)`                                                      | `client.connectUser({ id, name, image }, tokenOrProvider)`                                     | Takes a user object, so profile fields are set at connect. **The token-less userId-only connect has NO Stream equivalent.** `client.devToken(id)` works only while dev tokens are enabled, and a new app has them off - use the pre-minted roster (runbook section 5).                                      |
| `SendbirdChat.setSessionHandler` + `onSessionTokenRequired(resolve, reject)`                    | `tokenProvider: () => Promise<string>` passed as `tokenOrProvider`                             | `resolve(token)` -> `return token`; `reject(err)` -> `throw err`. Stream re-invokes it on expiry - don't push tokens imperatively. **A plain string token never refreshes.** Keep the function stable (module scope or `useCallback`): `useCreateChatClient` reconnects whenever `tokenOrProvider` changes. |
| `onSessionRefreshed` / `onSessionClosed` / `onSessionError`                                     | - (gap)                                                                                        | Fold refresh into the `tokenProvider`; for closed/error, catch the rejection and watch `useChatContext().isOnline`, then log out + `disconnectUser()`.                                                                                                                                                      |
| `ConnectionHandler` / `addConnectionHandler` / `ConnectionState`; `useConnection().reconnect()` | `useChatContext().isOnline` / `connectionRecovering`, or `client.on('connection.changed', cb)` | Reconnection is automatic - delete the reconnect state machine and any `reconnect()` call. A `tokenProvider` keeps re-auth silent across reconnects.                                                                                                                                                        |
| `SendbirdChat.disconnect()`                                                                     | `client.disconnectUser()`                                                                      | The one 1:1 rename. `useCreateChatClient` disconnects on unmount / `userData` change. With offline support, `resetDB()` first (section 5).                                                                                                                                                                  |
| `SendbirdChat.currentUser` / `SendbirdUser`                                                     | `client.user` (+ `client.userID`) / `UserResponse`                                             | Field renames everywhere: `userId` -> `id`, `nickname` -> `name`, `profileUrl` -> `image`, `lastSeenAt` (epoch ms) -> `last_active` (ISO string - convert).                                                                                                                                                 |
| `updateCurrentUserInfo({ nickname, profileUrl })`                                               | `client.partialUpdateUser({ id: client.userID, set: { name, image } })`                        | No dedicated current-user method; `set` / `unset` are field-level.                                                                                                                                                                                                                                          |
| `User.createMetaData` / `updateMetaData` / `deleteMetaData`                                     | `client.partialUpdateUser({ id, set: {...} })` / `{ unset: [key] }`                            | No separate metaData map - custom data is top-level user fields; values widen from string-only to any JSON. Declare them on `CustomUserData` (section 2).                                                                                                                                                   |
| Anonymous / guest connect                                                                       | `client.connectAnonymousUser()` / `client.setGuestUser({ id, name })`                          | A capability Sendbird lacked - NOT a substitute for userId-only login (different permission model).                                                                                                                                                                                                         |
| `SendbirdError` + `SendbirdErrorCode`                                                           | `ErrorFromResponse`                                                                            | (inferred) No exported error-code enum - branch on the numeric `error.code`.                                                                                                                                                                                                                                |
---

## Reference Modules (Load Only What You Need)

| Module | Covers | Size |
|---|---|---:|
| [`references/sendbird-mapping-2-channels-model-queries.md`](references/sendbird-mapping-2-channels-model-queries.md) | 2. Channels: model & queries; 3. Messages: sending & state; 4. Attachments & media | 20.2 KB |
| [`references/sendbird-mapping-5-events-real-time.md`](references/sendbird-mapping-5-events-real-time.md) | 5. Events & real-time; 6. Typing, presence, read state; 7. Pagination: every stateful cursor dies | 17.2 KB |
| [`references/sendbird-mapping-8-membership-roles-moderation.md`](references/sendbird-mapping-8-membership-roles-moderation.md) | 8. Membership, roles & moderation; 9. Polls; 10. Search | 12.3 KB |
| [`references/sendbird-mapping-12-ui-components-uikit-stream-ch.md`](references/sendbird-mapping-12-ui-components-uikit-stream-ch.md) | 12. UI components (UIKit -> stream-chat-react-native / stream-chat-expo); 13. Context hooks & selectors; 14. Theming & i18n | 18.3 KB |
| [`references/sendbird-mapping-15-feature-gaps-no-stream-equiva.md`](references/sendbird-mapping-15-feature-gaps-no-stream-equiva.md) | 15. Feature gaps - no Stream equivalent, decision required | 5.6 KB |
