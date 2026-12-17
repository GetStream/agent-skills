# Recon

Recon maps a repository's attack surface before the threat model: what it is, what it ships, and where the code that the catalog checks for lives. It is read-only. Run every search with your own tools: the file-search tool of your agent, or `rg`, `git grep` and `git log`. One-line commands and pipelines are fine (for example, keeping the files that match two patterns); don't write a script file, and don't install anything.

Write what you find as Markdown notes in a scratch directory outside the audited repository, one section per step below. They feed the threat model and the coverage ledger. Keep them private, like the report.

## Rules

- **Every hit is a lead, not a finding.** Read the code before reporting anything.
- **Never copy a secret.** For a matched key, token or password, write its first four characters, its length and where it is (`AKIA..., 20 chars, Config.swift:12`), never the whole value. Your search output shows the values in full: keep it out of the notes. This holds for every line you record, whichever pattern found it: a lead for another check can sit on a line with a token. Never print a JWT's signature, the third segment.
- **Never check a credential against a live service.** That includes the verification step of secret scanners: run them with it turned off, and with their update check turned off too.
- **Record what you couldn't search.** If a search fails or times out, say so in the notes. A missing section is not a clean one.

## Search scopes

Search the files git tracks, as they are on disk. With ripgrep:

- add `--hidden`: dotfiles and folders such as `.github/` and `.env` matter, and ripgrep skips them by default; then also leave out `.git/` (`-g '!.git/'`);
- always pass a path, such as `.`: without one, ripgrep reads standard input when it isn't run in a terminal, and waits.

`git grep -nIE` searches exactly the tracked files. Ripgrep, and an agent search tool built on it, doesn't:

- It skips every file that an ignore rule matches, even a committed one, such as a `.env` that was added to `.gitignore` after it was committed. `git ls-files -ci --exclude-standard` lists the tracked files that ignore rules match. For every pattern, name them as extra paths after `.` (ripgrep searches a file that it is given by name, whatever the ignore rules and your globs say), or search them with `git grep -nIE -e '<pattern>' -- <files>`.
- It also obeys `.ignore` and `.rgignore` files, which the audited repository controls. Add `--no-ignore-dot`, or search the paths they hide with `git grep`.
- It searches untracked files that aren't ignored. `git ls-files --others --exclude-standard` lists them: drop their hits unless the audit covers the worktree.

Each pattern entry in [`recon-patterns.md`](recon-patterns.md) names one of two scopes:

- **All files:** everything except build output and downloaded dependencies: `node_modules/`, `Pods/`, `Carthage/`, `.build/`, `build/`, `DerivedData/`, `.gradle/`, `.dart_tool/`, `out/`, `coverage/`, `.next/`, `vendor/bundle/`, `.swiftpm/`.
- **Lead scope** (the default): all files, minus
  - tests, fixtures, mocks and snapshots, at any depth, unless the user asks to include them: folders named `Tests`, `tests`, `test`, `__tests__`, `*Tests`, `*Tests*` (test harness apps), `*Test`, `TestTools`, `*TestTools*`, `*Mock*`, `Mocks`, `mocks`, `androidTest`, `testFixtures`, `fixtures`, `Fixtures`, `__Snapshots__`, `__snapshots__` and `spec`, and files named `*_test.go`, `*.test.*`, `*.spec.*` and `*.snap`;
  - minified bundles (`*.min.js`), source maps (`*.map`), lock files (`*.lock`, `package-lock.json`), `*.pbxproj` and `*.svg`, which have focused checks of their own;
  - committed package-manager bundles: `.yarn/`, `.pnp.cjs`, `.pnp.loader.mjs`.

With ripgrep, pass each of them as `-g '!**/<folder>/**'` or `-g '!<file pattern>'`; with `git grep`, as `':(exclude,glob)**/<folder>/**'` or `':(exclude,glob)**/<file pattern>'` after `-- .`. To keep the commands short with ripgrep, you can write the exclusions once to an ignore file in the scratch directory, in `.gitignore` syntax (`Tests/`, `*Tests*/`, `*.snap`), and pass it with `--ignore-file`. If your tool can't leave out several paths at once, search wider and drop the hits in those paths as you read.

