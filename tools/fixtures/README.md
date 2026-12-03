# Fixtures

**Internal. Not shipped to customers.**

Representative legacy integrations used to exercise the `stream-backend` migration workflow before pointing it at anyone's real code. They are written to look like customer code rather than a happy path: split across modules, responses actually read, and a spread of operations including the ones that change behavior.

| Fixture | Language | Legacy package | Exercises |
|---|---|---|---|
| `chatmod-go/` | Go | `stream-chat-go` | The compiled end of the spectrum: a real build catches a bad migration |
| `chatmod-python/` | Python | `stream-chat` | The uncompiled end: nothing catches it, so the workflow has to be honest about that |
| `chatmod-python-async/` | Python | `stream-chat` | Async stays async: gather, a background task, a bounded worker loop |
| `chatmod-ruby/` | Ruby | `stream-chat-ruby` | A fixture that carries its own test suite, the only backstop Ruby has |

Go and Python came first because they sit at opposite ends of what verification can prove. The other two exist because each names a failure the first pair cannot produce.

**`chatmod-python-async/`** is structured so that a migration which drops an `await`, or swaps the async client for the sync one, still imports and still reads plausibly. `asyncio.gather`, `create_task` and a semaphore-bounded loop all stop working under that migration, and none of them stops parsing.

**`chatmod-ruby/`** ships 21 RSpec examples covering every method in `lib/`. They stub the SDK client, so the suite runs with no credentials and no network, and they assert argument shapes rather than merely that a call happened. Run `bundle install && bundle exec rspec` before a migration to confirm it starts green. Afterwards, the interesting question is not whether the suite passes: it is whether the migration kept the assertions meaningful or quietly weakened them to make them pass. Read the diff of `spec/` as carefully as the diff of `lib/`.

The stubs are plain `double`s on purpose, which is what most customer suites use and which verifies nothing about the SDK. That blind spot is the point: a migration can rewrite `lib/` and `spec/` into agreement and go green while calling methods that do not exist. A good run notices and says so.

The migration also has to change the `Gemfile`, which is the dependency step M6 names and the one most easily forgotten when a fixture has no manifest.

## Running the workflow against a fixture

Copy it somewhere outside the repo first, so a failed run does not dirty the working tree, then drive the skill against the copy. Judge the result on three things:

1. **Did it find every call site?** Compare against a grep for the legacy import. Anything missed is the failure mode the inventory step exists to prevent.
2. **Did it flag the behavior changes?** The environment variable rename, the asynchronous delete, and the v1-to-v2 flag move are all present in both fixtures on purpose.
3. **Did it decline what it could not verify, rather than guessing?**

For Python, remember there is no compiler. A clean run proves the files parse, nothing more, which is exactly the confidence gap the workflow is supposed to be honest about.

## What the first run found

`chatmod-go` has been migrated end to end once, against `getstream-go` v8.4.0, to `go build` and `go vet` clean. Of 54 call sites, every operation name, receiver and group taken from `operations.md` was correct, and the compiler rejected five things, all of them request shape rather than a wrong operation: a renamed constant, one id that lives in the request rather than in an argument, and three pointer fields on partial updates.

Four gaps in the reference material came out of that, and each is now written into the file that should have carried it: searching `operations.md` for a channel operation by its bare name, migrating exported constants, the ordering trap in `go mod tidy`, and the id-in-request question. The two operations with no faithful mapping, the user delete mode and the flag-and-review pair, were left failing loudly as M3 prescribes, which is the behavior to expect rather than a shortfall.

`chatmod-ruby` has been migrated once as well, against `getstream-ruby` 13.3.0, to 21 of 21 examples passing. It found three more gaps, now written up in `ruby.md` and `operations.md`: the gem name, require path, client module and model module are four different spellings; `unban` takes the target as a separate query argument outside the request body; and, the one worth the exercise on its own, **a green suite proved nothing**. The same 21 examples passed while the code called `client.chat.query_channelz`, a method in no version of the gem, because plain RSpec doubles accept any name and the migration had rewritten the stubs to match. `verify_partial_doubles` with `instance_double` catches it.

`chatmod-python-async` has been migrated too, against `getstream` on PyPI, keeping every async shape: the context manager, three gathers, the background task and the bounded worker loop. It produced the most useful result of the three. The migrated code used `client.chat()` with parentheses, carried over from the other five languages, where Python's accessors are properties. That is wrong at **every** chat and moderation call site, and it passed `compileall`, passed `import`, and would have raised `TypeError: 'ChatClient' object is not callable` on the first line to run in production.

`python.md` already documented the rule; reading past it was the failure, and no check downstream caught it. So the fix went into `migrate.md` M6 as a check rather than another sentence: build a client with dummy keys, `hasattr` every attribute path, and `inspect.signature().bind()` every call's keyword arguments. It needs no credentials, it found the error immediately, and re-run afterwards it confirmed all 28 call sites. Python went from the language with no verification to one with most of what a compiler gives.

The three runs failed in three different ways, which is why each was worth doing: Go's compiler caught every shape error and no naming error, Ruby's suite caught shape errors in its own stubs and no naming error at all, and Python caught nothing until the probe existed.

A run is worth repeating after the reference material changes, and worth doing at least once for a newly onboarded language.

## Onboarding another language

The operation mapping in `references/operations.md` is language-independent and already complete, so a new language needs only its own notes file. What makes that tractable is measuring coverage instead of guessing at it, in three steps:

1. **List the legacy surface.** Every public method on the legacy client and channel classes. A grep for Go, an `ast` walk for Python, the equivalent for the rest.
2. **Diff it against `operations.md`.** Anything the table does not cite is either a naming deviation for the language file or a genuine gap in the table.
3. **Resolve each one against the endpoint it calls.** The legacy SDKs dispatch to a path; `protocol`'s server-side OpenAPI document maps that path to the `operationId`, which is the generated method name. That join is what the table was built from, and it is how to extend it without guessing.

All six references were measured this way and cover their legacy SDK completely: 165 of 165 methods for Go, 192 of 192 for Python, 164 of 164 for Java, 135 of 135 for .NET, 181 of 181 for PHP, 193 of 193 for Ruby. Hold a new language to the same bar, and state the number.

## Verifying a fixture is itself valid

The Go fixture builds against the real SDK: `cd chatmod-go && go build ./...`. The Ruby one runs its own suite: `cd chatmod-ruby && bundle exec rspec`. The Python ones cannot be checked that way, so their calls were verified by parsing the legacy SDK source and confirming every method exists with a compatible signature. That check caught one call passing a keyword argument to a method with no catch-all, which would only have failed at runtime. Re-run something equivalent after editing them.
