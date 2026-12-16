# Recon script

This plugin does not ship the recon script as code. When an audit starts, write
the script below to a scratch directory outside the audited repository, run it
from there with `bash`, and delete it when the audit ends. Do not commit it, and
do not write it into the skill directory or the audited repository.

To copy it exactly, extract the fenced block instead of retyping it:

```bash
umask 077
awk '/^````bash$/{f=1;next} /^````$/{f=0} f' <path-to>/recon.md <path-to>/recon-part2.md <path-to>/recon-part3.md > <scratch>/recon.sh
bash <scratch>/recon.sh <repo> [--untracked] [--include-tests] [--history] > <scratch>/recon-output.md
```

What it does:

- Read-only. It runs `git` read commands, `grep` and `perl` on the repository and
  prints Markdown to stdout. It fetches nothing and runs no build.
- Section 0 records the scope: remote, commit, worktree state, submodules, LFS
  and resolution files.
- Section 1 inventories languages, manifests, vendored and native code,
  executables and binaries, build plugins and install scripts, distribution
  channels, CI files and sensitive file names.
- Section 2 lists pattern leads labelled with catalog IDs from
  references/checklist-core.md / checklist-extended.md. Committed package-manager bundles (`.yarn/`,
  `.pnp.cjs`) are left out of the leads and listed once in the focused checks. It includes a table of every JWT in the repository,
  with the algorithm, the claim names and the expiry, but never the signature.
- Section 2 also lists internal details in docs, scripts and agent files:
  database schema, internal hosts, private repository layout and credential
  variable names (SECRET-09).
- Section 3 covers CI and supply chain, including release integrity: update
  cooldowns, manifests without a committed lock file, shared CI code, kept
  checkout tokens, tools resolved at run time, unchecked downloads in scripts
  and fastlane files, tag moves, SBOM and attestation steps, scanning and the
  disclosure policy.
  Section 4 lists resolved dependency
  versions, and the advisory commands to run for each ecosystem. It doesn't run
  them, because they send package names to public databases.
- `--history` also searches git history for secrets, secret-looking assignments,
  deleted sensitive files and JWTs. It skips refs with unreadable objects and
  names them.
- Secret values are masked as a prefix, the length and a sha256 fingerprint,
  unless you pass `--show-secret-values`. Don't use that flag when the output
  goes into notes or a report.
- Exit status: 0 complete, 2 usage error, 3 some searches failed. The output
  ends with a status line that names what was skipped.

Every hit is a lead to triage, not a finding.

Companion script segments: [`recon-part2.md`](recon-part2.md), [`recon-part3.md`](recon-part3.md).

````bash
# Attack-surface recon for an SDK repository. Read-only. Prints Markdown to stdout.
#
# Usage: recon.sh [repo-path] [--untracked] [--include-tests] [--history]
#                 [--show-secret-values] [--max N]
#   --untracked           also search untracked (not ignored) files; by default only
#                         tracked files are searched, as they are in the working tree
#   --include-tests       also search test, fixture and mock paths for pattern leads
#                         (secret search always includes them)
#   --history             also search git history for high-confidence secrets and JWTs
#                         (slow on long histories: minutes)
#   --show-secret-values  print matched secret values in full (default: masked as
#                         prefix + length + sha256 fingerprint)
#   --max N               hits shown per pattern (default 25); counts are always complete
#
# Every hit is a lead, not a finding: read the code before reporting anything.
# Exit status: 0 complete, 2 usage error, 3 some searches failed (see the end of the output).
# Works with bash 3.2 (macOS) and GNU/BSD userlands; needs git (optional) and perl.

umask 077

REPO=""
INCLUDE_TESTS=0
HISTORY=0
UNTRACKED=0
SHOW_SECRETS=0
MAX=25

usage() { sed -n '1,17p' "$0"; }
die_usage() { echo "recon.sh: $1" >&2; echo "Run with --help for usage." >&2; exit 2; }