Where an entry says to keep hits in some files only, filter the output by path. If you narrow the search with include globs instead, put them before every exclusion glob: in ripgrep the last glob that matches a file wins, and an include glob also brings back a file that an ignore file leaves out.

**Not a git repository** (an unpacked source archive, for example): list files with `find . -type f | sed 's|^\./||'`. The file-name patterns are anchored to paths without a leading `./`, as `git ls-files` prints them, so drop it from every path you match or record, search hits included. Search with ripgrep and `--hidden --no-ignore`, with the scope globs above, or with `grep -rnIE`. GNU grep's `--exclude-dir` matches a folder's name, not a path, so `--exclude-dir=vendor/bundle` leaves nothing out there: drop the hits under `vendor/bundle/` as you read. Skip the git-only steps: the tracked and ignored file lists, submodules, file modes and step 5. In the scope record, say that the files on disk were searched within the scopes, with no split between tracked and untracked files, and that history was not searched.

List files with `git -c core.quotePath=false ls-files`: without that setting, git prints a path that has a non-ASCII character in quotes and with escapes, and the file-name patterns miss it.

For each pattern, record the number of hits and up to 25 of them as `path:line: text`. When there are more, add the files with the most hits. Write "no hits" for a pattern that found nothing, so the ledger can tell it was run.

## 0. Scope record

- Remote (`git remote get-url origin`, without any credentials in the URL), branch, commit (`git rev-parse HEAD`) and commit date (`git log -1 --format=%cI`).
- Worktree state from `git status --porcelain`. If it isn't clean, decide whether the audit covers the commit or the worktree, and say which in the report.
- Submodules (`git submodule status`) and Git LFS: `filter=lfs` in `.gitattributes`. Without `git-lfs` installed, LFS files are pointer files.
- Tracked files that ignore rules match: `git ls-files -ci --exclude-standard`. Ripgrep skips them, so search them with `git grep` (see "Search scopes").
- Resolution and lock files: the tracked ones (the "Resolution and lock files" pattern), and the gitignored ones: filter `git ls-files --others --ignored --exclude-standard --directory` with the same pattern. A gitignored lock file is a local resolution that the repository doesn't pin.

## 1. Inventory

- Languages: count the tracked files by extension.
- Manifests, vendored and third-party code, binary artifacts and dependencies, build plugins and install scripts, CI files, sensitive files, and agent and local-environment files: the "Inventory" patterns.
- Native code: C, C++, Objective-C and assembly files (`.c`, `.cc`, `.cpp`, `.cxx`, `.h`, `.hpp`, `.m`, `.mm`, `.s`, `.S`), counted per directory two levels deep (`Sources/<module>`).
- Symlinks and executables: `git ls-files -s` lists mode `120000` for a symlink and `100755` for an executable file.
- Distribution channels (DIST-01, DIST-02, DIST-05): for each manifest, the command that shows what really ships. Run them in the distribution pass, not now.

| Manifest | What ships |
|---|---|
| `Package.swift` | `swift package describe --type json`: products, targets, resources. Note products that look like test support (`Test`, `Mock`, `Fixture`, `Stub`). |
| `*.podspec` | `pod ipc spec <file>`: `resource_bundles`, `vendored_frameworks`, `script_phases` |
| `package.json` | `npm pack --dry-run` per package; compare with `files`, `.npmignore` and `dist/` |
| `build.gradle(.kts)` | `./gradlew assembleRelease` (or `jar`) and `unzip -l`; `publishToMavenLocal` for the POM |
| `pyproject.toml`, `setup.py` | `python -m build`, then `unzip -l dist/*.whl` |
| `*.gemspec` | `gem build`, then list `data.tar.gz` |
| `Cargo.toml` | `cargo package --list` |
| `*.csproj` | `dotnet pack`, then `unzip -l *.nupkg` |
| `pubspec.yaml` | `flutter pub publish --dry-run` |

## 2. Pattern leads

