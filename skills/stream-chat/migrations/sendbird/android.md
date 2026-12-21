# Migrating Sendbird -> Stream Chat (Android / Kotlin)

Read [`data-migration.md`](data-migration.md) if migrating live Sendbird data, and verify every Stream symbol in `getstream docs chat-sdk/android`.

## Migration Steps (Android)

1. **Swap dependencies:** Remove `com.sendbird.sdk:sendbird-chat` / `uikit` from Gradle. Add `maven("https://stream-io-repo.com")` and `io.getstream:stream-chat-android-compose` (Compose) or `stream-chat-android-ui-components` (XML/Views) - preserve the app's existing UI framework.
2. **Replace init & auth:** Replace `SendbirdUIKit.init` / `SendbirdChat.connect` with `ChatClient.Builder(apiKey, applicationContext).withPlugins(...).build()` once in `Application.onCreate()`, connecting via `TokenProvider` (never `ChatClient.devToken()`).
3. **Map UI & models:**
   - `ChannelListFragment` / `ChannelListActivity` -> `ChannelsScreen` (Compose) or `ChannelListView` (XML)
   - `ChannelFragment` / `ChannelActivity` -> `ChannelScreen` (Compose v7+) or `MessageListView` + `MessageComposerView` (XML)
   - `GroupChannel` -> `Channel` (`cid = "messaging:<id>"`); `BaseMessage` -> `Message` (`extraData: Map<String, Any>` or custom `Attachment`)
   - `SendbirdUIKit` themes/adapters -> `StreamDesign.Colors`/`Typography` + `ChatComponentFactory` (see [`../../design-matching/android.md`](../../design-matching/android.md))
   - Push (`SendbirdChat.registerPushToken`) -> Stream Firebase push device generator in `ChatClient.Builder` (confirm exact plugin in `$d`)
4. **Verify:** Remove all `com.sendbird.*` imports and Gradle coordinates, ensure ViewModels use `viewModels { factory }` / `hiltViewModel()` (never `remember {}`), and verify channel list, messages, reactions, threads, and push.