while [ $# -gt 0 ]; do
  case "$1" in
    --include-tests) INCLUDE_TESTS=1 ;;
    --history) HISTORY=1 ;;
    --untracked) UNTRACKED=1 ;;
    --show-secret-values) SHOW_SECRETS=1 ;;
    --max)
      [ $# -ge 2 ] || die_usage "--max needs a value"
      shift
      case "$1" in ''|*[!0-9]*) die_usage "--max must be a positive integer, got '$1'" ;; esac
      [ "$1" -gt 0 ] || die_usage "--max must be a positive integer, got '$1'"
      MAX="$1" ;;
    -h|--help) usage; exit 0 ;;
    -*) die_usage "unknown option '$1'" ;;
    *) [ -z "$REPO" ] || die_usage "more than one repository path given"; REPO="$1" ;;
  esac
  shift
done
[ -n "$REPO" ] || REPO="."
cd "$REPO" 2>/dev/null || die_usage "cannot cd to '$REPO'"
command -v perl >/dev/null 2>&1 || die_usage "perl is required (for secret masking)"

WORK=$(mktemp -d 2>/dev/null || mktemp -d -t recon) || { echo "recon.sh: cannot create a temp dir" >&2; exit 3; }
trap 'rm -rf "$WORK"' EXIT
trap 'rm -rf "$WORK"; exit 130' HUP INT TERM
ERRORS="$WORK/errors"
: > "$ERRORS"
note_error() { echo "$1" >> "$ERRORS"; }

USE_GIT=0
if command -v git >/dev/null 2>&1 && git rev-parse --is-inside-work-tree >/dev/null 2>&1; then USE_GIT=1; fi

# Paths that never ship or are pure noise.
NOISE_DIRS="node_modules Pods Carthage .build build DerivedData derived_data .gradle .dart_tool out coverage .next vendor/bundle spm_cache .swiftpm"
TEST_GLOBS="**/Tests/** **/tests/** **/test/** **/__tests__/** **/*Tests/** **/*Tests*/** **/*Test/** **/TestTools/** **/*TestTools*/** **/*Mock*/** **/Mocks/** **/mocks/** **/androidTest/** **/testFixtures/** **/fixtures/** **/Fixtures/** **/__Snapshots__/** **/__snapshots__/** **/*.snap **/spec/** **/*_test.go **/*.test.* **/*.spec.*"
# Excluded from general leads only; each gets a focused check below.
FOCUSED_GLOBS="**/*.min.js **/*.map **/*.lock **/package-lock.json **/*.pbxproj **/*.svg"
# Committed package-manager bundles (Yarn releases, plugins and PnP loaders): minified noise in
# every lead section. The focused check lists them; verify them against the registry (SUPPLY-12).
BUNDLE_GLOBS="**/.yarn/** **/.pnp.cjs **/.pnp.loader.mjs"

NOISE_EXCLUDES=()
for d in $NOISE_DIRS; do NOISE_EXCLUDES+=(":(exclude,glob)**/$d/**"); done
LEAD_EXCLUDES=("${NOISE_EXCLUDES[@]}")
if [ "$INCLUDE_TESTS" -eq 0 ]; then
  for g in $TEST_GLOBS; do LEAD_EXCLUDES+=(":(exclude,glob)$g"); done
fi
for g in $FOCUSED_GLOBS $BUNDLE_GLOBS; do LEAD_EXCLUDES+=(":(exclude,glob)$g"); done

GREP_NOISE=()
for d in $NOISE_DIRS .git; do GREP_NOISE+=("--exclude-dir=$(basename "$d")"); done
GREP_LEAD=("${GREP_NOISE[@]}")
if [ "$INCLUDE_TESTS" -eq 0 ]; then
  for d in Tests tests test __tests__ androidTest testFixtures fixtures Fixtures __Snapshots__ __snapshots__ spec TestTools Mocks mocks; do GREP_LEAD+=("--exclude-dir=$d"); done
fi
GREP_LEAD+=("--exclude=*.min.js" "--exclude=*.map" "--exclude=*.lock" "--exclude=package-lock.json" "--exclude=*.pbxproj" "--exclude=*.svg")
GREP_LEAD+=("--exclude-dir=.yarn" "--exclude=.pnp.cjs" "--exclude=.pnp.loader.mjs")

