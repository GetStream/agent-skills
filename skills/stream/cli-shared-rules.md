# Shared Stream App & CLI Write Safety Rules

Shared rules referenced by all product skills before running app-wide CLI mutations.

## App-Wide CLI Writes (`getstream api`)

Writes through `getstream api` that change product configuration (channel types, feed groups, moderation configs, app settings) are **app-wide**:

1. **Always run `getstream status` first** and tell the user which linked app and environment will be changed, so a stale CLI binding never mutates a production app by accident.
2. **Ask before each app-wide write**, and run it only once the user agrees.
3. **Exception (new Video call type in Development):** Creating a brand-new call type does not affect existing traffic. When `getstream status` shows a Development environment, create it under a unique app-specific name without asking and mention it in your summary. Outside Development, ship a one-command setup script instead. Never modify an existing call type without asking.

## Video Primary Use-Case Label

For Video apps, offer to label the app's primary use case once (metadata only, no runtime effect), and set it after the user agrees:

```bash
getstream api UpdateApp --request '{"video_primary_use_case":"livestreaming"}'
```

Allowed values: `video-calling`, `voice-calling`, `livestreaming`, `audio-rooms`, `ai-agents`, `live-shopping`, `other`. Derive from what the app does (any commerce signal -> `live-shopping`; unsure -> `other`), not the call type name.
