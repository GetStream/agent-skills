# The migration workflow

One workflow, every server-side language. Read it start to finish before touching code.

Two things shape it. First, the customer's codebase is the subject: the migration is a reading of how *they* use the SDK, not a find-and-replace. Second, **a human reviews the result** - say so at the start, and structure the work so reviewing it is actually possible.

Reference material, read alongside this:
- [`references/operations.md`](references/operations.md) - every operation, what it becomes, and which ones change runtime behavior. Language-independent.
- The language file from the table in [`SKILL.md`](SKILL.md) - naming, client shape, requests, responses, verification.

---

## M1: Set expectations, once, at the start

Before any analysis, tell the user plainly what this is:

> I will migrate what can be migrated safely, flag what changes behavior even though it compiles, and leave anything I cannot verify for you to decide. You should review the diff before shipping it, and run your test suite against it. Some of this is a judgment about intent, and I would rather ask than guess.

Do not skip this because it sounds like boilerplate. A customer who expects a push-button migration will misread the result.

## M2: Inventory every call site

This is the step that makes the migration complete, and it is what stops call sites being missed in files nobody opened. Enumerate first, then work the list.

Find the legacy dependency, then every reference to it:

```bash
# the dependency, in whichever manifest the language uses
ls go.mod pyproject.toml requirements.txt setup.py setup.cfg Pipfile \
   Gemfile composer.json pom.xml build.gradle 2>/dev/null

# every file importing the legacy SDK, then every call site
grep -rn "<legacy package>" --include='*.go' .
```

**Quote the glob.** `--include=*.go` unquoted is expanded by the shell before `grep` sees it, and the command fails with `no matches found` rather than searching. The same applies to any manifest wildcard.

A project may have no manifest at all, or carry the dependency somewhere these commands do not look. Finding none does not mean there is none; fall back to the import lines.

Record, for each call site: file, line, the symbol called, and how the result is used. **This list is both the work-list and the done-check.** At the end, nothing on it should be unaccounted for.

**Count operations, not references.** A call site is one invocation of a legacy SDK operation. Type references, import lines, option-function arguments, exported constants and client or channel constructions are all things you must migrate, and none of them is a call site. Track them on the same list and report them separately, so the headline number means the same thing to every reader.

**Constants are the easiest of those to miss.** They are not operations, so the operation table does not list them, and they are not types, so the language file's type table does not either. A push provider or a sort direction referenced by name can be renamed on the generated side with nothing in either reference to say so. Sweep the legacy package's exported constants alongside its methods, and resolve each against the generated package.

Also note the **import alias** the codebase uses, since every reference has to move, not just the import line.

## M3: Classify every call site

Put each one in exactly one bucket, using [`references/operations.md`](references/operations.md) and the language file. Confirm each mapping against the SDK source or the official docs; the reference tells you which operation you want, and the source tells you what its signature actually is.

| Bucket | Meaning |
|---|---|
| **Safe** | Mechanical. Same behavior, different spelling. |
| **Behavior changed** | The new call works, and something about runtime behavior differs. Compiles clean, still needs the customer to act. |
| **Needs a decision** | The mapping depends on intent, and the code does not settle it. |
| **Not migrated** | No equivalent, or it cannot be verified. Left as a call that fails loudly. |

Two rules hold this together:

- **Unclassified is not safe.** If you have not established what an operation does after migration, it is not in the safe bucket. Default to "needs a decision".
- **Never drop a field.** If a call sets something with no home in the new request, that is a decision, not a detail to quietly discard. Silently losing a field is worse than reporting it.

**"Left alone" is not neutral.** Once the legacy dependency is gone, an untouched legacy call is a method that no longer exists on an object that changed type. In a compiled language it stops the build, which is fine. In Python or Ruby it is a landmine that raises only when that path runs.

Leave it as a call that fails immediately and says why, not one that quietly does nothing:

```python
# MIGRATION: no equivalent in the generated SDK. See the report.
raise NotImplementedError("unflag_message has no generated equivalent; see the migration report")
```

```go
// MIGRATION: DeleteUsers needs a mode this call cannot infer. See the report.
return errors.New("user deletion mode unresolved by the migration; see the migration report")
```

Never substitute a no-op, a `pass`, or a logged warning. The customer must find out before the code ships, not from the absence of an effect in production.

This applies to two cases, not one: an operation with no equivalent, and an operation whose equivalent exists but needs a decision you cannot make. The second is the easier one to get wrong, because a plausible-looking call compiles and ships.

## M4: Agree the plan

Show the four buckets with counts, and the behavior-changed and needs-a-decision entries in full. Ask before applying. This is the customer's chance to say "leave the flagging code alone" or "we do not use that path any more", which is cheaper to hear now than after the edit.

If nobody is there to answer, do not stall and do not skip the step. Write the plan into the report you will deliver at M7, take the most conservative reading of each open question, and carry both the question and the assumption you made alongside it. An assumption a reviewer can see is recoverable; one you never wrote down is not.

**Conservative means reversible, not minimal.** Where every available reading is irreversible in one direction or another, as with a delete mode that either destroys data or fails to, do not pick. Leave the call failing loudly per M3 and put the choice in the report. A migration that stops is recoverable; one that deletes the wrong thing is not.

## M5: Apply in reviewable slices

Work the inventory in groups that make sense to a reviewer, usually one area at a time: setup and auth, then users, then channels, then messages, then moderation, then devices.

For each slice:

