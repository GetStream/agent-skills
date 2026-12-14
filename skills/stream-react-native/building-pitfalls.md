# React Native & Expo - Product Pitfalls & Defaults

Detailed React Native / Expo product rules referenced from `SKILL.md`.

## Native & Expo Setup Gotchas

- Chat and Video ship native code: Expo apps run in a development build (`expo-dev-client`, `npx expo prebuild`), never Expo Go. Decide capability packages (picker, camera, audio recording, video playback, offline, ringing) before the first native build.
- Babel: on Expo SDK 54+, `babel-preset-expo` adds the worklets plugin itself - don't create a `babel.config.js`. On RN CLI the Reanimated / worklets plugin goes last in `babel.config.js`.
- Expo SDK 57 pins `react-native-reanimated@4.5.0` + `react-native-worklets@0.10.0` (crashes on animation paths). Require `reanimated >= 4.5.1` and `worklets >= 0.10.2` installed after other `npx expo install` calls.
- With Reanimated 4 and Chat, set `"reanimated": { "staticFeatureFlags": { "FORCE_REACT_RENDER_FOR_SETTLED_ANIMATIONS": false } }` in root `package.json` and rebuild native.
- Expo Router on SDK 56+ refuses to bundle with `@react-navigation/*`; use `expo-router/react-navigation` for `useHeaderHeight` on SDK 58+.
- Pin `react-dom` (optional peer of `react-native-teleport`) to the app's exact `react` version when present.
- Safe areas: `SafeAreaProvider` from `react-native-safe-area-context` at root, never `SafeAreaView` from `react-native`. Prefer `useSafeAreaInsets()` + padding on RN 0.85 / Expo 56.

## Chat Pitfalls

- Component overrides go through `<WithComponents overrides={...}>` above the navigator (props passed on `<Channel>` are ignored; `WithComponents` reads overrides once at mount - read dynamic values via hooks inside the override). Grep both `DEFAULT_COMPONENTS` and `OptionalComponentOverrides` in `stream-chat-react-native-core` before assuming a slot is absent.
- Keyboard and picker insets: omitting `<Channel>`'s `keyboardVerticalOffset` falls back to `86.5` (iOS) / `-300` (Android). Pass `keyboardVerticalOffset={0}` + `topInset={0}` when the header is inside `<Channel>`, or the header height under a native header (`headerTransparent: false` on iOS 26). Fix composer/picker gaps with `topInset`, never `bottomInset`.
- Feature gating: read `channel.data?.own_capabilities` (or `useChannelOwnCapabilities(channel)` outside `<Channel>`).
- Custom reactions: string slugs passed as `supportedReactions` on `<Channel>`; extend exported `reactionData` and set `isMain: true` for picker visibility.
- Channels created from member lists only (no id) cannot mutate membership later - give mutable channels an id.
- Custom long-press menus: open threads with `openThread(message)` + navigate; start edits via `setEditingState` after closing the Modal, then focus the input.
- Offline support (`enableOfflineSupport` + `@op-engineering/op-sqlite`): create the client and call `connectUser` without awaiting so cached UI renders immediately; call `client.offlineDb?.resetDB()` before `disconnectUser()` on sign-out.

## Feeds Pitfalls

- Always import `@stream-io/feeds-react-native-sdk` (never web `@stream-io/feeds-react-sdk`).
- Include a visible follow control, follow via the timeline feed instance (not `client.follow()`), and self-follow the user's own feed.
- Read live feeds through state hooks (not one-off `queryActivities`).
- Request comments in `client.activityWithStateUpdates(id).get()` and dispose on unmount.
- Register push with `client.createDevice()` (native token, not Expo push token) and `client.deleteDevice()` before disconnect.

## Video Pitfalls

- Read `advanced/integration-best-practices.md` in `video/react-native`. Use `CallContent`, `Lobby`, `HostLivestream`, `ViewerLivestream`, `LivestreamPlayer`.
- Never poll for live/ended/recording state; load once with `call.get()` and subscribe to hooks/events (`call.recording_ready`).
- Raise hand is a permission request (`useRequestPermission` / `usePermissionRequest` / `usePermissionNotification`); muting uses `muteAllUsers('audio')`; removing permanently uses `call.blockUser({ user_id })` then removing member; exit screen checks blocked -> kicked -> ended in order; participant counts use `useParticipantCount()`.
- Obtain calls only on the destination screen with `client.call(type, id, { reuseInstance: true })`; guard cleanup `if (call.state.callingState !== CallingState.LEFT) await call.leave()`.
- Audio routing is automatic; only view-only listeners set `audioRole` to `listener`.
- Ringing (`StreamVideoRN.setPushConfig`) needs `createStreamVideoClient` matching the app client options.
- Pass safe-area insets via `variants.insets` in the theme; don't double-wrap `CallContent` in `SafeAreaView`.

## Defaults to Preserve When Overriding Slots

- Preserve markdown (`MessageText`), reactions (`isMain`), threads (thread screen + replies count), `AttachmentPicker` (override only `AttachmentPickerSelectionBar` / `AttachmentPickerContent`), and `OutputButtons` (send/mic/stop; `audioRecordingEnabled` on `<Channel>`).
