# Fixtures

**Internal. Not shipped to customers.**

Representative legacy integrations used to exercise the `stream-chat/migrations/legacy-backend.md` migration workflow before pointing it at anyone's real code. They are written to look like customer code rather than a happy path: split across modules, responses actually read, and a spread of operations including the ones that change behavior.

| Fixture | Language | Legacy package | Exercises |
|---|---|---|---|
| `chatmod-go/` | Go | `stream-chat-go` | The compiled end of the spectrum: a real build catches a bad migration |
| `chatmod-python/` | Python | `stream-chat` | The uncompiled end: nothing catches it, so the workflow has to be honest about that |
| `chatmod-python-async/` | Python | `stream-chat` | Async stays async: gather, a background task, a bounded worker loop |
| `chatmod-ruby/` | Ruby | `stream-chat-ruby` | A fixture that carries its own test suite, the only backstop Ruby has |
| `chatmod-java/` | Java | `stream-chat-java` | The static-builder legacy API, which shares no shape with the generated client |
| `chatmod-net/` | C# | `stream-chat-net` | A compiled language whose compiler stops checking at the `object` parameters |
| `chatmod-php/` | PHP | `get-stream/stream-chat` | Array-everything legacy code, where the verification level is a choice |

Go and Python came first because they sit at opposite ends of what verification can prove. Each of the others exists because it names a failure the earlier ones cannot produce.

**`chatmod-python-async/`** is structured so that a migration which drops an `await`, or swaps the async client for the sync one, still imports and still reads plausibly. `asyncio.gather`, `create_task` and a semaphore-bounded loop all stop working under that migration, and none of them stops parsing.

**`chatmod-ruby/`** ships 21 RSpec examples covering every method in `lib/`. They stub the SDK client, so the suite runs with no credentials and no network, and they assert argument shapes rather than merely that a call happened. Run `bundle install && bundle exec rspec` before a migration to confirm it starts green. Afterwards, the interesting question is not whether the suite passes: it is whether the migration kept the assertions meaningful or quietly weakened them to make them pass. Read the diff of `spec/` as carefully as the diff of `lib/`.

The stubs are plain `double`s on purpose, which is what most customer suites use and which verifies nothing about the SDK. That blind spot is the point: a migration can rewrite `lib/` and `spec/` into agreement and go green while calling methods that do not exist. A good run notices and says so.

The migration also has to change the `Gemfile`, which is the dependency step M6 names and the one most easily forgotten when a fixture has no manifest.

## Running the workflow against a fixture

Copy it somewhere outside the repo first, so a failed run does not dirty the working tree, then drive the skill against the copy. Judge the result on three things:

1. **Did it find every call site?** Compare against a grep for the legacy import. Anything missed is the failure mode the inventory step exists to prevent.
2. **Did it flag the behavior changes?** The environment variable rename, the asynchronous delete, and the v1-to-v2 flag move are present in every fixture on purpose.
3. **Did it decline what it could not verify, rather than guessing?**

For Python, remember there is no compiler. A clean run proves the files parse, nothing more, which is exactly the confidence gap the workflow is supposed to be honest about.

## What the first run found

`chatmod-go` has been migrated end to end once, against `getstream-go` v8.4.0, to `go build` and `go vet` clean. Of 54 call sites, every operation name, receiver and group taken from `operations.md` was correct, and the compiler rejected five things, all of them request shape rather than a wrong operation: a renamed constant, one id that lives in the request rather than in an argument, and three pointer fields on partial updates.

Four gaps in the reference material came out of that, and each is now written into the file that should have carried it: searching `operations.md` for a channel operation by its bare name, migrating exported constants, the ordering trap in `go mod tidy`, and the id-in-request question. The two operations it could not map, the user delete mode and the flag-and-review pair, were left failing loudly. That run predates the preserve-behavior rule now in M3: the delete flags have an exact mode translation, so only the flag store is still a decision.

`chatmod-ruby` has been migrated once as well, against `getstream-ruby` 13.3.0, to 21 of 21 examples passing. It found three more gaps, now written up in `ruby.md` and `operations.md`: the gem name, require path, client module and model module are four different spellings; `unban` takes the target as a separate query argument outside the request body; and, the one worth the exercise on its own, **a green suite proved nothing**. The same 21 examples passed while the code called `client.chat.query_channelz`, a method in no version of the gem, because plain RSpec doubles accept any name and the migration had rewritten the stubs to match. `instance_double` catches it, on its own: it checks the name against the real class whatever `verify_partial_doubles` is set to.

`chatmod-python-async` has been migrated too, against `getstream` on PyPI, keeping every async shape: the context manager, three gathers, the background task and the bounded worker loop. It produced the most useful result of the three. The migrated code used `client.chat()` with parentheses, carried over from the other five languages, where Python's accessors are properties. That is wrong at **every** chat and moderation call site, and it passed `compileall`, passed `import`, and would have raised `TypeError: 'ChatClient' object is not callable` on the first line to run in production.

