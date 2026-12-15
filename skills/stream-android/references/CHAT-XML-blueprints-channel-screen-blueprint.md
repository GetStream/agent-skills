# CHAT-XML-blueprints - Channel Screen Blueprint

Part of [`CHAT-XML-blueprints.md`](CHAT-XML-blueprints.md).

## Channel Screen Blueprint

### Drop-in `ChannelFragment`

The SDK ships a self-contained Fragment that stacks `ChannelHeaderView`, `MessageListView`, and `MessageComposerView` and wires all three ViewModels.

```kotlin
import android.content.Context
import android.content.Intent
import android.os.Bundle
import androidx.appcompat.app.AppCompatActivity
import io.getstream.chat.android.ui.feature.messages.ChannelFragment

class ChannelActivity :
    AppCompatActivity(R.layout.activity_channel),
    ChannelFragment.BackPressListener {

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val cid = intent.getStringExtra(EXTRA_CID) ?: error("cid required")
        val messageId = intent.getStringExtra(EXTRA_MESSAGE_ID)

        if (savedInstanceState == null) {
            supportFragmentManager.beginTransaction()
                .replace(
                    R.id.container,
                    ChannelFragment.newInstance(cid) {
                        showHeader(true)
                        messageId(messageId)
                    },
                )
                .commit()
        }
    }

    override fun onBackPress() {
        finish()
    }

    companion object {
        const val EXTRA_CID = "cid"
        const val EXTRA_MESSAGE_ID = "messageId"

        fun createIntent(context: Context, cid: String, messageId: String? = null) =
            Intent(context, ChannelActivity::class.java)
                .putExtra(EXTRA_CID, cid)
                .putExtra(EXTRA_MESSAGE_ID, messageId)
    }
}
```

`activity_channel.xml`:

```xml
<FrameLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/container"
    android:layout_width="match_parent"
    android:layout_height="match_parent" />
```

### Custom screen layout (bound trio)

When the drop-in Fragment doesn't fit (custom toolbar, a side pane, extra Views around the composer), inflate the three Views yourself and wire them with the shared `ChannelViewModelFactory`:

`activity_custom_channel.xml`:

```xml
<androidx.constraintlayout.widget.ConstraintLayout
    xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:app="http://schemas.android.com/apk/res-auto"
    android:layout_width="match_parent"
    android:layout_height="match_parent">

    <io.getstream.chat.android.ui.feature.messages.header.ChannelHeaderView
        android:id="@+id/channelHeaderView"
        android:layout_width="0dp"
        android:layout_height="wrap_content"
        app:layout_constraintTop_toTopOf="parent"
        app:layout_constraintStart_toStartOf="parent"
        app:layout_constraintEnd_toEndOf="parent" />

    <io.getstream.chat.android.ui.feature.messages.list.MessageListView
        android:id="@+id/messageListView"
        android:layout_width="0dp"
        android:layout_height="0dp"
        app:layout_constraintTop_toBottomOf="@id/channelHeaderView"
        app:layout_constraintBottom_toTopOf="@id/messageComposerView"
        app:layout_constraintStart_toStartOf="parent"
        app:layout_constraintEnd_toEndOf="parent" />

    <io.getstream.chat.android.ui.feature.messages.composer.MessageComposerView
        android:id="@+id/messageComposerView"
        android:layout_width="0dp"
        android:layout_height="wrap_content"
        app:layout_constraintBottom_toBottomOf="parent"
        app:layout_constraintStart_toStartOf="parent"
        app:layout_constraintEnd_toEndOf="parent" />

</androidx.constraintlayout.widget.ConstraintLayout>
```

See [`CHAT-XML.md`](CHAT-XML.md) for the exact `ChannelHeaderViewModel` / `MessageListViewModel` / `MessageComposerViewModel` imports and `bindView(...)` wiring; attach `ChannelActivity` lifecycle & back-button navigation around that same binding.

**Wiring:**
- `ChannelFragment.newInstance(cid) { ... }` exposes `customTheme(themeResId)`, `showHeader(...)`, `messageId(...)`, `threadLoadOlderToNewer(...)`. Anything beyond that requires either subclassing `ChannelFragment` or building the trio yourself.
- `ChannelViewModelFactory(applicationContext, cid)` resolves all three ViewModels (`ChannelHeaderViewModel`, `MessageListViewModel`, `MessageComposerViewModel`) from a single factory instance - that's what makes `viewModels { factory }` reuse the same factory cleanly.
- The `bindView` extensions wire cross-View defaults (composer edit/reply state, jump-to-quoted-message). Don't re-implement those handlers unless you're replacing them.
- `MessageListView`, `MessageComposerView`, and `ChannelHeaderView` each expose their own listener setters (`setBackButtonClickListener`, `setMessageEditHandler`, etc.) - use them for navigation hooks; do not try to drive them through ViewModels.

