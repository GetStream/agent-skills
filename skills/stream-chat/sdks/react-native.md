# Stream Chat - React Native & Expo

**Docs lead:** Pin the installed major first, then read that major's CLI docs:

```bash
d=$(getstream docs chat-sdk/react-native/v<major>)
getstream docs search chat-sdk/react-native/v<major> "<symbol>" --limit 6
```

## Non-Negotiable React Native / Expo Pitfalls

1. **Match package to project lane:** Use `stream-chat-expo` on Expo projects and `stream-chat-react-native` on bare React Native CLI projects. Check `stream-chat-react-native-core` and matching `stream-chat` peer version in `package.json`. Never mix majors or bump an existing project's major unasked.
2. **Provider hierarchy at app root:** Wrap the root tree in `GestureHandlerRootView` -> `OverlayProvider` -> `Chat` (single client initialized once at app root; never `disconnectUser()` on screen unmount).
3. **Offline storage, push devices & account switch (`resetDB`):** When `enableOfflineSupport` is enabled, always pass `resetDB` / clear local SQLite cache on user logout or account switch so previous user messages never leak into the next session (verify exact option in `$d`). On v10 (`stream-chat` v10), push device registration uses `client.createDevice({ id, push_provider, push_provider_name })` and `client.deleteDevice({ id })` (not removed v9 `addDevice`/`removeDevice`).
4. **Native build & Expo Go constraints:** `stream-chat-expo` / `stream-chat-react-native` rely on native modules (`react-native-gesture-handler`, `react-native-reanimated`, `react-native-svg`, `@op-engineering/op-sqlite` or offline store). Use Expo Dev Client / prebuild rather than plain Expo Go when native plugins or push notifications are required; check `$d` for New Architecture compatibility.
5. **Simulator verification, design matching & Sendbird migration:** See `stream` -> `simulator-verification.md`, [`../design-matching/react-native.md`](../design-matching/react-native.md), and [`../migrations/sendbird/react-native.md`](../migrations/sendbird/react-native.md).