Run every entry in the "Pattern leads" section of recon-patterns.md. Its headings follow the catalog: secrets, tokens and authentication, transport, storage, sessions, links, web content, parsing, crash-prone operations, memory and concurrency, crypto, logging, permissions, AI surfaces, internal details (SECRET-09), and focused checks for the files left out of the lead scope. Labels in brackets are catalog IDs from `references/checklist-core.md` and `references/checklist-extended.md`. Record a result for every catalog item in the coverage ledger (its format is at the end of `references/checklist-supply-and-ledger.md`), whether or not it has leads.

### Secrets

Run the Secrets patterns. If [gitleaks](https://github.com/gitleaks/gitleaks) or [trufflehog](https://github.com/trufflesecurity/trufflehog) is installed, run it on the working tree as well: these established scanners know many more credential formats than our patterns. A scanner doesn't replace the patterns, because the audited repository can tell it what to skip.

- gitleaks: `gitleaks dir <repo> -v --redact --no-banner --ignore-gitleaks-allow`. Exit status 1 means that it found something, not that it failed.
  - Without `-v`, it prints only the number of leaks, not where they are.
  - It applies the repository's own `.gitleaks.toml` and `.gitleaksignore`. Note them in the scope record and read what they leave out.
  - `--ignore-gitleaks-allow` reports the lines that carry a `gitleaks:allow` comment.
- trufflehog: `trufflehog filesystem <repo> --no-verification --no-update --no-ignore-tag`.
  - Without `--no-verification`, trufflehog sends every credential it finds to the provider to test it. Without `--no-update`, it contacts its update server and can replace its own binary.
  - `--no-ignore-tag` reports the lines that carry a `trufflehog:ignore` comment.
  - Its output shows every value in full (`Raw result:`, or `Raw` and `RawV2` with `--json`) and it has no option to mask them. Use gitleaks when both are installed.
  - Its exit status is 0 whether or not it found something.

Both scanners read every file in the folder, not only the tracked ones: untracked and ignored files such as a local `.env`, and with trufflehog also dependency folders and `.git/`. Drop the hits in files that `git ls-files` doesn't list, unless the audit covers the worktree. A trufflehog hit under `.git/objects/` is a secret in history: follow it up in step 5.

### JWTs

Scanners don't decode JWTs, so list them with the JWT pattern. Keep the signature out of the output: print only the match (`-o`) and cut its third segment, for example with `| sed -E 's/\.[A-Za-z0-9_-]+$//'`.

Count the distinct tokens before you cut: the same header and claims with another signature is another token, signed with another key. Without file names and line numbers in the output, `| sort -u | sed -E 's/\.[A-Za-z0-9_-]+$//' | sort | uniq -c` prints each header-and-claims pair once, with its number of signatures.

For each distinct header-and-claims pair, decode its first two segments: the header and the claims, which are base64url-encoded JSON. Decode them with a one-line command, not by eye: `exp` decides AUTH-01. Base64url uses `-` and `_` where base64 uses `+` and `/`, and leaves out the `=` padding. Record:

- `alg`; `none` means unsigned;
- the claim names;
- `exp`, as a date, or "none: never expires";
- the lifetime, `exp - iat`, when both are there;
- where the token appears.

Then answer for each token, from the code around it: real or fixture? Which environment and key? What does it grant? A token without `exp` is a permanent credential until its key is rotated (AUTH-01).

## 3. Supply chain and CI

Run the "Supply chain and CI" patterns, then check:

- **[SUPPLY-15] Checkouts that keep the token.** In each workflow file, compare the number of `actions/checkout@` steps with the number of `persist-credentials: false` lines. Count per checkout: one hardened job doesn't cover another job in the same file.
- **[SUPPLY-20] Scanning.** Note when no workflow uses `actions/dependency-review-action` or `github/codeql-action`. CodeQL's default setup doesn't appear in the repository: check the Security tab, and the organization's required workflows and rulesets.
- **[SUPPLY-13, SUPPLY-20] Update bot.** In `.github/dependabot.yml` or `.github/dependabot.yaml`, list the `package-ecosystem` values and count the update entries that have a `cooldown:`. In a Renovate config (`renovate.json`, `renovate.json5` or a `.renovaterc` file), look for `minimumReleaseAge` or `stabilityDays`. Note when there is no config at all.
- **[DIST-10] Disclosure.** Note when the repository has no `SECURITY.md`.
- **[SUPPLY-01, SUPPLY-13] Lock files.** For each `package.json`, `pubspec.yaml`, `Gemfile`, `Podfile`, `Cargo.toml`, `go.mod` and `pyproject.toml`, look for its lock file next to it or at the repository root. A missing lock file is normal for a library's own manifest, and a finding for the apps, samples and CI tooling the repository builds and distributes.

  | Manifest | Lock files |
  |---|---|
  | `package.json` | `package-lock.json`, `yarn.lock`, `pnpm-lock.yaml`, `bun.lock`, `bun.lockb`, `npm-shrinkwrap.json` |
  | `pubspec.yaml` | `pubspec.lock` |
  | `Gemfile` | `Gemfile.lock` |
  | `Podfile` | `Podfile.lock` |
  | `Cargo.toml` | `Cargo.lock` |
  | `go.mod` | `go.sum` |
  | `pyproject.toml` | `poetry.lock`, `uv.lock`, `pdm.lock`, `Pipfile.lock` |

- **[SUPPLY-17, SUPPLY-18, DIST-10] Repository settings** aren't in the files. Read them with `gh api repos/<owner>/<repo>/rules/branches/<branch>`, `gh api repos/<owner>/<repo>/rulesets` and the repository's Security tab: branch rules and required reviews, tag rules, and private vulnerability reporting.

## 4. Dependencies: resolved versions and advisories

List the resolved versions from the lock files (in `Package.resolved`: each pin's identity, version or branch, revision and location). List a gitignored lock file apart from the tracked ones and mark it as local: it shows what this checkout resolved, not what the repository pins. Vendored copies are invisible to advisory tools: check each against its upstream changelog and advisories.

Don't run the advisory tools during recon. They send package names and versions to public databases: fine for public dependencies, but ask first for private ones. When you run them, record the tool, its version and the database date in the report, then check applicability: is the vulnerable code compiled in and reachable?

| Ecosystem | Advisory check |
|---|---|
| SwiftPM, CocoaPods, Dart | `osv-scanner --lockfile=<lock file>` |
| npm | `npm audit --omit=dev --json` in the package's folder, or `osv-scanner` |
| Gradle | `./gradlew <module>:dependencies --configuration releaseRuntimeClasspath`; `osv-scanner scan source -r .` |
| Go | `govulncheck ./...`, which reports only vulnerable functions the code calls |
| Rust | `cargo audit` |
| Ruby | `bundle audit check --update` |
| Python | `pip-audit -r <requirements file>`, which reads only the requirements format; `osv-scanner --lockfile=<lock file>` for `poetry.lock`, `uv.lock`, `pdm.lock` and `Pipfile.lock` |
| PHP | `composer audit` |
| .NET | `dotnet list package --vulnerable --include-transitive` |

## 5. Git history (SECRET-04)

When the audit covers history, which takes minutes on a long one:

- With gitleaks: `gitleaks git <repo> -v --redact --no-banner --ignore-gitleaks-allow`. With trufflehog: `trufflehog git file://<repo> --no-verification --no-update --no-ignore-tag`. The notes on both scanners in step 2 apply here too.
- Without a scanner, or when the repository has a `.gitleaks.toml` or a `.gitleaksignore`, which can hide a commit from gitleaks: run each "Git history" pattern of recon-patterns.md with `git log --all --oneline -E -G'<pattern>'`, quoted as recon-patterns.md describes. It lists the commits that added or removed a match, on every branch and tag.
- Either way, list the sensitive files that were deleted but stay in history: `git log --all --diff-filter=D --name-only --pretty=format:`, matched against the "Deleted sensitive files" pattern.

If `git log --all` fails on unreadable objects, record the error, search `HEAD` alone, and say in the notes that the other refs were not searched (`git fsck` shows the damage).

## Done

End the notes with the recon status: complete, or the searches that failed. Then record the scope, run the distribution pass, build the threat model, and trace each relevant lead from an attacker-controlled source to its sink.
