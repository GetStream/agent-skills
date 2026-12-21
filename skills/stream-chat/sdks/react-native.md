# Stream Chat - React Native & Expo

**Docs lead:** Pin the installed major first, read that major's start pages, write the code from them, then verify what they do not show in ONE search (v10 paths below; `--outline` lists another major's):

```bash
cat "$(getstream docs chat-sdk/react-native/v<major> getting-started/installation.md)"   # packages, native config, New Architecture
cat "$(getstream docs chat-sdk/react-native/v<major> getting-started/quick-start.md)"    # client, providers, channel list, threads
getstream docs search chat-sdk/react-native/v<major> "<A> <B> <C>" --limit 6
```

## Non-Negotiable React Native / Expo Pitfalls

1. **Match package to project lane:** Use `stream-chat-expo` on Expo projects and `stream-chat-react-native` on bare React Native CLI projects. Check in `package.json` that the core package and `stream-chat` are on matching majors. Never mix majors or bump an existing project's major unasked.
2. **Provider hierarchy at app root:** Wrap the root tree in the gesture handler root view, then the SDK's overlay provider, then its chat provider, as the quick start shows. One client, initialized once at the app root; never disconnect it when a screen unmounts.
3. **Offline storage, push devices, connection state and account switch:** With offline support enabled, always reset the local database on logout or account switch so one user's messages never reach the next session (`state/offline-support/offline-support.md`). On v10, registering a push device and listening for connection changes work differently: the v9 device calls and the connection-changed client event are removed (`release-guides/upgrade-to-v10.md`, `features/app-experience/push-notifications.md`).
4. **Native build and Expo Go constraints:** Both packages rely on native modules (gesture handler, reanimated, SVG, and SQLite for the offline store). Use an Expo development build or prebuild rather than plain Expo Go when native plugins or push notifications are required; `getting-started/installation.md` states the New Architecture requirement.
5. **Simulator verification, design matching and Sendbird migration:** See `stream` -> `simulator-verification.md`, [`../design-matching/react-native.md`](../design-matching/react-native.md), and [`../migrations/sendbird/react-native.md`](../migrations/sendbird/react-native.md).