GIT_GREP_FLAGS=()
[ "$UNTRACKED" -eq 1 ] && GIT_GREP_FLAGS+=("--untracked")

# search <scope: lead|all> <grep-flags> <regex>  -> path:line:text
search() {
  local scope="$1" flags="$2" re="$3" rc
  if [ "$USE_GIT" -eq 1 ]; then
    if [ "$scope" = all ]; then
      git grep "${GIT_GREP_FLAGS[@]}" -nIE $flags -e "$re" -- . "${NOISE_EXCLUDES[@]}" 2>>"$WORK/stderr"
    else
      git grep "${GIT_GREP_FLAGS[@]}" -nIE $flags -e "$re" -- . "${LEAD_EXCLUDES[@]}" 2>>"$WORK/stderr"
    fi
    rc=$?
  else
    if [ "$scope" = all ]; then
      grep -rnIE $flags "${GREP_NOISE[@]}" -e "$re" . 2>>"$WORK/stderr" | sed 's|^\./||'
    else
      grep -rnIE $flags "${GREP_LEAD[@]}" -e "$re" . 2>>"$WORK/stderr" | sed 's|^\./||'
    fi
    rc=${PIPESTATUS[0]}
  fi
  [ "$rc" -le 1 ] || note_error "search failed (exit $rc): ${re:0:80}"
  return 0
}

# High-confidence credential formats: AWS, Google, Slack, GitHub, GitLab, Stripe, Anthropic, OpenAI,
# Hugging Face, npm, PyPI, SendGrid, FCM legacy server keys, Google OAuth client secrets, Shopify,
# Slack and Discord webhooks. Valid as both POSIX ERE and Perl.
PROVIDER_RE='AKIA[0-9A-Z]{16}|ASIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{35}|xox[abposr]-[0-9A-Za-z-]{10,}|gh[pousr]_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{40,}|glpat-[A-Za-z0-9_-]{20,}|sk_live_[0-9A-Za-z]{16,}|rk_live_[0-9A-Za-z]{16,}|sk_test_[0-9A-Za-z]{16,}|sk-ant-[A-Za-z0-9_-]{20,}|sk-(proj-)?[A-Za-z0-9_-]{32,}|hf_[A-Za-z0-9]{34}|npm_[A-Za-z0-9]{36}|pypi-AgE[A-Za-z0-9_-]{50,}|SG\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{43}|AAAA[A-Za-z0-9_-]{7}:[A-Za-z0-9_-]{100,}|GOCSPX-[A-Za-z0-9_-]{28}|shpat_[a-fA-F0-9]{32}|hooks\.slack\.com/services/T[A-Z0-9]+/B[A-Z0-9]+/[A-Za-z0-9]+|discord(app)?\.com/api/webhooks/[0-9]+/[A-Za-z0-9_-]+'
export PROVIDER_RE