1. Apply the mapping. Follow the transformation patterns in [`references/operations.md`](references/operations.md).
2. Rewrite **type references too**, not only calls. A client held in a struct field, a function parameter, a variable declaration: if the value keeps its legacy type, the migrated calls on it are not valid. This is a common cause of a migration that looks done and does not build.
3. Adjust **reads off responses**. The generated SDKs wrap results, so a field read directly from a legacy response usually moves one level down, and sometimes the field itself changed shape.
4. Re-run the search from M2 for the symbols in this slice, and confirm none survive except ones you deliberately left.

Do not refactor beyond the migration. It is a like-for-like port, and a reviewer has to be able to tell migration from improvement.

### Expect the build to be red in the middle

In a compiled language the client type changes in the first slice, and every file holding that client stops compiling until the last slice lands. That is the migration working, not failing. Do not chase a green build between slices, and do not try to keep both dependencies installed to get one: a struct field has one type, so the two cannot coexist.

Slice for the reviewer, then. Group by area if that reads better in the diff, and run the full verification once at the end. If the customer needs a working tree at every step, slice by file instead, and say that the trade is a diff that is harder to review.

## M6: Verify

Run the language's own checks. What is available differs, and so does how much it proves:

| Language | Check | What it catches |
|---|---|---|
| Go | `go mod tidy`, then `go build ./... && go vet ./...` | Wrong types, wrong arity, wrong field names |
| Java | `mvn -q compile` or `./gradlew compileJava` | The same |
| .NET | `dotnet build` | The same |
| PHP | `composer install && vendor/bin/phpstan analyse --level=7` | At level 7, wrong argument names, wrong method names, wrong response properties and leftover array access; `php -l` alone is syntax only |
| Python | `python -m compileall -q .`, then the attribute probe below, then `mypy` if configured | Parsing, then every name and keyword argument you used |
| Ruby | the test suite; `ruby -c` is syntax only | Very little without tests |

Changing the dependency is part of the migration, not a preliminary. In Go the lockfile has to be regenerated or the build fails on a checksum mismatch that reads like a network fault and sends you looking in the wrong place. Every language has its equivalent step.

**Do the manifest last, not first.** `go mod tidy` resolves what the source actually imports, so running it while legacy imports remain puts the legacy dependency straight back and drops the new one. The edit looks as though it silently failed. Migrate the code, then tidy. Any tool that derives the manifest from the source behaves the same way.

**A compiled language is not uniformly safe.** .NET declares around 110 of its generated methods with an `object` request parameter, so for those the build checks nothing at all and a wrong argument is dropped silently at runtime rather than rejected. Check the declared parameter type before trusting the compiler on a given call; `net.md` has the detail.

**Say which of these you had.** On Go, Java and .NET a clean build is real evidence, and so is a clean PHPStan level 7 run, which reports wrong names and wrong types on the right line much as a compiler would. On Ruby and Python a clean run mostly proves the files parse, so the migration is correspondingly less certain: Python can recover much of the difference with the probe below, Ruby cannot, and there **the customer's test suite is the only meaningful backstop**. State which of these you actually had rather than presenting the same confidence everywhere.

**No check in any language catches a dropped field.** A request whose optional fields all default to null or zero accepts a call that lost one, so the never-drop-a-field rule in M3 is enforced by the inventory and by nothing else. Java adds a second shape of the same gap: most operations have a no-request overload, so `getReactions(id)` compiles and quietly discards every option the legacy call set.

### Python has one real check, and it is not `compileall`

`compileall` proves the files parse. Importing them proves a little more, that the names you imported exist. Neither touches the calls themselves, and a Python migration can be wrong at **every** call site while passing both.

The check that does work needs no credentials and no network: build a client with dummy keys, then resolve each attribute path and bind each call's keyword arguments against the real signature.

```python
import inspect
from getstream import Stream

client = Stream(api_key="k", api_secret="s")
groups = {"client": client, "chat": client.chat, "mod": client.moderation}

for group, method in [("chat", "query_channels"), ("mod", "ban")]:   # every call you migrated
    assert hasattr(groups[group], method), f"{group}.{method} does not exist"

inspect.signature(client.chat.query_channels).bind(filter_conditions={}, limit=10)
```

`hasattr` catches a method that moved group or changed name. `bind` catches a keyword argument that was renamed or dropped. Run it over every migrated call site, not a sample, and say in the report that this is what was verified. It is the difference between "the files parse" and "every name and argument I wrote exists", which is most of what a compiler would have told you.

**A suite that stubs the SDK is weaker evidence than it looks.** Where the tests replace the client with a permissive test double, migrating the code and its stubs together leaves them agreeing with each other and saying nothing about whether the new methods exist. Before reporting a green suite as confirmation, check what the doubles verify; the language file says how to tighten them.

Then run the customer's tests if they have them. If they do not, say so in the report: it is the single biggest gap in confidence.

## M7: Report

Give the four buckets, not a wall of diff:

- Dependency moved, with the old and new package and version. If the project declares no manifest, say where the dependency needs changing instead of inventing a version.
- How many call sites were migrated safely. A count is enough.
- **Every behavior change, in full.** These compile and still change how the application runs, so they are the part that matters. Environment variable renames, operations that became asynchronous, anything whose storage or semantics moved.
- What you resolved from the needs-a-decision bucket, and what you left, with the reason.
- What was not migrated and why.
- What verification you ran, what it proves, and what it does not.

Close by naming the review the customer still owes: read the diff, run the tests, and check the behavior-changed list against the deployment environment.
