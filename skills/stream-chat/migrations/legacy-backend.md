# Legacy `stream-chat-*` -> Unified OpenAPI Server SDK Migration

**Docs lead:** Always verify exact package versions, client init, and typed request/response structs in `getstream docs chat/<lang>` (read `$d/legacy-server-sdk-reference.md` for your language and `$d/legacy-server-sdk-operations.md` / `$d/legacy-server-sdk-blocklists.md` for exact method mappings):

```bash
d=$(getstream docs chat/<lang>)
# Fast path: read $d/legacy-server-sdk-reference.md and $d/_index.md directly
getstream docs search chat/<lang> "<method or struct>" --limit 6
```

## 1. Legacy -> Unified OpenAPI SDK Map

| Language | Legacy Package (remove) | Unified OpenAPI Package | CLI Doc ID |
|---|---|---|---|
| **Go** | `github.com/GetStream/stream-chat-go/v*` | `github.com/GetStream/getstream-go/v*` (verify current `/vN` in `$d`) | `chat/go-golang` |
| **Python** | `stream-chat` | `getstream` (`from getstream import Stream`) | `chat/python` |
| **Java** | `io.getstream:stream-chat-java` | `io.getstream:stream-sdk-java` | `chat/java` |
| **Ruby** | `stream-chat-ruby` | `getstream-ruby` | `chat/ruby` |
| **PHP** | `get-stream/stream-chat` | `getstream/getstream-php` | `chat/php` |
| **.NET / C#** | `stream-chat-net` | `getstream-net` | `chat/dotnet-csharp` |

(Node / TS users migrating to multi-product backends move from `stream-chat` to `@stream-io/node-sdk`, doc ID `chat/javascript`.)

## 2. Migration Procedure (M1-M7)

1. **M1 (Set expectations):** Tell the user every legacy call moves to the unified SDK with identical runtime behavior; calls that cannot preserve behavior are listed by `file:line` for human review.
2. **M2 (Full inventory):** Find the dependency manifest (`go.mod`, `pyproject.toml`, `requirements.txt`, `pom.xml`, `Gemfile`, `composer.json`, `*.csproj`) and `grep -rn` (always quote `--include='*.ext'`) for every legacy import, alias, exported constant, client constructor, and call site.
3. **M3 (Classify every call site):**
   - **Safe:** Typed unified method sends the same wire request and returns equivalent values.
   - **Kept:** Typed method differs or lacks a field -> keep legacy behavior via the SDK's lower-level raw request method (never silently drop a field!).
   - **Changed / Decision:** No layer reproduces legacy behavior -> fail loudly (`NotImplementedError` / `errors.New(...)` naming only the operation, never user data), NEVER a silent no-op or `pass`.
4. **M4-M6 (Plan, apply, sweep):** Apply edits across manifests and all source files so **zero legacy package imports remain** (unless intentionally kept under M3).
5. **M7 (Report & verify):** Summarize bucket counts, list every non-Safe call by `file:line`, and verify syntax/compile cleanliness.

## 3. Non-Negotiable Migration Traps

- **Users:** Legacy `UpsertUsers` / `upsert_users` -> unified `UpdateUsers` / `update_users` (keyed by user ID map in request struct; check exact shape in `$d`).
- **Channels & messages:** Verify exact client namespace (`client.Chat().Channel(type, id)` in Go, `client.chat.*` / `client.video.*` / `client.moderation.*`) and token minting (`CreateToken` / `create_token`) in `$d`.
- **Blocklists:** Always call `ListBlockLists` BEFORE `CreateBlockList` to avoid duplicate-name failures. Method names use capital `L` (`BlockList` / `block_lists`), while JSON payload/response fields stay lowercase (`blocklist` / `blocklists`).
- **Webhooks (`x-signature`):** Fix any legacy handler that decodes and re-marshals JSON before verifying! Always read exact raw body bytes (`io.ReadAll(r.Body)`, `await request.body()`, `request.raw_post`) BEFORE JSON parsing, verify HMAC-SHA256 with constant-time compare (`hmac.Equal`, `hmac.compare_digest`, or SDK verifier), and return HTTP `401` on missing/invalid signature before side effects.
- **Constants & config:** Sweep exported legacy constants (push providers, sort directions, timeouts, custom HTTP clients/proxies) - they are often renamed in the generated SDK.
