# Stream Chat - React Native & Expo

**Docs lead:** Pin the installed major first, read that major's start pages, write the code from them, then verify what they do not show in ONE search (v10 paths below; `--outline` lists another major's):

```bash
cat "$(getstream docs chat-sdk/react-native/v<major> getting-started/installation.md)"   # packages, native config, New Architecture
cat "$(getstream docs chat-sdk/react-native/v<major> getting-started/quick-start.md)"    # client, providers, channel list, threads
getstream docs search chat-sdk/react-native/v<major> "<A> <B> <C>" --limit 6
```

## Non-Negotiable React Native / Expo Pitfalls

1. **Match package to project lane:** Use `stream-chat-expo` on Expo projects and `stream-chat-react-native` on bare React Native CLI projects. Check `stream-chat-react-native-core` and matching `stream-chat` peer version in `package.json`. Never mix majors or bump an existing project's major unasked.
2. **Provider hierarchy at app root:** Wrap the root tree in `GestureHandlerRootView` -> `OverlayProvider` -> `Chat` (single client initialized once at app root; never `disconnectUser()` on screen unmount).
3. **Offline storage, push devices, connection state & account switch:** With `enableOfflineSupport` enabled, always reset/clear the local SQLite database (`resetDB`) on logout or account switch so previous user messages never leak (`state/offline-support/offline-support.md`). On v10 (`stream-chat` v10), push device registration uses `client.createDevice({ id, push_provider, push_provider_name })` and `client.deleteDevice({ id })` (v9 `addDevice`/`removeDevice` and the `connection.changed` event were removed; `release-guides/upgrade-to-v10.md`, `features/app-experience/push-notifications.md`).
4. **Native build & Expo Go constraints:** Both packages rely on native modules (`react-native-gesture-handler`, `react-native-reanimated`, `react-native-svg`, `@op-engineering/op-sqlite` or offline store). Use an Expo development build / prebuild rather than plain Expo Go when native plugins or push notifications are required; check `getting-started/installation.md` for New Architecture requirements.
5. **Simulator verification, design matching & Sendbird migration:** See `stream` -> `simulator-verification.md`, [`../design-matching/react-native.md`](../design-matching/react-native.md), and [`../migrations/sendbird/react-native.md`](../migrations/sendbird/react-native.md).