# Masks secret values: prefix(4) + length + sha256 fingerprint(8).
mask() {
  if [ "$SHOW_SECRETS" -eq 1 ]; then cat; return; fi
  perl -MDigest::SHA=sha256_hex -pe '
    BEGIN { $P = qr/$ENV{PROVIDER_RE}/; }
    sub fp { my $v = shift; return substr($v, 0, 4) . "...[masked len=" . length($v) . " sha256:" . substr(sha256_hex($v), 0, 8) . "]"; }
    s/(eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,})/fp($1)/ge;
    s/((?:_authToken|_auth|_password)\s*=\s*)(\S{8,})/$1 . fp($2)/ge;
    s{([a-z][a-z0-9+.-]*://[^/\s:@"\x27\$\\(){}]+:)([^/\s:@"\x27\$\\(){}]{3,})(@)}{$1 . fp($2) . $3}ge;
    s/($P)/fp($1)/ge;
    s/((?i:api[_-]?secret|client[_-]?secret|secret[_-]?key|private[_-]?key|signing[_-]?key|password|passwd|secret|token)["\x27]?\s*[:=]\s*["\x27])([^"\x27\s]{8,})(["\x27])/$1 . fp($2) . $3/ge;
    s/(-----BEGIN ([A-Z]+ )?PRIVATE KEY-----).*/$1 [key body not shown]/;
  '
}

# emit <title>  (hits on stdin)
emit() {
  local title="$1" tmp count
  tmp="$WORK/emit.$$.$RANDOM"
  mask > "$tmp"
  count=$(grep -c . "$tmp" | tr -d ' ')
  if [ "$count" -gt 0 ]; then
    echo "#### $title - $count hit(s)"
    echo '```'
    head -n "$MAX" "$tmp" | cut -c1-240
    if [ "$count" -gt "$MAX" ]; then
      echo "... ($((count - MAX)) more; top files:)"
      cut -d: -f1 "$tmp" | sort | uniq -c | sort -rn | head -8
    fi
    echo '```'
    echo
  fi
  rm -f "$tmp"
}

# s <title> <regex> [extra grep flags] [filter-out regex]   (general leads)
s() {
  local title="$1" re="$2" flags="${3:-}" drop="${4:-}"
  if [ -n "$drop" ]; then
    search lead "$flags" "$re" | grep -vE "$drop" | emit "$title"
  else
    search lead "$flags" "$re" | emit "$title"
  fi
}
# sa: same, over all files except build noise (tests, minified code, maps, project files included)
sa() {
  local title="$1" re="$2" flags="${3:-}" drop="${4:-}"
  if [ -n "$drop" ]; then
    search all "$flags" "$re" | grep -vE "$drop" | emit "$title"
  else
    search all "$flags" "$re" | emit "$title"
  fi
}

# NUL-safe file listing, printed one per line (paths with newlines are not supported)
list_files() {
  if [ "$USE_GIT" -eq 1 ]; then
    if [ "$UNTRACKED" -eq 1 ]; then
      git ls-files -z --cached --others --exclude-standard | tr '\0' '\n'
    else
      git ls-files -z | tr '\0' '\n'
    fi
  else
    find . -type f -not -path './.git/*' | sed 's|^\./||'
  fi
}
FILES="$WORK/files"
list_files | grep -vE '(^|/)(node_modules|Pods|Carthage|\.build|DerivedData|\.gradle|\.dart_tool|spm_cache)/' > "$FILES"

echo "# Recon: $(basename "$(pwd)")"
echo
echo "## 0. Scope record"
echo
if [ "$USE_GIT" -eq 1 ]; then
  echo "- Remote: $(git remote get-url origin 2>/dev/null | sed -E 's#(https?://)[^/@]+@#\1#' || echo none)"
  echo "- Branch: $(git rev-parse --abbrev-ref HEAD 2>/dev/null); Commit: $(git rev-parse HEAD 2>/dev/null); Committed: $(git log -1 --format=%cI 2>/dev/null)"
  MODIFIED=$(git status --porcelain --untracked-files=no 2>/dev/null | grep -c .)
  UNTRACKED_N=$(git ls-files --others --exclude-standard 2>/dev/null | grep -c .)
  echo "- Worktree: $MODIFIED modified tracked file(s), $UNTRACKED_N untracked file(s) (not ignored)"
  if [ "$MODIFIED" -gt 0 ] || [ "$UNTRACKED_N" -gt 0 ]; then
    echo "  - WARNING: the worktree is not clean. Searches read tracked files as they are on disk (uncommitted edits included)$([ "$UNTRACKED" -eq 1 ] && echo ' plus untracked files' || echo '; untracked files are NOT searched (use --untracked)'). Decide whether the audit covers HEAD or the worktree, and say so in the report."
    git status --porcelain 2>/dev/null | head -15 | sed 's/^/    /'
  fi
  if [ -f .gitmodules ]; then
    echo "- Submodules:"; git submodule status 2>/dev/null | head -20 | sed 's/^/    /'
  else
    echo "- Submodules: none"
  fi
  if grep -qs 'filter=lfs' .gitattributes; then
    echo "- Git LFS: used ($(grep -c 'filter=lfs' .gitattributes) pattern(s)); $(command -v git-lfs >/dev/null 2>&1 && echo "$(git lfs ls-files 2>/dev/null | grep -c .) LFS file(s)" || echo 'git-lfs not installed: LFS contents may be pointer files')"
  else
    echo "- Git LFS: not used"
  fi
else
  echo "- Not a git work tree: searching all files under $(pwd)"
fi
echo "- Searched: $([ "$USE_GIT" -eq 1 ] && echo "git-tracked files$([ "$UNTRACKED" -eq 1 ] && echo ' + untracked')" || echo 'all files'); tests in pattern leads: $([ "$INCLUDE_TESTS" -eq 1 ] && echo yes || echo no); secret values: $([ "$SHOW_SECRETS" -eq 1 ] && echo SHOWN || echo masked); hits per pattern: $MAX"
LOCK_RE='(^|/)(Package\.resolved|Podfile\.lock|Cartfile\.resolved|package-lock\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lockb?|pubspec\.lock|go\.sum|poetry\.lock|Pipfile\.lock|uv\.lock|Gemfile\.lock|Cargo\.lock|composer\.lock|packages\.lock\.json|gradle\.lockfile)$'
echo "- Resolution / lock files:"
grep -E "$LOCK_RE" "$FILES" | head -20 | sed 's/^/    /'
if [ "$USE_GIT" -eq 1 ]; then
  git ls-files -z --others --ignored --exclude-standard --directory 2>/dev/null | tr '\0' '\n' | grep -E "$LOCK_RE" | grep -vE '(^|/)(node_modules|Pods|\.build|DerivedData|spm_cache)/' | head -10 | sed 's/^/    (gitignored: a local resolution, not pinned by the repo) /'
fi
echo

echo "## 1. Inventory"
echo
echo "### Languages (files by extension)"
echo '```'
grep -E '\.[A-Za-z0-9]+$' "$FILES" | sed -E 's/.*\.([A-Za-z0-9]+)$/\1/' | sort | uniq -c | sort -rn | head -15
echo '```'
echo
echo "### Manifests"
echo '```'
grep -E '(^|/)(Package\.swift|Podfile|[^/]+\.podspec|Cartfile|build\.gradle(\.kts)?|settings\.gradle(\.kts)?|libs\.versions\.toml|gradle-wrapper\.properties|package\.json|pubspec\.yaml|go\.mod|requirements[^/]*\.txt|pyproject\.toml|Pipfile|setup\.py|setup\.cfg|Gemfile|[^/]+\.gemspec|[^/]+\.csproj|packages\.config|Directory\.Packages\.props|Cargo\.toml|composer\.json|CMakeLists\.txt|vcpkg\.json|conanfile\.(txt|py))$' "$FILES" | head -60
echo '```'
echo
echo "### [NATIVE-01, SUPPLY-03] Likely vendored / third-party code (heuristic: confirm from docs, update scripts and licence files)"
echo '```'
{
  grep -iE '(^|/)(LICEN[CS]E|COPYING)(\.[a-z]+)?$' "$FILES" | grep -vE '^(LICEN[CS]E|COPYING)' | sed 's|/[^/]*$||'
  grep -iE '(^|/)(vendor|vendored|third[_-]?party|external|extern|deps)/' "$FILES" | awk -F/ '{for(i=1;i<=NF;i++) if (tolower($i) ~ /^(vendor|vendored|third[_-]?party|external|extern|deps)$/) {o=$1; for(j=2;j<=i+1&&j<=NF;j++) o=o"/"$j; print o; break}}'
} | sort -u | head -30
echo "# directories whose source files carry third-party licence headers:"
search lead "-l" 'Permission is hereby granted, free of charge|Licensed under the Apache License|SPDX-License-Identifier|Redistribution and use in source and binary forms|GNU (Lesser )?General Public License' | grep -vE '(^|/)(LICEN[CS]E|COPYING|NOTICE)[^/]*$' | awk -F/ 'NF>2{print $1"/"$2"/"$3; next} {print $1"/"$2}' | sort | uniq -c | sort -rn | head -15
echo "# vendoring mentioned in docs and build files:"
if [ "$USE_GIT" -eq 1 ]; then
  git grep -nIiE 'vendor(ed|ing)|third[- ]party|do not edit|update_[a-z]+ version' -- '*.md' 'Makefile' '*.mk' '*.txt' ':(exclude)CHANGELOG.md' ':(exclude,glob)**/CHANGELOG*' 2>/dev/null | cut -c1-200 | head -15
fi
echo "# C/C++/ObjC/assembly source files per top-level directory (native code surface):"
grep -E '\.(c|cc|cpp|cxx|h|hpp|m|mm|s|S)$' "$FILES" | awk -F/ '{print (NF<3 ? $1 : $1"/"$2)}' | sort | uniq -c | sort -rn | head -10
echo '```'
echo
echo "### [SUPPLY-02, SUPPLY-04, SUPPLY-12] Executed or opaque content (symlinks, executables, binaries, build plugins, install scripts)"
echo '```'
if [ "$USE_GIT" -eq 1 ]; then
  echo "# symlinks:"; git ls-files -s 2>/dev/null | awk '$1=="120000"{sub(/^[^\t]*\t/,""); print}' | head -10
  echo "# executable files: $(git ls-files -s 2>/dev/null | awk '$1=="100755"' | grep -c .)"; git ls-files -s 2>/dev/null | awk '$1=="100755"{sub(/^[^\t]*\t/,""); print}' | head -15
fi
echo "# binary artifacts and binary dependencies:"
grep -iE '\.(xcframework|framework|a|so|dylib|dll|jar|aar|wasm|node|bundle)(/|$)' "$FILES" | sed -E 's#(\.(xcframework|framework|bundle))/.*#\1#' | sort -u | head -15
search all "" '\.binaryTarget\(|vendored_frameworks|vendored_libraries|prebuilt|\.xcframework' | grep -E '^[^:]*(Package\.swift|\.podspec|build\.gradle(\.kts)?|package\.json|CMakeLists\.txt):' | head -10
echo "# build plugins, codegen and install-time scripts:"
search all "" '\.plugin\(|\.buildTool\(|\.prebuildCommand\(|script_phases|prepare_command|"(pre|post)?install"[[:space:]]*:|"prepare"[[:space:]]*:|"prepublish(Only)?"[[:space:]]*:|cmdclass|build_ext' | grep -E '^[^:]*(Package\.swift|\.podspec|package\.json|setup\.py|pyproject\.toml|build\.gradle(\.kts)?):' | head -15
grep -E '(^|/)(build\.rs|buildSrc/|binding\.gyp)' "$FILES" | head -5
echo '```'
echo
echo "### [DIST-01, DIST-02, DIST-05] Distribution channels and products (build or dry-run each, then compare with scope)"
echo '```'
grep -qE '(^|/)Package\.swift$' "$FILES" && {
  echo "# SwiftPM: swift package describe --type json   (products, targets, resources)"
  echo "  products: $(perl -0ne 'my @n = /\.(?:library|executable|plugin)\(\s*name:\s*"([^"]+)"/g; print join(", ", @n)' Package.swift 2>/dev/null)"
  echo "  test-support-looking products: $(perl -0ne 'my @n = grep { /Test|Mock|Fixture|Stub/ } /\.library\(\s*name:\s*"([^"]+)"/g; print @n ? join(", ", @n) : "none"' Package.swift 2>/dev/null)"
  echo "  resources declared: $(grep -cE '\.process\(|\.copy\(' Package.swift 2>/dev/null) ($(grep -oE '\.(process|copy)\("[^"]+"\)' Package.swift 2>/dev/null | tr '\n' ' '))"
}
grep -E '\.podspec$' "$FILES" | head -5 | while IFS= read -r f; do echo "# CocoaPods: pod ipc spec '$f'   (resource_bundles, vendored_frameworks, script_phases)"; done
grep -qE '(^|/)package\.json$' "$FILES" && echo "# npm: npm pack --dry-run   (per package; compare with 'files', .npmignore, dist/)"
grep -qE '(^|/)build\.gradle(\.kts)?$' "$FILES" && echo "# Android/JVM: ./gradlew assembleRelease (or jar) + unzip -l; publishToMavenLocal for the POM"
grep -qE '(^|/)(pyproject\.toml|setup\.py)$' "$FILES" && echo "# Python: python -m build && unzip -l dist/*.whl"
grep -qE '\.gemspec$' "$FILES" && echo "# Ruby: gem build *.gemspec && tar -xOf *.gem data.tar.gz | tar -tz"
grep -qE '(^|/)Cargo\.toml$' "$FILES" && echo "# Rust: cargo package --list"
grep -qE '\.csproj$' "$FILES" && echo "# .NET: dotnet pack && unzip -l *.nupkg"
grep -qE '(^|/)pubspec\.yaml$' "$FILES" && echo "# Flutter/Dart: flutter pub publish --dry-run"
echo '```'
echo
echo "### CI, release and security docs"
echo '```'
grep -E '^(\.github/workflows/|\.github/actions/|\.gitlab-ci\.yml|\.circleci/|bitrise\.yml|codemagic\.yaml|azure-pipelines\.yml|Jenkinsfile|\.buildkite/|fastlane/(Fastfile|Appfile|Matchfile|Pluginfile|Gemfile)|\.travis\.yml|SECURITY\.md|\.github/SECURITY\.md|\.github/dependabot\.yml|renovate\.json|lefthook\.yml|\.pre-commit-config\.yaml|Makefile|Dangerfile)' "$FILES" | head -50
echo '```'
echo
echo "### Sensitive or binary files committed"
grep -iE '\.(p12|p8|pem|key|jks|keystore|pfx|cer|der|mobileprovision|provisionprofile|env|ipa|apk|aab|xcarchive|jar|aar|so|dylib|a|dll|exe|zip|tgz|tar\.gz|7z)$|(^|/)(google-services\.json|GoogleService-Info\.plist|credentials\.json|service[-_]account[^/]*\.json|\.env(\.[a-z]+)?|\.npmrc|\.pypirc|id_rsa|id_ed25519)$' "$FILES" | emit "[SECRET-01..06, SUPPLY-12] sensitive/binary file names"
grep -E '(^|/)(AGENTS\.md|CLAUDE\.md|GEMINI\.md|\.cursorrules|copilot-instructions\.md|SKILL\.md)$|(^|/)\.(claude|cursor|windsurf|codex)/|\.mdc$|(^|/)(docker-compose[^/]*|compose)\.ya?ml$|(^|/)\.devcontainer/' "$FILES" | emit "[SECRET-09] agent instructions, skills and local-environment files (in a public repository, read them in full)"

echo "## 2. Pattern leads"
echo
echo "Labels in brackets are catalog IDs from references/checklist-core.md / checklist-extended.md. Record a result for every catalog item in the coverage ledger, whether or not it has leads here."
echo
echo "### Secrets (all files incl. tests, maps and project files; values masked unless --show-secret-values)"
sa "[SECRET-01..06] private keys" '-----BEGIN ([A-Z]+ )?PRIVATE KEY-----'
sa "[SECRET-01..06] cloud, provider, CI and registry tokens; webhook URLs" "$PROVIDER_RE"
sa "[SECRET-01..06] credentials embedded in URLs (scheme://user:password@host)" '[a-z][a-z0-9+.-]*://[^/[:space:]:@"'"'"'$\\(){}]+:[^/[:space:]:@"'"'"'$\\(){}]{3,}@' '' '://(user|username|USER|USERNAME|name):(pass|password|PASSWORD|secret)@'
sa "[SECRET-06] registry and machine credentials in config files" '_authToken|_auth[[:space:]]*=|_password[[:space:]]*=|^machine[[:space:]]+[^[:space:]]+[[:space:]]+(login|password)'
sa "[SECRET-01, SECRET-03, SECRET-07] secret-looking assignments" '(api[_-]?secret|client[_-]?secret|secret[_-]?key|private[_-]?key|signing[_-]?key|password|passwd)["'"'"']?[[:space:]]*[:=][[:space:]]*["'"'"'][^"'"'"'[:space:]]{8,}["'"'"']' -i 'placeholder|YOUR_|<[a-z_]+>|example|dummy|changeme|xxxx|\*\*\*\*'
sa "[SECRET-03, AUTH-01] JWT locations (claims are decoded in the next table)" 'eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}'

````
