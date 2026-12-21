# Stream Moderation - Blocklists & Config Operations

**Docs lead:** Read the blocklist page by section and verify exact request structs in `moderation/<lang>`:

```bash
getstream docs moderation/<lang> configuration/filters.md --section "<heading>" --lang <lang>   # Create a Blocklist, List Blocklists, Attach a Blocklist to a Policy
getstream docs search moderation/<lang> "<A> <B> <C>" --limit 6
```

## Blocklist Lifecycle & Naming

1. **Exact operation names (`BlockList` with capital `L`):**
   - `ListBlockLists` - check existing blocklists **before** calling `CreateBlockList` to avoid duplicate-name errors.
   - `CreateBlockList` - creates a named word/phrase list (supports list type, substring, leet, and plural matching options).
   - `GetBlockList`, `UpdateBlockList`, `DeleteBlockList`, `ImportBlockList`.
   - **Response field spelling trap:** Method names use `BlockList` (capital `L`), while JSON response fields remain lowercase `blocklist` / `blocklists`. Do not rename response field accesses to `blockList`.
2. **Attaching blocklists to moderation configs (`UpsertConfig`):**
   - Attach named blocklists inside `UpsertConfig` (scoped by `key` + optional `team`) with explicit behavior (`block`, `flag`, or `shadow_block`).
   - Because `CreateBlockList` and `UpsertConfig` mutate app-wide settings, run `getstream status` and confirm the linked app before mutating production traffic (`stream` -> `cli-shared-rules.md`).
3. **Entity types for `flag`:**
   - Chat message: `stream:chat:v1:message`
   - User: `stream:user`
   - Video call: `stream:video:v1:call`
   - Activity Feed item: `stream:feeds:v2:activity` (confirm latest entity type string in `getstream docs moderation/<lang>`)
4. **Moderator actions (`submitAction` vs `mute`):**
   - `submitAction` supports `ban`, `shadow_ban`, `unban`, `restore`, `delete_message`, `mark_reviewed`, `reject_appeal`, and `custom` (`mute` is a separate call taking `MuteRequest`, not a `submitAction` action) - verify exact action payloads in `getstream docs moderation/<lang> content-moderation/actions.md --section "Request Parameters"`.
