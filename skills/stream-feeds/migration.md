# Stream Activity Feeds v2 -> v3 Migration Workflow

**Docs lead:** Read the official v2 -> v3 migration docs from the **server** archive `getstream docs activity-feeds/<server-lang>` (`node`, `go`, `python`, `java`, `ruby`, `php`, `dotnet` -> `$d/v2-to-v3-migration.md`, `$d/v2-to-v3-code-migration.md`, `$d/v2-to-v3-mapping-keys.md`, `$d/v2-to-v3-porting-plan.md`), and fetch `activity-feeds/<client>` only for client UI hooks:

```bash
d=$(getstream docs activity-feeds/node)
getstream docs search activity-feeds/node "<symbol or topic>" --limit 6
```

## 1. Workflow Order

1. **Sample & inventory:** Inspect the user's v2 sample JSON (if provided) and v2 source files (`getstream`, `react-activity-feed`, `stream_feed`, `FlatFeed`, `StreamApp`, `reactions.add('comment', ...)`). Skip live v2 API sampling when a sample export is already provided; keep v3 doc reads to 1-2 targeted pages in `$d`.
2. **Produce `v3-sync-mapping.json`:** Use **ONLY** the canonical keys below. Omit keys whose default already fits (an empty `{}` mapping is valid when v2 data already matches v3 conventions). Never invent keys, and **never set or name any legacy boolean layout flag** in output or prose.
3. **Port server & client code to v3:** Replace v2 packages with `@stream-io/node-sdk` (or unified server SDK) + `@stream-io/feeds-react-sdk` (or target v3 client SDK), switch reaction-based comments to first-class `addComment`, and wire self-follow (`timeline:<id>` follows `user:<id>`) + a visible Follow/Unfollow UI control.
4. **Safe 4-step cutover (NEVER dual-write):**
   1) Writes stay on v2 (live sync mirrors to v3).
   2) Shadow-read from v3 behind a flag and diff against v2.
   3) Serve reads from v3 (writes still on v2).
   4) Switch ALL writes to v3 and stop writing to v2 in a single deploy (writing to both duplicates every write).

## 2. Canonical `mapping` Keys Reference

Every key below lives inside the `mapping` object of the v2 -> v3 sync config (shared by both live sync and bulk export).

### Activity Keys
- `id` (string dot-path into `extra_context`, default `""`): highest-precedence v3 activity ID source.
- `foreign_id` (string): literal `"id"` promotes v2 `foreign_id` to v3 activity `id` (v3 ID precedence: `id` -> `foreign_id: "id"` -> v2 UUID; overridden UUID preserved in `custom.original_id`). Any other value is a field rename.
- `parent_id` (string): `extra_context` field holding parent activity ref for reshares/replies.
- `activity_attachments_field` (string dot-path, default `""`): lift list into v3 `attachments`.
- `text` (string, default `"text"`): `extra_context` field feeding v3 `Text`.
- `object` (string): rename of `object` when v2 value is a JSON object (plain refs stay under `object`).
- `extra_context` (string, default `"extra_context"`): key under v3 `custom` holding the v2 bag (`""` flattens directly into `custom` - distinct from unset).
- `replaces` (`map[string]string`, default `{}`): literal substitutions on user/foreign IDs applied before `SU:` prefix stripping.
- *Generic rename:* any other `key: value` moves (not copies) a field; dotless value promotes to top-level v3 `custom`, dotted value moves inside `extra_context`.

### Reaction Keys
- `comments` (`[]string`, default `["comment", "reply"]`): v2 reaction kinds -> v3 first-class **comments** (case-insensitive).
- `bookmarks` (`[]string`, default `[]`): kinds -> v3 activity bookmarks.
- `comments_bookmarks` (`[]string`, default `[]`): kinds -> comment bookmarks (v2 reaction carries comment `foreign_id` in top-level `parent`).
- `reactions` (`map[v2kind]v3type`, default `{}`): rename reaction kinds.
- `comment_field` (string, default `"message"`): key inside reaction `data` (not a `data.` path) holding comment text.
- `attachments_field` (string dot-path, default `"attachments"`): field inside reaction `data` holding attachments.
- `parent_id_field` (envelope path, default `"parent"`): non-empty marks a reply (`""` disables).
- `reaction_comment_id_field` (envelope path, default `""`): routes reaction targeting a comment to `AddCommentReaction`.

### User Keys (Direction: `v3_field: v2_source`)
- `name` (dot-path, list, or `false`; default `"name"`, then `"username"`).
- `image` (dot-path, list, or `false`; default `"image"`, then `"profileImage"`, then `"avatar"`).
- Apply to users only (never treated as activity renames); set `""` or `false` to disable.
