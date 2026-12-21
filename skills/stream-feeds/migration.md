# Stream Activity Feeds v2 -> v3 Migration Workflow

**Docs lead:** Read the official v2 -> v3 migration docs from the **server** archive `activity-feeds/<server-lang>` (`node`, `go`, `python`, `java`, `ruby`, `php`, `dotnet`). Read `v2-to-v3-porting-plan.md` first, then read `v2-to-v3-code-migration.md`, `v2-to-v3-mapping-keys.md`, and `v2-to-v3-migration.md` by `--section` (use `activity-feeds/<client>` only for client UI hooks):

```bash
cat "$(getstream docs activity-feeds/node v2-to-v3-porting-plan.md)"                  # switch-over order, read paths
getstream docs activity-feeds/node v2-to-v3-code-migration.md --section "<heading>"   # Activities, Follows, Reading feeds, ...
getstream docs activity-feeds/node v2-to-v3-mapping-keys.md --section "<heading>"     # Activity keys, Reaction keys, User keys
getstream docs search activity-feeds/node "<A> <B> <C>" --limit 6
```

## 1. Workflow Order

1. **Sample & inventory:** Inspect the user's v2 sample JSON (if provided) and v2 source files (`getstream`, `react-activity-feed`, `stream_feed`, `FlatFeed`, `StreamApp`, `reactions.add('comment', ...)`). Skip live v2 API sampling when a sample export is already provided; keep v3 doc reads to 1-2 targeted sections.
2. **Produce `v3-sync-mapping.json`:** Use **ONLY** the canonical keys in `v2-to-v3-mapping-keys.md`. Omit keys whose default already fits (an empty `{}` mapping is valid when v2 data already matches v3 conventions). Never invent keys, and **never set or name any legacy boolean layout flag** in output or prose.
3. **Port server & client code to v3:** Replace v2 packages with `@stream-io/node-sdk` (or unified server SDK) + `@stream-io/feeds-react-sdk` (or target v3 client SDK), switch reaction-based comments to first-class `addComment`, and wire self-follow (`timeline:<id>` follows `user:<id>`) + a visible Follow/Unfollow UI control.
4. **Safe 4-step cutover (NEVER dual-write):**
   1) Writes stay on v2 (live sync mirrors to v3).
   2) Shadow-read from v3 behind a flag and diff against v2.
   3) Serve reads from v3 (writes still on v2).
   4) Switch ALL writes to v3 and stop writing to v2 in a single deploy (writing to both duplicates every write).

## 2. Canonical `mapping` Key Traps (`v2-to-v3-mapping-keys.md`)

Every key lives inside the `mapping` object of the v2 -> v3 sync config (shared by live sync and bulk export). Verify exact defaults and value types in `v2-to-v3-mapping-keys.md`:

- **Activity ID precedence (`--section "v3 activity id precedence"`):** `id` (dot-path into `extra_context`) -> `foreign_id: "id"` -> v2 UUID (overridden UUID is preserved in `custom.original_id`).
- **Generic renames move, never copy (`--section "Generic field renames"`):** Any non-canonical `key: value` moves the field; a dotless value promotes to top-level v3 `custom`, while a dotted value moves inside `extra_context`.
- **`extra_context: ""` is distinct from unset (`--section "Activity keys"`):** Empty string `""` flattens `extra_context` directly into `custom`; omitting the key keeps the default `"extra_context"`.
- **Reaction kinds (`--section "Reaction keys"`, `--section "Reaction envelope paths"`):** `comments` defaults to `["comment", "reply"]` (v3 first-class comments); `bookmarks`, `comments_bookmarks`, and `reactions` rename/route only when listed; `comment_field` and `attachments_field` are keys inside reaction `data` (not `data.` paths), whereas `parent_id_field` and `reaction_comment_id_field` are envelope paths.
- **User keys run the reverse direction (`v3_field: v2_source`, `--section "User keys"`):** `name` and `image` apply to users only (never activity renames); set `""` or `false` to disable.
