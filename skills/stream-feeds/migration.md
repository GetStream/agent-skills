# Stream Activity Feeds v2 -> v3 Migration Workflow

**Docs lead:** The official v2 -> v3 migration pages are in the **server** docs `activity-feeds/<server-lang>` (`node`, `go`, `python`, `java`, `ruby`, `php`, `dotnet`). Read the porting plan first, then the sections you need of `v2-to-v3-code-migration.md`, `v2-to-v3-mapping-keys.md` and `v2-to-v3-migration.md` (42 KB; never read it whole). Use `activity-feeds/<client>` only for client UI hooks:

```bash
cat "$(getstream docs activity-feeds/node v2-to-v3-porting-plan.md)"                  # switch-over order, read paths (8 KB)
getstream docs activity-feeds/node v2-to-v3-code-migration.md --section "<heading>"   # Activities, Follows, Reading feeds, ...
getstream docs activity-feeds/node v2-to-v3-mapping-keys.md --section "<heading>"     # Activity keys, Reaction keys, User keys
getstream docs search activity-feeds/node "<A> <B> <C>" --limit 6
```

## 1. Workflow Order

1. **Sample and inventory:** Inspect the user's v2 sample JSON (if provided) and the v2 source files: the v2 packages (`getstream`, `react-activity-feed`, `stream_feed`), their feed classes, and comments stored as reactions. Skip live v2 API sampling when a sample export is already provided; keep v3 doc reads to 1-2 targeted sections.
2. **Produce `v3-sync-mapping.json`:** Use **ONLY** the canonical keys of `v2-to-v3-mapping-keys.md`. Omit keys whose default already fits (an empty mapping is valid when the v2 data already matches v3 conventions). Never invent keys, and **never set or mention any legacy boolean layout flag** in output or prose.
3. **Port server and client code to v3:** Replace the v2 packages with `@stream-io/node-sdk` (or the unified server SDK of your language) + `@stream-io/feeds-react-sdk` (or the target v3 client SDK), switch reaction-based comments to first-class comments, and wire the self-follow (`timeline:<id>` follows `user:<id>`) + a visible Follow/Unfollow UI control.
4. **Safe 4-step cutover (NEVER dual-write):**
   1) Writes stay on v2 (live sync mirrors to v3).
   2) Shadow-read from v3 behind a flag and diff against v2.
   3) Serve reads from v3 (writes still on v2).
   4) Switch ALL writes to v3 and stop writing to v2 in a single deploy (writing to both duplicates every write).

## 2. Mapping Keys: What Goes Wrong

Every key lives in the mapping object of the v2 -> v3 sync config, shared by live sync and bulk export. Keys, defaults and value types are in `v2-to-v3-mapping-keys.md`; copy them from there, never from memory.

- **Activity id precedence:** Three sources can set the v3 activity id, in a fixed order, and an overridden v2 id is kept in custom data (`--section "v3 activity id precedence"`).
- **A rename moves, it does not copy:** Any key that is not a canonical one renames a field; whether the value has a dot decides where the field lands (`--section "Generic field renames"`).
- **Empty is not unset:** For the key that says where the v2 extra context goes, an empty string flattens it into custom data; leaving the key out keeps the default (`--section "Activity keys"`).
- **Reaction kinds:** By default the comment and reply kinds become first-class comments. Other kinds become bookmarks, comment bookmarks or renamed reactions only when listed (`--section "Reaction keys"`, `--section "Reaction envelope paths"`).
- **User keys run the other way** (v3 field first, v2 source second), apply to users only, and are switched off with an empty string or false (`--section "User keys"`).
