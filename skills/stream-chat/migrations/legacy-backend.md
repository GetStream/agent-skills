# Legacy `stream-chat-*` -> Unified OpenAPI Server SDK Migration

**Docs lead:** Read your language's reference page first (names, client, requests, responses), then look up methods by `--section` in `legacy-server-sdk-operations.md` and `legacy-server-sdk-blocklists.md` (never read them whole):

```bash
cat "$(getstream docs chat/<lang> legacy-server-sdk-reference.md)"
getstream docs chat/<lang> legacy-server-sdk-operations.md --section "<heading>"   # Users, Channels, Messages, ...
getstream docs search chat/<lang> "<A> <B> <C>" --limit 6
```

## 1. Legacy -> Unified OpenAPI SDK Map

| Language | Legacy Package (remove) | Unified OpenAPI Package | CLI Doc ID |
|---|---|---|---|
| **Go** | `github.com/GetStream/stream-chat-go/v*` | `github.com/GetStream/getstream-go/v*` (verify current `/vN` in `_index.md`) | `chat/go-golang` |
| **Python** | `stream-chat` | `getstream` | `chat/python` |
| **Java** | `io.getstream:stream-chat-java` | `io.getstream:stream-sdk-java` | `chat/java` |
| **Ruby** | `stream-chat-ruby` | `getstream-ruby` | `chat/ruby` |
| **PHP** | `get-stream/stream-chat` | `getstream/getstream-php` | `chat/php` |
| **.NET / C#** | `stream-chat-net` | `getstream-net` | `chat/dotnet-csharp` |

(Node / TS users migrating to multi-product backends move from `stream-chat` to `@stream-io/node-sdk`, doc ID `chat/node`.)

## 2. Migration Procedure (M1-M7)

1. **M1 (Set expectations):** Tell the user every legacy call moves to the unified SDK with identical runtime behavior; calls that cannot preserve behavior are listed by `file:line` for human review.
2. **M2 (Full inventory):** Find the dependency manifest (`go.mod`, `pyproject.toml`, `requirements.txt`, `pom.xml`, `Gemfile`, `composer.json`, `*.csproj`) and grep for every legacy import, alias, exported constant, client constructor, and call site.
3. **M3 (Classify every call site):**
   - **Safe:** The typed unified method sends the same wire request and returns equivalent values.
   - **Kept:** The typed method differs or lacks a field -> keep legacy behavior through the SDK's lower-level raw request method (never silently drop a field; `legacy-server-sdk-blocklists.md --section "Keeping legacy behavior"`).
   - **Changed / Decision:** No layer reproduces legacy behavior -> fail loudly with an error naming only the operation, never user data. NEVER a silent no-op.
4. **M4-M6 (Plan, apply, sweep):** Apply edits across manifests and all source files so **zero legacy package imports remain** (unless intentionally kept under M3).
5. **M7 (Report & verify):** Summarize bucket counts, list every non-Safe call by `file:line`, and verify syntax/compile cleanliness.

## 3. Non-Negotiable Migration Traps

Each trap compiles cleanly and silently changes runtime behavior. Verify exact names and shapes on the referenced doc pages:

- **Behavior changes first:** Read `legacy-server-sdk-blocklists.md --section "Behavior changes"` before classifying (env var renames, async deletes, single-target -> batch calls, flagging, unban).
- **Users:** `UpsertUsers` is renamed to `UpdateUsers` in the unified SDK and takes a map keyed by user ID (`legacy-server-sdk-operations.md --section "Users"`).
- **Channels & messages:** Verify where each operation lives (client root, product namespace, or channel object) and how tokens are minted (`legacy-server-sdk-operations.md --section "Where each operation lives"`, `legacy-server-sdk-reference.md --section "Client"`).
- **Blocklists:** Always call `ListBlockLists` BEFORE `CreateBlockList` to avoid duplicate-name failures; method names use capital `L` (`BlockList`) while JSON fields stay lowercase (`blocklist`/`blocklists`; `legacy-server-sdk-blocklists.md --section "Blocklists"`).
- **Webhooks:** Fix any legacy handler that decodes and re-encodes JSON before verifying. Read raw body bytes BEFORE JSON parsing (`io.ReadAll(r.Body)`, `express.raw`, etc.), verify `x-signature` with the SDK verifier or constant-time HMAC-SHA256 (`hmac.Equal`, `timingSafeEqual`), and return HTTP `401` on missing/invalid signature before any side effect (`platform webhooks.md --section "Verifying and Parsing Events"`).
- **Constants & config:** Sweep exported legacy constants (push providers, sort directions, timeouts, custom HTTP clients, proxies); many are renamed in the generated SDK (`legacy-server-sdk-blocklists.md --section "Value parity"` and `--section "Client configuration"`).
