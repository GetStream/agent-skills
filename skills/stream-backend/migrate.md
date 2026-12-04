# The migration workflow

One workflow, every server-side language. Read it start to finish before touching code.

Two things shape it. First, the customer's codebase is the subject: the migration is a reading of how *they* use the SDK, not a find-and-replace. Second, **a human reviews the result** - say so at the start, and structure the work so reviewing it is actually possible.

The target is the same behavior on the new SDK: the same requests, return values, errors, logs and client configuration. A call moves to a typed generated method only where that holds; everywhere else it keeps the legacy behavior at a lower layer (M3).

Reference material, read alongside this:
- [`references/operations.md`](references/operations.md) - every operation, what it becomes, and which ones change runtime behavior. Language-independent.
- The language file from the table in [`SKILL.md`](SKILL.md) - naming, client shape, requests, responses, verification.

---

## M1: Set expectations, once, at the start

Before any analysis, tell the user:

> Every legacy call moves to the generated SDK with the same behavior. Calls that cannot keep it are listed by file and line for you to decide. Review the diff and run your tests before shipping.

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

**Client construction is on the list too:** the arguments, the environment variables it reads, timeouts, connection pool, HTTP client, proxy and TLS settings. It migrates under the same rule as a call; see Client configuration in [`references/operations.md`](references/operations.md).

Also note the **import alias** the codebase uses, since every reference has to move, not just the import line.

## M3: Classify every call site

Confirm each mapping against the SDK source or the official docs; the reference tells you which operation you want, and the source tells you what its signature and wire format actually are. Then keep the legacy behavior at the **highest** of these layers that reproduces it exactly:

1. **The typed generated method**, when it sends the same request and the code returns the same values.
2. **A lower generated layer:** the SDK's raw request method, sending the legacy method, path, query and body unchanged; for a local helper such as token signing, the library the generated SDK already depends on. Use it when the typed method cannot carry a value, sends something the legacy call did not, or does not exist for an endpoint the API still serves. The raw request entry point per language is in [`references/operations.md`](references/operations.md) under Keeping legacy behavior.
3. **The legacy client, kept for those calls only**, when both packages install together in the project. Check by installing them, not by assuming.

Then put each call site in exactly one bucket:

| Bucket | Meaning |
|---|---|
| **Safe** | Layer 1. Same behavior, different spelling. |
| **Kept** | Layer 2 or 3. The typed call would change behavior, so the legacy behavior stays. |
| **Changed** | No layer reproduces the legacy behavior and one reading exists. The closest call is used. |
| **Decision** | No layer reproduces it and more than one reading exists, or the endpoint is gone with no replacement. The call fails loudly. |

Every entry outside Safe is listed for the human by file and line (M7).

Two rules hold this together:

- **Unclassified is not safe.** If you have not established what an operation does after migration, it is not in the safe bucket.
- **Never drop a field.** If a call sets something with no home in the typed request, that call is not Safe; keep it at layer 2.

**A Decision entry fails immediately and says why**, not one that quietly does nothing. A legacy call left untouched is not neutral: once the legacy dependency is gone it stops the build in a compiled language and raises only when that path runs in Python or Ruby.

```python
raise NotImplementedError("unflag_message: flag store unresolved by the migration; see the migration report")
```

```go
return errors.New("QueryFlagReports: flag store unresolved by the migration; see the migration report")
```

The message names the operation only: no ids, names or other user data. Never substitute a no-op, a `pass`, or a logged warning.

## M4: Agree the plan

Show the bucket counts and every entry outside Safe, one line each: file and line, call, what differs, options. Ask before applying. This is the customer's chance to say "leave the flagging code alone" or "we do not use that path any more", which is cheaper to hear now than after the edit.

If nobody is there to answer, do not stall and do not skip the step. Apply M3 as written: Kept entries keep the legacy behavior exactly, so no reading has to be guessed, and Decision entries fail loudly. Carry each open question into the M7 report.

## M5: Apply in reviewable slices

**Before the first edit, record the legacy behavior** as described under Behavior diff in M6. It cannot be recorded afterwards.

Work the inventory in groups that make sense to a reviewer, usually one area at a time: setup and auth, then users, then channels, then messages, then moderation, then devices.

For each slice:

1. Apply the mapping. Follow the transformation patterns in [`references/operations.md`](references/operations.md).
2. Rewrite **type references too**, not only calls. A client held in a struct field, a function parameter, a variable declaration: if the value keeps its legacy type, the migrated calls on it are not valid. This is a common cause of a migration that looks done and does not build.
3. Adjust **reads off responses**. The generated SDKs wrap results, so a field read directly from a legacy response usually moves one level down, and sometimes the field itself changed shape or type.
4. Re-run the search from M2 for the symbols in this slice, and confirm none survive except ones you deliberately kept.

### Scope

The diff is a like-for-like port. A reviewer has to be able to tell migration from improvement.

