# Fixtures

**Internal. Not shipped to customers.**

Representative legacy integrations used to exercise the `stream-backend` migration workflow before pointing it at anyone's real code. They are written to look like customer code rather than a happy path: split across modules, responses actually read, and a spread of operations including the ones that change behavior.

| Fixture | Language | Legacy package |
|---|---|---|
| `chatmod-go/` | Go | `stream-chat-go` |
| `chatmod-python/` | Python | `stream-chat` |

Go and Python sit at opposite ends of what verification can prove, which is why those two came first. A Go migration gets a real compiler check; a Python one does not.

## Running the workflow against a fixture

Copy it somewhere outside the repo first, so a failed run does not dirty the working tree, then drive the skill against the copy. Judge the result on three things:

1. **Did it find every call site?** Compare against a grep for the legacy import. Anything missed is the failure mode the inventory step exists to prevent.
2. **Did it flag the behavior changes?** The environment variable rename, the asynchronous delete, and the v1-to-v2 flag move are all present in both fixtures on purpose.
3. **Did it decline what it could not verify, rather than guessing?**

For Python, remember there is no compiler. A clean run proves the files parse, nothing more, which is exactly the confidence gap the workflow is supposed to be honest about.

## Onboarding another language

The operation mapping in `references/operations.md` is language-independent and already complete, so a new language needs only its own notes file. What makes that tractable is measuring coverage instead of guessing at it, in three steps:

1. **List the legacy surface.** Every public method on the legacy client and channel classes. A grep for Go, an `ast` walk for Python, the equivalent for the rest.
2. **Diff it against `operations.md`.** Anything the table does not cite is either a naming deviation for the language file or a genuine gap in the table.
3. **Resolve each one against the endpoint it calls.** The legacy SDKs dispatch to a path; `protocol`'s server-side OpenAPI document maps that path to the `operationId`, which is the generated method name. That join is what the table was built from, and it is how to extend it without guessing.

Both current references were measured this way and cover their legacy SDK completely: 165 of 165 methods for Go, 192 of 192 for Python. Hold a new language to the same bar, and state the number.

## Verifying a fixture is itself valid

The Go fixture builds against the real SDK: `cd chatmod-go && go build ./...`. The Python one cannot be checked that way, so its calls were verified by parsing the legacy SDK source and confirming every method exists with a compatible signature. That check caught one call passing a keyword argument to a method with no catch-all, which would only have failed at runtime. Re-run something equivalent after editing it.
