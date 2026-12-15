# Stream Feeds v2 -> v3 Analysis Checklist & Sample Limits

Detailed field-by-field analysis checklist and sample caveats referenced from `SKILL.md`.

## Activities (`activities[].extra_context`)

- **Custom field names** - any field whose name collides with a v3 reserved key, or that should be surfaced at the top level of `custom`, needs a rename entry. Fields already conventionally named need nothing.
- **Activity id** - point `id` at a stable external id (`external_id`, `post_id`, `uuid`), or use `foreign_id: "id"` ONLY after verifying no two sampled activities share a `foreign_id` (v2 allows duplicates with different `time`, v3 collides). Otherwise omit both and keep the v2 UUID.
- **Reshares / replies** - a field holding an `SA:<uuid>` ref (`shared_origin_post`) is `parent_id` (only configure when buried past autodetection).
- **Text** - `text` is the default (no config); set `text` only if stored under `body` / `message` / `content`.
- **Attachments** - media list under a custom path -> `activity_attachments_field`.
- **Actor format** - `SU:<id>` and JSON-blob actors are handled natively; custom prefixes (`User:<id>`) need `replaces`.
- **extra_context nesting** - ask whether to keep `custom.extra_context` (default), rename, or flatten (`""`).

## Reactions (`kinds` + `data`)

- **Classify every kind** into exactly one of: `comments`, `bookmarks`, `comments_bookmarks`, or plain reaction (omitted). `comments` already defaults to `["comment", "reply"]` (case-insensitive) - do not restate defaults.
- **Comment text** - defaults to `data.message`; set `comment_field` (e.g. `"text"`, not `"data.text"`) when stored elsewhere. Empty text is dropped only without attachments or http(s) URLs.
- **Replies** - top-level `parent` is default; set `parent_id_field` if nested in `data` (confirm non-replies leave that path empty).
- **Reactions on comments** - set `reaction_comment_id_field` (`"parent"` for v2 `reactions.addChild`, or `"data.comment_id"`).
- **Incompatible shapes within one kind** - flag rows a single path cannot cover instead of picking silently.
- **Legacy layout flags** - see `mapping-keys.md`; never set or list them.

## Users

The sample endpoints do not return users. Defaults cover `name` (`name`, `username`) and `image` (`image`, `profileImage`, `avatar`). Only ask/set when stored elsewhere (note `name` and `image` map v3-key -> v2-source, supporting fallback arrays).

## Limits of the Sample

State whichever apply alongside the emitted mapping:
- **At most 100 activities by insert time** (up to 2y slices; check `slices` for empty/crowded periods or recent bulk imports).
- **Reactions come from a bounded recent window** (older rare kinds may be absent from `kinds`).
- **Users are not sampled.**
- **Code may not be the only writer** (other services, mobile clients, older versions).
- **Feed groups are not evenly covered** unless scanned with `--feed`.
- **Rare shapes (< 1%)** may miss a 100-row sample; cite row support when a key rests on few rows.
- **Samples rotate** under the 5-per-kind cap on re-runs.