---

## Channel Tap Handling / Deep-link Blueprint

### Route a tap into your channel destination

```kotlin
override fun onChannelClick(channel: Channel) {
    startActivity(ChannelActivity.createIntent(this, cid = channel.cid))
}
```

`onChannelClick` is the listener method on `ChannelListFragment.ChannelListItemClickListener` - implement it on the host Activity (or parent Fragment) and the SDK auto-discovers it. For the bound `ChannelListView`, use `setChannelItemClickListener { channel -> ... }`.

### Intercept a tap without navigating

For analytics, an action sheet, or a side-effect-only tap, return without launching a destination:

```kotlin
override fun onChannelClick(channel: Channel) {
    analytics.track("channel_tapped", mapOf("cid" to channel.cid))
    // no navigation
}
```

### Deep-link from a push notification

Stream's `NotificationHandlerFactory.createNotificationHandler(...)` calls a `newMessageIntent` lambda when the user taps a chat push. Build an Intent that launches your channel destination directly with the `cid` and optional `messageId`:

```kotlin
// In your Application's ChatClient.Builder(...) chain:
val notificationConfig = NotificationConfig(
    pushDeviceGenerators = listOf(/* FirebasePushDeviceGenerator(...) */),
)
val notificationHandler = NotificationHandlerFactory.createNotificationHandler(
    context = applicationContext,
    notificationConfig = notificationConfig,
    newMessageIntent = { message, channel ->
        ChannelActivity.createIntent(
            context = applicationContext,
            cid = channel.cid,
            messageId = message.id,
        )
    },
)

ChatClient.Builder(apiKey, applicationContext)
    .notifications(notificationConfig, notificationHandler)
    .build()
```

In `ChannelActivity`, read the extras into the `ChannelFragment.Builder`:

```kotlin
ChannelFragment.newInstance(cid) {
    messageId(intent.getStringExtra(EXTRA_MESSAGE_ID))
}
```

**Wiring:**
- `Channel.cid` is the canonical `"<type>:<id>"` string - pass it as a single intent extra instead of two separate fields.
- `messageId(...)` jumps the message list to that message on first display (used by push deep-links).
- The pre-built `ChannelListFragment` does not select a channel by id on its own - for a master-detail layout that highlights the current channel, drop down to bound `ChannelListView` + your own selection state.

---

## Custom Theming Blueprint

The XML SDK has two paths. Use whichever is shorter for the change you need; reach for `TransformStyle` first.

### `TransformStyle` (runtime, code-only)

Set transformers in `Application.onCreate()` before any Stream View inflates. Each `*Style` is a `data class` - use `.copy(...)` with named parameters. Open the matching style class in the SDK source before referencing a field; do not enumerate fields from memory.

```kotlin
import io.getstream.chat.android.ui.helper.StyleTransformer
import io.getstream.chat.android.ui.helper.TransformStyle

class App : Application() {
    override fun onCreate() {
        super.onCreate()
        configureStyleTransformers()
        ChatClient.Builder("your_api_key", applicationContext).build()
    }

    private fun configureStyleTransformers() {
        TransformStyle.channelListStyleTransformer = StyleTransformer { defaultStyle ->
            defaultStyle.copy(/* fields on ChannelListViewStyle */)
        }
        // Same pattern for messageListStyleTransformer, messageListItemStyleTransformer,
        // messageComposerStyleTransformer, channelHeaderStyleTransformer, and the
        // many specialized transformers (avatars, reactions, attachments, search,
        // audio recorder, thread list, ...) declared in TransformStyle.kt.
    }
}
```

### XML theme attribute overlay

Brand the entire SDK at the theme level by inheriting from a Material theme and overriding the relevant attributes. Apply the theme on `<application>` (or on the host Activity).

```xml
<!-- res/values/themes.xml -->
<style name="Theme.MyApp" parent="Theme.MaterialComponents.DayNight.NoActionBar">
    <item name="colorPrimary">@color/brand_primary</item>
    <item name="colorOnSurface">@color/brand_on_surface</item>
    <!-- Stream-specific attribute overrides go here. Verify any
         streamUi* attribute against the SDK's attrs.xml before using it. -->
</style>
```

```xml
<!-- AndroidManifest.xml -->
<application
    android:name=".App"
    android:theme="@style/Theme.MyApp">
    <!-- ... -->
</application>
```

