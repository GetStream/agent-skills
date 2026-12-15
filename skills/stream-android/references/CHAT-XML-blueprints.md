# Chat XML - Screen Blueprints

Load only the section you are implementing. For setup, client initialization, and gotchas, see [CHAT-XML.md](CHAT-XML.md).

Per [`RULES.md`](../RULES.md) -> *Blueprints are mandatory, on every turn*: any Stream Chat XML View, Fragment, Activity, navigation handler, deep-link route, or UI customization must be preceded by reading the matching section below - including on follow-up turns inside an existing session.

---

## Request -> Blueprint section

| User request signal | Section(s) to read |
|---|---|
| "set up Stream", "initialize ChatClient", `Application` class, manifest wiring | [Application Class Blueprint](#application-class-blueprint) |
| "root host", "skip login if connected", "auto-reconnect", entry Activity | [Root Host Activity Blueprint](#root-host-activity-blueprint) |
| "login screen", "connect user", `connectUser`, token wiring | [Login Activity Blueprint](#login-activity-blueprint) |
| "channel list", `ChannelListFragment`, `ChannelListView`, channel filters/sort | [Channel List Blueprint](#channel-list-blueprint) |
| "channel screen", "message list", "open a channel", `ChannelFragment`, `MessageListView` + `MessageComposerView` | [Channel Screen Blueprint](#channel-screen-blueprint) |
| "navigate to channel", "open channel on tap", "tap a channel", channel click handler | [Channel Tap Handling / Deep-link Blueprint](#channel-tap-handling--deep-link-blueprint) + [Channel Screen Blueprint](#channel-screen-blueprint) |
| "deep link", push notification -> channel, intent extras for `cid` | [Channel Tap Handling / Deep-link Blueprint](#channel-tap-handling--deep-link-blueprint) |
| "theme", colors, custom row layout, branding via `TransformStyle` | [Custom Theming Blueprint](#custom-theming-blueprint) |
| "custom channel item", channel row layout, custom view holder | [Custom Channel Item Blueprint](#custom-channel-item-blueprint) |
| "logout", switch users, tear down session | [Logout Blueprint](#logout-blueprint) |

If the request is something not covered (Video, Feeds, Compose, or an XML surface not listed above), do not fabricate APIs - say the blueprint is not bundled and fall back per [`RULES.md`](../RULES.md).

---

## Application Class Blueprint

Build `ChatClient` and configure global SDK state (`ChatUI`, `TransformStyle`) once in `Application.onCreate()`, before any Stream View inflates.

```kotlin
package com.example.streamchat

import android.app.Application
import android.content.pm.ApplicationInfo
import io.getstream.chat.android.client.ChatClient
import io.getstream.chat.android.client.logger.ChatLogLevel

class App : Application() {
    override fun onCreate() {
        super.onCreate()

        configureChatUi()

        val logLevel = if ((applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE) != 0) ChatLogLevel.ALL else ChatLogLevel.NOTHING

        ChatClient.Builder("your_api_key", applicationContext)
            .logLevel(logLevel)
            .build()
    }

    private fun configureChatUi() {
        // Optional: ChatUI / TransformStyle configuration goes here.
        // See the Custom Theming Blueprint.
    }
}
```

Register the `Application` in `AndroidManifest.xml`:

```xml
<application
    android:name=".App"
    android:theme="@style/Theme.MyApp"
    android:label="@string/app_name">
    <!-- activities ... -->
</application>
```

**Wiring:**
- `Application.onCreate()` runs before any Activity, so `ChatClient.instance()` is safe to call from any Activity / Fragment lifecycle method.
- The host application theme **must** descend from `Theme.MaterialComponents.*` or `Theme.Material3.*` - Stream Views read Material attributes at inflation time.
- The XML SDK artifact transitively pulls in offline + state plugins; no extra Builder calls are required for default behavior.

---

## Root Host Activity Blueprint

Gate the app on connection state. Skips login if a previous session is still connected.

```kotlin
import android.content.Intent
import android.os.Bundle
import androidx.appcompat.app.AppCompatActivity
import io.getstream.chat.android.client.ChatClient

class StartupActivity : AppCompatActivity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val next = if (ChatClient.instance().getCurrentUser() != null) {
            Intent(this, ChannelsActivity::class.java)
        } else {
            Intent(this, LoginActivity::class.java)
        }
        startActivity(next)
        finish()
    }
}
```

Mark `StartupActivity` as the launcher in `AndroidManifest.xml`:

```xml
<activity android:name=".StartupActivity"
    android:exported="true">
    <intent-filter>
        <action android:name="android.intent.action.MAIN" />
        <category android:name="android.intent.category.LAUNCHER" />
    </intent-filter>
</activity>
```

**Wiring:**
- `ChatClient.instance().getCurrentUser()` is non-null while a user is connected and survives process restarts when offline persistence is enabled (default).
- For a single-Activity app with Navigation Component, replace this Activity with a start destination that branches the same way before inflating any Stream View.

---

## Login Activity Blueprint

Show a login Activity before connecting. Invoke `connectUser` once per session, not on every Activity entry.

```kotlin
import android.content.Intent
import android.os.Bundle
import android.widget.Button
import android.widget.EditText
import android.widget.ProgressBar
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity
import io.getstream.chat.android.client.ChatClient
import io.getstream.chat.android.models.User
import io.getstream.result.Result

class LoginActivity : AppCompatActivity(R.layout.activity_login) {

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val userIdField = findViewById<EditText>(R.id.userIdField)
        val nameField = findViewById<EditText>(R.id.nameField)
        val errorLabel = findViewById<TextView>(R.id.errorLabel)
        val progress = findViewById<ProgressBar>(R.id.progress)
        val connect = findViewById<Button>(R.id.connectButton)

        connect.setOnClickListener {
            val userId = userIdField.text.toString().trim()
            if (userId.isEmpty()) return@setOnClickListener

            connect.isEnabled = false
            progress.visibility = ProgressBar.VISIBLE
            errorLabel.text = ""

            val user = User(
                id = userId,
                name = nameField.text.toString().ifBlank { userId },
            )

            // Demo wiring only. In production, fetch the token from your backend
            // and pass a TokenProvider to connectUser instead of a static string.
            ChatClient.instance()
                .connectUser(user, token = "your_static_token_here")
                .enqueue { result ->
                    progress.visibility = ProgressBar.GONE
                    connect.isEnabled = true
                    when (result) {
                        is Result.Success -> {
                            startActivity(Intent(this, ChannelsActivity::class.java))
                            finish()
                        }
                        is Result.Failure -> errorLabel.text = result.value.message
                    }
                }
        }
    }
}
```

`activity_login.xml` is a vertical `LinearLayout` (or `ConstraintLayout`) with `R.id.userIdField`, `R.id.nameField`, `R.id.errorLabel`, `R.id.progress`, `R.id.connectButton`.

**Wiring:**
- `connectUser(...).enqueue { ... }` already hops back to the main thread for the callback - Activity state updates are safe to write directly.
- For an expiring token, swap the `token = "..."` argument for a `TokenProvider` (see [CHAT-XML.md - User Authentication](CHAT-XML.md#user-authentication)).

---

## Channel List Blueprint

### Drop-in `ChannelListFragment`

The Fragment supplies the header, search, and list. The host Activity implements the listener interfaces and the SDK auto-discovers them via `findListener()`. **Do not** call `.setOnXxxClickListener(...)` on the inner Views from the host - they are reset whenever the Fragment re-binds.

```kotlin
import android.os.Bundle
import androidx.appcompat.app.AppCompatActivity
import io.getstream.chat.android.models.Channel
import io.getstream.chat.android.models.Message
import io.getstream.chat.android.ui.feature.channels.ChannelListFragment

class ChannelsActivity :
    AppCompatActivity(R.layout.activity_channels),
    ChannelListFragment.ChannelListItemClickListener,
    ChannelListFragment.HeaderActionButtonClickListener,
    ChannelListFragment.HeaderUserAvatarClickListener,
    ChannelListFragment.SearchResultClickListener {

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (savedInstanceState == null) {
            supportFragmentManager.beginTransaction()
                .replace(
                    R.id.container,
                    ChannelListFragment.newInstance {
                        showHeader(true)
                        showSearch(true)
                        headerTitle("Messages")
                    },
                )
                .commit()
        }
    }

    override fun onChannelClick(channel: Channel) {
        startActivity(ChannelActivity.createIntent(this, cid = channel.cid))
    }

    override fun onActionButtonClick() { /* open new-channel sheet */ }
    override fun onUserAvatarClick() { /* open profile / logout */ }
    override fun onSearchResultClick(message: Message) {
        startActivity(ChannelActivity.createIntent(this, cid = message.cid, messageId = message.id))
    }
}
```

`activity_channels.xml`:

```xml
<FrameLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/container"
    android:layout_width="match_parent"
    android:layout_height="match_parent" />
```

### Bound `ChannelListView` (custom shell)

Drop down to the View when you want a custom Activity layout (e.g. tabs, a master-detail pane).

```kotlin
import androidx.activity.viewModels
import io.getstream.chat.android.client.ChatClient
import io.getstream.chat.android.models.Filters
import io.getstream.chat.android.models.querysort.QuerySortByField
import io.getstream.chat.android.ui.feature.channels.list.ChannelListView
import io.getstream.chat.android.ui.viewmodel.channels.ChannelListViewModel
import io.getstream.chat.android.ui.viewmodel.channels.ChannelListViewModelFactory
import io.getstream.chat.android.ui.viewmodel.channels.bindView

class CustomChannelsShellActivity : AppCompatActivity(R.layout.activity_custom_channels) {

    private val factory by lazy {
        ChannelListViewModelFactory(
            filter = Filters.and(
                Filters.eq("type", "messaging"),
                Filters.`in`("members", listOf(ChatClient.instance().getCurrentUser()?.id ?: "")),
            ),
            sort = QuerySortByField.descByName("last_updated"),
            limit = 30,
        )
    }
    private val viewModel: ChannelListViewModel by viewModels { factory }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val channelListView = findViewById<ChannelListView>(R.id.channelListView)
        viewModel.bindView(channelListView, this)
        channelListView.setChannelItemClickListener { channel ->
            startActivity(ChannelActivity.createIntent(this, cid = channel.cid))
        }
    }
}
```

**Wiring:**
- `ChannelListFragment.newInstance { ... }` exposes only `customTheme(themeResId)`, `showHeader(...)`, `showSearch(...)`, `headerTitle(...)`. Filter / sort customization is done by overriding `getFilter()` / `getSort()` in a `ChannelListFragment` subclass - `newInstance` does not accept those.
- Bound `ChannelListView` listeners (`setChannelItemClickListener`, `setChannelLongClickListener`, `setChannelDeleteClickListener`, `setChannelLeaveClickListener`) **are** wired directly on the View - they are overwritten by `bindView` only for state, not for clicks.
- Always call `bindView` from the host's `onCreate` (or `onViewCreated`), not from a callback - the binding subscribes to the lifecycle owner you pass in.

---
---

## Reference Modules (Load Only What You Need)

| Module | Covers | Size |
|---|---|---:|
| [`CHAT-XML-blueprints-channel-screen-blueprint.md`](CHAT-XML-blueprints-channel-screen-blueprint.md) | Channel Screen Blueprint; Channel Tap Handling / Deep-link Blueprint; Custom Theming Blueprint | 15.6 KB |