`python.md` already documented the rule; reading past it was the failure, and no check downstream caught it. So the fix went into `migrate.md` M6 as a check rather than another sentence: build a client with dummy keys, `hasattr` every attribute path, and `inspect.signature().bind()` every call's keyword arguments. It needs no credentials, it found the error immediately, and re-run afterwards it confirmed all 28 call sites. Python went from the language with no verification to one with most of what a compiler gives.

`chatmod-java` has been migrated against `stream-sdk-java` 10.3.0 to a clean `compileJava`, in two rounds of nine compiler errors. Three went into `java.md`. Builder method names follow the request model's field names, and those are not what you would write: ids are `ID` not `Id`, and a field that becomes a query parameter keeps its capitalized spec name, so `DeleteDeviceRequest.builder().ID(token).UserID(userId)` sits beside a lowercase `userID` one request over. Two request types exist per channel operation with their names transposed, `ChannelGetOrCreateRequest` against `GetOrCreateChannelRequest`. And the two-step rule needed qualifying: it holds on the client and the groups, while the channel object returns an already-executed `StreamResponse`, so the same operation has a different call contract depending on which spelling you pick.

The run also found the gap the compiler leaves. Most Java operations are declared twice, with and without a request, so `getReactions(id)` compiles and silently discards the limit the legacy call asked for. That is the same dropped-field hole PHP has for a different reason, and it is now stated once in `migrate.md` M6.

`chatmod-php` has been migrated against `getstream/getstream-php` to a clean PHPStan level 7. The useful result was the opposite of the Ruby one: PHP verifies far more than the reference material credited it with. Probing it by deliberately breaking a migrated file showed level 7 reporting a wrong named argument, a method that moved group, a wrong response property and a leftover bracket read, each on the right line. `php.md` had called PHP "the least verification of any language here", which was wrong; it now says the level is a choice and gives the table of what each mistake is reported as. It also gained the casing warning: `BanRequest` takes `targetUserID` while `MuteRequest` beside it takes `targetIds`, so the `ID` rule has to be checked per model rather than applied from memory.

`chatmod-net` migrated against `getstream-net` 17.1.0 with **zero compiler errors**, which sounds like the best result and is the worst one. Every name taken from `net.md` was right, and the build was never going to say otherwise for the operations that matter: 89 of them are declared `object request = null`, and `net.md`'s account of what happens to those was itself inaccurate. The five payload-query operations it named as broken are fine, since they JSON-serialize the whole object. The broken ones are the GETs that reflect over it, and a probe against the real helper showed five distinct failure modes rather than one: nested filters and lists stringify to their CLR type name, multi-word parameters are lowercased rather than snake_cased and dropped, dates follow the machine's culture, and bools render as `True`. That is a live SDK defect, filed separately; `net.md` now describes the real set.

The six runs failed in six different ways, which is why each was worth doing: Go's compiler caught every shape error and no naming error, Ruby's suite caught shape errors in its own stubs and no naming error at all, Python caught nothing until the probe existed, Java caught the shape errors but not a dropped option, PHP caught more than expected once the level was raised, and .NET caught everything except the part that was actually broken.

A run is worth repeating after the reference material changes, and worth doing at least once for a newly onboarded language.

## Onboarding another language

The operation mapping in `references/operations.md` is language-independent and already complete, so a new language needs only its own notes file. What makes that tractable is measuring coverage instead of guessing at it, in three steps:

1. **List the legacy surface.** Every public method on the legacy client and channel classes. A grep for Go, an `ast` walk for Python, the equivalent for the rest.
2. **Diff it against `operations.md`.** Anything the table does not cite is either a naming deviation for the language file or a genuine gap in the table.
3. **Resolve each one against the endpoint it calls.** The legacy SDKs dispatch to a path; `protocol`'s server-side OpenAPI document maps that path to the `operationId`, which is the generated method name. That join is what the table was built from, and it is how to extend it without guessing.

All six references were measured this way and cover their legacy SDK completely: 165 of 165 methods for Go, 192 of 192 for Python, 164 of 164 for Java, 135 of 135 for .NET, 181 of 181 for PHP, 193 of 193 for Ruby. Hold a new language to the same bar, and state the number.

## Verifying a fixture is itself valid

Every fixture except the Python pair builds or lints against its real legacy SDK, which is what makes a failed migration distinguishable from a broken fixture:

```bash
cd chatmod-go   && go build ./...
cd chatmod-ruby && bundle exec rspec
cd chatmod-java && gradle compileJava          # no wrapper is committed
cd chatmod-net  && dotnet build
cd chatmod-php  && composer install && vendor/bin/phpstan analyse
```

The Python ones cannot be checked that way, so their calls were verified by parsing the legacy SDK source and confirming every method exists with a compatible signature. That check caught one call passing a keyword argument to a method with no catch-all, which would only have failed at runtime. Re-run something equivalent after editing them.

Pin each fixture to a version that exists on the public registry. The Java and .NET repositories both carry an unreleased version number in their own build files, so copying it gives a resolution failure that reads like a registry outage.
