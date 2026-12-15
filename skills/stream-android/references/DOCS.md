# Stream Android - CLI Docs Lookup (Chat, Video, Feeds, Agents)

Always read official Android docs locally via `getstream docs` first (zero web fetches, exact valid doc IDs). **Never append sub-paths like `/compose/overview` to the CLI doc ID - pass ONLY the exact doc ID from the table below, then read files inside `$d`.**

```bash
d=$(getstream docs chat-sdk/android)            # Chat Android UI (Compose & XML, v7 Latest)
c=$(getstream docs chat/android)                # Chat low-level client/API reference
v=$(getstream docs video/android)               # Video Android (Compose & core)
f=$(getstream docs activity-feeds/android)      # Activity Feeds v3 Android
a=$(getstream docs agents/kotlin)               # Stream Agents Kotlin-only slice

cat "$d/INDEX.md"                               # browse pages in the archive
getstream docs search chat-sdk/android "ChannelsScreen" --limit 6   # instant hit lookup
```

---

## Exact Doc IDs & Search

| Product | Exact CLI Doc ID (preferred) | Fast Symbol Search |
|---|---|---|
| **Chat UI (Compose & XML, v7)** | `getstream docs chat-sdk/android` | `getstream docs search chat-sdk/android "<symbol>" --limit 6` |
| **Chat Client / API Reference** | `getstream docs chat/android` | `getstream docs search chat/android "<symbol>" --limit 6` |
| **Video (Compose & Core)** | `getstream docs video/android` | `getstream docs search video/android "<symbol>" --limit 6` |
| **Activity Feeds (v3)** | `getstream docs activity-feeds/android` | `getstream docs search activity-feeds/android "<symbol>" --limit 6` |
| **Stream Agents (Kotlin)** | `getstream docs agents/kotlin` | `getstream docs search agents/kotlin "<symbol>" --limit 6` |

Previous Chat majors: `chat-sdk/android/v6`, `chat-sdk/android/v5`. Confirm `$d/INDEX.md` matches the target major (`v7` for new Chat apps). Web fallback (only if CLI is unavailable): `https://getstream.io/docs/llms.txt`.

---

## Lookup Workflow

1. Run `d=$(getstream docs <exact-id>)` from the table above (never append page paths to the CLI id).
2. Find the exact page via `getstream docs search <id> "<symbol>"` or by searching `$d/INDEX.md` for the exact Composable/class name (`ChannelsScreen`, `MessagesScreen`, `ChatClient.Builder`, `StreamVideoBuilder`, `CallContent`).
3. Read ONLY the 1-3 relevant `.md` files inside `$d/`.
4. When a bundled reference in `references/` disagrees with a live doc page in `$d/`, the live doc page wins.

## Relationship to Bundled References

- **Rules (`../RULES.md`)** and **`references/MAVEN-REPOSITORY.md`** cover Android-specific pitfalls and Maven coordinate checks (`stream-io-repo.com`).
- **Live CLI docs (`$d/`)** are the authoritative source for API signatures, Compose components, offline plugin setup, Video calling, and Feeds v3.
- Use `references/<PRODUCT>-<UI_LAYER>.md` only for concise Android wiring notes and custom slot checklists; prefer live CLI docs over duplicating boilerplate.

## Version Lookup

Verify current published versions via `references/MAVEN-REPOSITORY.md` (`maven-metadata.xml`, never `search.maven.org`). Add coordinates to `gradle/libs.versions.toml` when the project uses a version catalog.
