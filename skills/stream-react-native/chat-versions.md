# Chat React Native SDK majors

Follow the shared Chat major-version discipline in [`../stream-react/chat-versions.md`](../stream-react/chat-versions.md) (pin installed major, never mix majors, never bump unasked, confirm every symbol in that major's docs). React Native specifics:

## 1. Pin the installed packages

Check the lane wrapper (`stream-chat-react-native` on RN CLI, `stream-chat-expo` on Expo), `stream-chat-react-native-core` (where the SDK source lives), and `stream-chat`:

```bash
grep -E '"(stream-chat|stream-chat-react-native|stream-chat-expo|stream-chat-react-native-core)"' package.json
node -p "require('stream-chat-react-native-core/package.json').version" 2>/dev/null
node -p "const p=require('stream-chat-react-native-core/package.json'); (p.dependencies||{})['stream-chat'] || (p.peerDependencies||{})['stream-chat']" 2>/dev/null
```

Without `node_modules`, inspect `package.json`/lockfile and `npm view stream-chat-react-native-core@<version> dependencies peerDependencies`. For new Expo projects, install `stream-chat-expo`'s npm `latest` dist-tag plus its matching `stream-chat` peer.

## 2. Read that major's CLI docs

```bash
getstream docs list | grep -i "React Native v"
getstream docs search chat-sdk/react-native/v<major> "<symbol>" --limit 6
d=$(getstream docs chat-sdk/react-native/v<major>)
```

Web fallback (if CLI lags a newly released Latest major): check the title of `https://getstream.io/chat/docs/sdk/react-native/llms.txt` first (Latest is served unversioned on web; older/prerelease majors live at `.../v<major>/llms.txt`).

## 3. AI migration guides (`develop` branch)

Default branch is `develop` (not `master`):

```bash
curl -s https://api.github.com/repos/GetStream/stream-chat-react-native/contents/ai-docs | jq -r '.[].name'
curl -s https://raw.githubusercontent.com/GetStream/stream-chat-react-native/develop/ai-docs/<file> | head -1
```

Check `git ls-remote --heads https://github.com/GetStream/stream-chat-react-native` for unreleased major branches (`?ref=<branch>`). When confirming APIs, also check installed `stream-chat-react-native-core` source directly.