- Change code that uses the SDK, plus the manifest and lockfile.
- Non-code files (README, docs, environment examples, CI, Dockerfiles, CHANGELOG) and existing comments: change only the words that are wrong after the migration, such as a package name, an install line, or a symbol or variable name that no longer exists. Minimum edit. List each in the report.
- Add no comments. Explanations go in the report.
- Keep log messages, metric names, error messages, public signatures and return types as they are. Add no public helpers or constants.
- Tests: change how they build SDK objects and test doubles. Keep every assertion about public results. A test that fails after the migration stays failing and goes in the report.
- No refactoring.

### Expect the build to be red in the middle

In a compiled language the client type changes in the first slice, and every file holding that client stops compiling until the last slice lands. That is the migration working, not failing. Do not chase a green build between slices, and do not keep both dependencies installed for that purpose: a struct field has one type, so the two cannot coexist there.

Slice for the reviewer, then. Group by area if that reads better in the diff, and run the full verification once at the end. If the customer needs a working tree at every step, slice by file instead, and say that the trade is a diff that is harder to review.

## M6: Verify

Run the language's own checks. What is available differs, and so does how much it proves:

| Language | Check | What it catches |
|---|---|---|
| Go | `go mod tidy`, then `go build ./... && go vet ./...` | Wrong types, wrong arity, wrong field names |
| Java | `mvn -q compile` or `./gradlew compileJava` | The same |
| .NET | `dotnet build` | The same |
| PHP | `composer install && vendor/bin/phpstan analyse --level=7` | At level 7, wrong argument names, wrong method names, wrong response properties and leftover array access; `php -l` alone is syntax only |
| Python | `python -m compileall -q .`, then the call check in `python.md`, then `mypy` if configured | Parsing, then every name and keyword argument you used |
| Ruby | the test suite; `ruby -c` is syntax only | Very little without tests |

Changing the dependency is part of the migration, not a preliminary. In Go the lockfile has to be regenerated or the build fails on a checksum mismatch that reads like a network fault and sends you looking in the wrong place. Every language has its equivalent step.

**Do the manifest last, not first.** `go mod tidy` resolves what the source actually imports, so running it while legacy imports remain puts the legacy dependency straight back and drops the new one. The edit looks as though it silently failed. Migrate the code, then tidy. Any tool that derives the manifest from the source behaves the same way.

**A compiled language is not uniformly safe.** .NET declares around 110 of its generated methods with an `object` request parameter, so for those the build checks nothing at all and a wrong argument is dropped silently at runtime rather than rejected. Check the declared parameter type before trusting the compiler on a given call; `net.md` has the detail.

**Say which of these you had.** On Go, Java and .NET a clean build is real evidence, and so is a clean PHPStan level 7 run, which reports wrong names and wrong types on the right line much as a compiler would. On Ruby and Python a clean run mostly proves the files parse: Python recovers much of the difference with the call check in `python.md`, Ruby cannot, and there **the customer's test suite is the only meaningful backstop** for names and arguments.

**No compiler or type checker catches a dropped field.** A request whose optional fields all default to null or zero accepts a call that lost one. Java adds a second shape of the same gap: most operations have a no-request overload, so `getReactions(id)` compiles and sends no options at all. The behavior diff below is the check that catches both.

**A suite that stubs the SDK is weaker evidence than it looks.** Where the tests replace the client with a permissive test double, migrating the code and its stubs together leaves them agreeing with each other and saying nothing about whether the new methods exist. Build the doubles from the real generated classes (autospec in Python, `instance_double` in Ruby, mocks of the generated type in Java, PHP and .NET) before reporting a green suite as confirmation.

Then run the customer's tests if they have them. If they do not, say so in the report: it is the single biggest gap in confidence.

### Behavior diff

A green build and a green suite do not show that behavior is unchanged. A recorded diff does.

1. Before the first edit, run a local HTTP server that records every request (method, path, query, body, auth token claims, connection, requests in flight) and answers each operation with fixed JSON shaped like the API response the code reads.
2. Point the legacy client at it through its base URL setting. Drive every public function that reaches the SDK through the customer's own entry points: their tests, or a short script. Record return values, raised errors and log lines.
3. After M5, repeat with the generated client against the same responses.
4. Diff the two recordings function by function. The path prefix (`/api/v2/...`) differs by design. Every other difference is either a bug to fix or a Kept, Changed or Decision entry in the report.

What the recorder cannot show, such as how the server treats a request, goes in the report as unverified.

## M7: Report

Write for a reviewer who reads it once. Tables and short lines only: no prose paragraphs, no reassurance, no hedging, no sentence that repeats another.

| Section | Content |
|---|---|
| Dependency | Old package and version, new package and version. With no manifest, where the dependency needs changing |
| Counts | Call sites per bucket |
| Decisions | One row per Kept, Changed and Decision entry: file and line, call, what differs, options, what the code does now |
| Edits outside code | One row per non-code file or comment changed: path, change |
| Failing tests | One row per test left failing: test, assertion, cause |
| Verification | One row per check: what ran, result, what it does not cover |
| Review owed | One line |

**State only what a check showed.** Write "identical", "unchanged", "no field dropped" or any other universal claim only when the behavior diff covers every call site it speaks for. Otherwise name what was checked.
