# Legacy `stream-chat-*` -> Unified OpenAPI Server SDK Migration

**Docs lead:** Read your language's reference page first (names, client, requests, responses), then look up the methods by section in `legacy-server-sdk-operations.md` and `legacy-server-sdk-blocklists.md` (23-26 KB each; never read them whole):

```bash
cat "$(getstream docs chat/<lang> legacy-server-sdk-reference.md)"
getstream docs chat/<lang> legacy-server-sdk-operations.md --section "<heading>"   # Users, Channels, Messages, ...
getstream docs search chat/<lang> "<A> <B> <C>" --limit 6
```

## 1. Legacy -> Unified OpenAPI SDK Map

| Language | Legacy Package (remove) | Unified OpenAPI Package | CLI Doc ID |
|---|---|---|---|
| **Go** | `github.com/GetStream/stream-chat-go/v*` | `github.com/GetStream/getstream-go/v*` (verify the current major in `_index.md`) | `chat/go-golang` |
| **Python** | `stream-chat` | `getstream` | `chat/python` |
| **Java** | `io.getstream:stream-chat-java` | `io.getstream:stream-sdk-java` | `chat/java` |
| **Ruby** | `stream-chat-ruby` | `getstream-ruby` | `chat/ruby` |
| **PHP** | `get-stream/stream-chat` | `getstream/getstream-php` | `chat/php` |
| **.NET / C#** | `stream-chat-net` | `getstream-net` | `chat/dotnet-csharp` |

(Node / TS users migrating to multi-product backends move from `stream-chat` to `@stream-io/node-sdk`, doc ID `chat/node`.)

## 2. Migration Procedure (M1-M7)

1. **M1 (Set expectations):** Tell the user every legacy call moves to the unified SDK with identical runtime behavior; calls that cannot preserve behavior are listed by file and line for human review.
2. **M2 (Full inventory):** Find the dependency manifest (`go.mod`, `pyproject.toml`, `requirements.txt`, `pom.xml`, `Gemfile`, `composer.json`, the .NET project file) and grep for every legacy import, alias, exported constant, client constructor, and call site.
3. **M3 (Classify every call site):**
   - **Safe:** The typed unified method sends the same wire request and returns equivalent values.
   - **Kept:** The typed method differs or lacks a field -> keep legacy behavior through the SDK's lower-level raw request method (never silently drop a field; `legacy-server-sdk-blocklists.md --section "Keeping legacy behavior"`).
   - **Changed / Decision:** No layer reproduces legacy behavior -> fail loudly with an error that names only the operation, never user data. NEVER a silent no-op.
4. **M4-M6 (Plan, apply, sweep):** Apply edits across manifests and all source files so **zero legacy package imports remain** (unless intentionally kept under M3).
5. **M7 (Report and verify):** Summarize bucket counts, list every non-Safe call by file and line, and verify syntax/compile cleanliness.

## 3. Non-Negotiable Migration Traps

Each trap compiles clean and changes what the application does. The exact names and shapes are on the pages named; never write them from memory.

- **Behavior changes first:** Read `legacy-server-sdk-blocklists.md --section "Behavior changes"` before classifying. It lists what changes silently: environment variable names, deletes that became asynchronous, single-target calls that became batches, flagging, unban.
- **Users:** Upserting users is renamed in the unified SDK and takes a map keyed by user id (`legacy-server-sdk-operations.md --section "Users"`).
- **Channels and messages:** Check where each operation lives (on the client, a product namespace, or a channel object) and how tokens are minted (`legacy-server-sdk-operations.md --section "Where each operation lives"`, `legacy-server-sdk-reference.md --section "Client"`).
- **Blocklists:** Always list block lists BEFORE creating one, to avoid duplicate-name failures. Method names and JSON fields spell and capitalize the word differently (`legacy-server-sdk-blocklists.md --section "Blocklists"`).
- **Webhooks:** Fix any legacy handler that decodes and re-encodes JSON before verifying. Always read the exact raw body bytes BEFORE JSON parsing, verify the signature header with the SDK's verifier or a constant-time HMAC-SHA256 compare, and return HTTP 401 on a missing or invalid signature before any side effect (`getstream docs platform webhooks.md --section "Verifying and Parsing Events"`).
- **Constants and config:** Sweep exported legacy constants (push providers, sort directions, timeouts, custom HTTP clients and proxies); many are renamed in the generated SDK (`legacy-server-sdk-blocklists.md --section "Value parity"` and `--section "Client configuration"`).