**Wiring:**
- `TransformStyle.*` is set-and-leave: once configured, every subsequent inflation of the matching View applies the override. Setting it after a View is already on screen does not refresh the live View - recreate the Activity / Fragment to pick up changes.
- Prefer `TransformStyle` for code-driven branding; reach for XML attributes when you need theme variants (light/dark/branded) coordinated with the rest of your app's theming.
- The host Activity's theme **must** descend from a `Theme.MaterialComponents.*` or `Theme.Material3.*` family - Stream Views read Material attributes during inflation.

---

## Custom Channel Item Blueprint

For style-only changes (text size, avatar size, bubble drawables), use `TransformStyle.channelListStyleTransformer` instead - see [Custom Theming Blueprint](#custom-theming-blueprint). Drop down to a `ChannelListItemViewHolderFactory` only when you need a fundamentally different row layout.

```kotlin
import android.view.LayoutInflater
import android.view.ViewGroup
import io.getstream.chat.android.ui.feature.channels.list.adapter.ChannelListItem
import io.getstream.chat.android.ui.feature.channels.list.adapter.viewholder.BaseChannelListItemViewHolder
import io.getstream.chat.android.ui.feature.channels.list.adapter.viewholder.ChannelListItemViewHolderFactory

class CustomChannelListItemViewHolderFactory : ChannelListItemViewHolderFactory() {

    override fun createViewHolder(
        parentView: ViewGroup,
        viewType: Int,
    ): BaseChannelListItemViewHolder {
        if (viewType == TYPE_CUSTOM) {
            val binding = ItemCustomChannelBinding.inflate(
                LayoutInflater.from(parentView.context), parentView, false,
            )
            return CustomChannelViewHolder(
                binding,
                listenerContainer.channelClickListener,
                listenerContainer.channelLongClickListener,
            )
        }
        return super.createViewHolder(parentView, viewType)
    }

    override fun getItemViewType(item: ChannelListItem): Int {
        if (item is ChannelListItem.ChannelItem) return TYPE_CUSTOM
        return super.getItemViewType(item)
    }

    companion object {
        private const val TYPE_CUSTOM = 1
    }
}
```

The base factory exposes `listenerContainer: ChannelListListenerContainer` (with `channelClickListener`, `channelLongClickListener`, `deleteClickListener`, `moreOptionsClickListener`, `userClickListener`, `swipeListener`), `visibilityContainer`, `iconProviderContainer`, and `style` - pass through whichever your custom view holder needs.

```kotlin
// Wire on the View (bound shell):
channelListView.setViewHolderFactory(CustomChannelListItemViewHolderFactory())
```

**Wiring:**
- `ChannelListItem.ChannelItem` exposes `channel: Channel` - read name, last message, etc. off `channel`. For unread count, use the extension `channel.currentUserUnreadCount()` from `io.getstream.chat.android.client.extensions`.
- Subclass `BaseChannelListItemViewHolder` for your custom view holder; override `bind(channelItem, diff)` to update on data changes.
- Always delegate to `super.createViewHolder(...)` / `super.getItemViewType(...)` for items you don't customize, so built-in row types still render.
- For `ChannelListFragment`, override `setupChannelList(channelListView)` in a Fragment subclass and call `setViewHolderFactory(...)` there.

---

## Logout Blueprint

For full logout (no follow-up `connectUser`), `disconnect(flushPersistence = true)` to clear the Room cache. For switching to another user in one call, prefer `ChatClient.switchUser(...)` - it disconnects, deletes the push device, and connects the new user atomically.

```kotlin
import android.content.Intent
import io.getstream.chat.android.client.ChatClient
import io.getstream.result.Result

fun logout(onComplete: () -> Unit) {
    ChatClient.instance().disconnect(flushPersistence = true).enqueue { result ->
        when (result) {
            is Result.Success -> onComplete()
            is Result.Failure -> { /* surface error */ }
        }
    }
}

// Usage - switch to login after logout:
logout {
    startActivity(
        Intent(this, LoginActivity::class.java)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK),
    )
}
```

User switching (replace logout + login with a single call):

```kotlin
ChatClient.instance().switchUser(nextUser, nextToken).enqueue { result ->
    when (result) {
        is Result.Success -> { /* connected as next user */ }
        is Result.Failure -> { /* surface error */ }
    }
}
```

**Wiring:**
- `disconnect(flushPersistence = true)` clears the Room cache; pass `false` when you want to keep cached channels for the same user across temporary disconnects.
- `disconnect(...).enqueue { ... }` already hops back to the main thread for the callback - Activity / navigation calls are safe to make directly.
- `switchUser(user, token)` and `switchUser(user, tokenProvider)` are both `@JvmOverloads`; use the `TokenProvider` form for expiring tokens.
- If you roll your own switch via `disconnect(...).enqueue { connectUser(...) }`, do not call `connectUser(...)` inside the disconnect callback's `Result.Failure` branch unless you've handled the underlying error first; retrying immediately can loop on the same failing token.
