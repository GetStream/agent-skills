# Recon script - part 3

Concatenated after [`recon.md`](recon.md) by the `awk` extraction command in `SKILL.md`.

````bash
echo "### Focused checks for files excluded from the general leads"
echo '```'
echo "# Xcode build phases running scripts (project.pbxproj):"
grep -E '\.pbxproj$' "$FILES" | while IFS= read -r f; do
  n=$(grep -c 'shellScript = ' "$f" 2>/dev/null)
  [ "${n:-0}" -gt 0 ] && echo "  $f: $n Run Script phase(s)" && grep -n 'shellScript = ' "$f" | cut -c1-200 | head -5 | sed 's/^/    /'
  grep -n 'CODE_SIGN_ENTITLEMENTS' "$f" 2>/dev/null | sed -E 's/^[[:space:]]+//' | sort -u -t= -k2 | head -5 | sed 's/^/    /'
done
echo "# minified bundles and source maps (shipped if inside a published folder):"
grep -E '\.min\.js$|\.map$' "$FILES" | head -15
echo "# committed package-manager bundles (compare each with the registry copy of the same version, SUPPLY-12):"
grep -E '(^|/)\.yarn/(releases|plugins)/|(^|/)\.pnp\.(cjs|loader\.mjs)$' "$FILES" | head -10
echo "# active content in SVG files:"
grep -E '\.svg$' "$FILES" | while IFS= read -r f; do grep -lE '<script|[[:space:]]on[a-z]+=|javascript:' "$f" 2>/dev/null; done | head -10
echo '```'
echo

echo "## 3. Supply chain and CI"
echo
WF=()
if [ "$USE_GIT" -eq 1 ]; then
  while IFS= read -r -d '' f; do WF+=("$f"); done < <(git ls-files -z -- '.github/workflows/*' '.github/actions/**' 2>/dev/null)
else
  while IFS= read -r -d '' f; do WF+=("$f"); done < <(find .github/workflows .github/actions -type f -print0 2>/dev/null)
fi
if [ "${#WF[@]}" -gt 0 ]; then
  grep -nE 'pull_request_target|workflow_run|issue_comment' "${WF[@]}" 2>/dev/null | emit "[SUPPLY-05] privileged triggers (check for checkout of untrusted refs, and comment-triggered commands)"
  grep -nE '\$\{\{[[:space:]]*(github\.event\.(issue|pull_request|comment|review|review_comment|head_commit|commits|pages|discussion)|github\.head_ref|inputs\.)' "${WF[@]}" 2>/dev/null | emit "[SUPPLY-06] event/inputs interpolated into workflow (script injection if inside run:)"
  grep -nE 'uses:[[:space:]]*[^ .][^@[:space:]]*@' "${WF[@]}" 2>/dev/null | grep -vE '@[0-9a-f]{40}' | emit "[SUPPLY-07] actions not pinned to a commit SHA"
  grep -nE 'permissions:|contents:[[:space:]]*write|id-token:[[:space:]]*write|runs-on:[[:space:]]*\[?[[:space:]]*self-hosted|secrets\.[A-Z_]+' "${WF[@]}" 2>/dev/null | emit "[SUPPLY-08, SECRET-06] token permissions, secrets used, self-hosted runners"
fi
SCRIPTS="$WORK/scripts"
grep -E '\.(sh|bash|zsh|rb|py|ya?ml|js|mjs|ts)$|(^|/)(Makefile|Fastfile|Allurefile|Pluginfile|Dockerfile|Justfile)$' "$FILES" | grep -E '(^|/)(\.github|scripts?|Scripts|tools?|fastlane|ci|\.circleci|\.buildkite)/|(^|/)(Makefile|Fastfile|Allurefile|Pluginfile|Dockerfile|Justfile)$' > "$SCRIPTS"
if [ "${#WF[@]}" -gt 0 ]; then
  grep -nE 'uses:[[:space:]]*[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+/\.github/(workflows|actions)/' "${WF[@]}" 2>/dev/null | emit "[SUPPLY-14] shared workflows and actions from other repositories (pin by SHA; check what they reference themselves)"
  grep -nE 'uses:[[:space:]]*[^ #]+@(main|master|develop|trunk|dev)([[:space:]#]|$)' "${WF[@]}" 2>/dev/null | emit "[SUPPLY-07, SUPPLY-14] actions or workflows referenced at a branch"
  # Counted per checkout: one hardened job must not hide another in the same file.
  for f in "${WF[@]}"; do
    co=$(grep -cE 'uses:[[:space:]]*actions/checkout@' "$f" 2>/dev/null); pc=$(grep -cE 'persist-credentials:[[:space:]]*false' "$f" 2>/dev/null)
    [ "${co:-0}" -gt "${pc:-0}" ] && echo "$f: ${co} checkout(s), ${pc:-0} with persist-credentials: false"
  done | emit "[SUPPLY-15] checkouts that keep the token (check which jobs hold credentials)"
  grep -lE 'dependency-review-action' "${WF[@]}" 2>/dev/null | head -1 | grep -q . || { echo "#### [SUPPLY-20] no dependency review workflow (check the org's required workflows and rulesets)"; echo; }
  grep -lE 'github/codeql-action' "${WF[@]}" 2>/dev/null | head -1 | grep -q . || { echo "#### [SUPPLY-20] no CodeQL workflow (default setup doesn't show in the repository: check the Security tab)"; echo; }
fi
# Release scripts can attach SBOMs and attestations without any GitHub workflow (fastlane, CircleCI, Makefiles).
{ [ "${#WF[@]}" -gt 0 ] && grep -liE 'cyclonedx|spdx-sbom|spdx-json|sbom|actions/attest|attest-build-provenance|cosign|sigstore|slsa' "${WF[@]}" 2>/dev/null; [ -s "$SCRIPTS" ] && while IFS= read -r f; do grep -liE 'cyclonedx|sbom|actions/attest|attest-build-provenance|attestation verify|cosign|sigstore|slsa' "$f" 2>/dev/null; done < "$SCRIPTS"; } | sort -u > "$WORK/provenance"
if [ -s "$WORK/provenance" ]; then emit "[DIST-08, DIST-09] workflows and release scripts that mention an SBOM, signing or attestations (confirm each runs on release)" < "$WORK/provenance"; else echo "#### [DIST-08, DIST-09] no workflow or release script mentions an SBOM, signing or attestations"; echo; fi
if [ -s "$SCRIPTS" ]; then
  while IFS= read -r f; do grep -nHE '(^|[^a-z])(npx[[:space:]]+(-y|--yes)|yarn[[:space:]]+dlx|pnpm[[:space:]]+dlx|bunx[[:space:]]|uvx[[:space:]]|pipx[[:space:]]+run|go[[:space:]]+run[[:space:]]+[^ ]+@|gem[[:space:]]+install[[:space:]]|pip3?[[:space:]]+install[[:space:]])' "$f" 2>/dev/null; done < "$SCRIPTS" | grep -v -- '--require-hashes' | emit "[SUPPLY-16] tools resolved from a registry at run time"
  while IFS= read -r f; do grep -nHE 'git[[:space:]]+(tag|push)[^|#]*([[:space:]]-f([[:space:]]|$)|--force|--delete|[[:space:]]-d[[:space:]])|:refs/tags/|git/refs/tags|deleteRef|tag[[:space:]]+-f' "$f" 2>/dev/null; done < "$SCRIPTS" | emit "[SUPPLY-17] tags moved, deleted or force-pushed"
fi
if [ -f .github/dependabot.yml ] || [ -f .github/dependabot.yaml ]; then
  DB=$(ls .github/dependabot.y*ml | head -1)
  echo "#### [SUPPLY-13, SUPPLY-20] $DB"
  echo '```'
  echo "ecosystems: $(grep -E 'package-ecosystem:' "$DB" | sed -E 's/.*package-ecosystem:[[:space:]]*//' | tr -d "\"'" | tr '\n' ' ')"
  echo "update entries: $(grep -cE 'package-ecosystem:' "$DB"); with cooldown: $(grep -cE '^[[:space:]]*cooldown:' "$DB")"
  echo '```'
  echo
elif grep -qE '(^|/)renovate\.json5?$|(^|/)\.renovaterc' "$FILES"; then
  grep -nE 'minimumReleaseAge|stabilityDays' $(grep -E '(^|/)renovate\.json5?$|(^|/)\.renovaterc' "$FILES") 2>/dev/null | emit "[SUPPLY-13] Renovate release-age settings"
else
  echo "#### [SUPPLY-13, SUPPLY-20] no Dependabot or Renovate configuration"
  echo
fi
SEC=$(grep -E '^(\.github/|docs/)?SECURITY\.md$' "$FILES" | head -1)
if [ -z "$SEC" ]; then
  echo "#### [DIST-10] no SECURITY.md"; echo
else
  grep -niE 'open (an|a new) issue|github issue|issue tracker|create an issue|security tag' "$SEC" 2>/dev/null | grep -viE "do not|don't|never|not (report|use|open)" | sed "s|^|$SEC:|" | emit "[DIST-10] $SEC invites public reports"
fi
echo "Repository settings are not in the files: check branch rules and required reviews (SUPPLY-18), tag rules (SUPPLY-17) and private vulnerability reporting (DIST-10) with \`gh api repos/<owner>/<repo>/rules/branches/<branch>\`, \`gh api repos/<owner>/<repo>/rulesets\` and the repository's Security tab."
echo
s "[SUPPLY-09] pipe-to-shell installs" '(curl|wget)[^|#]*\|[[:space:]]*(sudo[[:space:]]+)?(ba|z)?sh'
s "[SUPPLY-06] branch / PR names reaching shell (CI scripts, fastlane, plugins)" 'headRefName|head_ref|HEAD_REF|BRANCH_NAME|GITHUB_HEAD_REF|sh\("[^"]*#\{|system\("[^"]*#\{|`[^`]*#\{'
search all "" '\.branch\(|branch:[[:space:]]*["'"'"']|:branch[[:space:]]*=>|branch[[:space:]]*=[[:space:]]*["'"'"']|"git\+|github:[A-Za-z0-9_-]+/|revision:|:git[[:space:]]*=>|git[[:space:]]*=[[:space:]]*["'"'"']https?:' | grep -E '^[^:]*(Package\.swift|Podfile|\.podspec|Cartfile|pubspec\.yaml|package\.json|Gemfile|build\.gradle(\.kts)?|libs\.versions\.toml|go\.mod|Cargo\.toml|requirements[^/:]*\.txt|pyproject\.toml|composer\.json|\.csproj):' | emit "[SUPPLY-01] dependencies on branches / git refs (manifests only)"
echo "#### [SUPPLY-01, DIST-03] version requirements in manifests (ranges are normal for libraries; lock files only apply to the repo's own builds)"
echo '```'
grep -E '(^|/)(Package\.swift|[^/]+\.podspec|pubspec\.yaml|package\.json|build\.gradle(\.kts)?|libs\.versions\.toml|go\.mod|Cargo\.toml|pyproject\.toml|[^/]+\.gemspec|[^/]+\.csproj)$' "$FILES" | grep -vE '(^|/)(Tests?|Examples?|Samples?|Integration)/' | head -5 | while IFS= read -r m; do echo "# $m"; grep -nE '\.package\(|dependency|implementation|api\(|"[@a-z0-9/_.-]+": *"[~^<>=*0-9]|require |^[[:space:]]*[a-z0-9_-]+ *= *"|PackageReference' "$m" 2>/dev/null | head -15; done
echo '```'
echo
# A manifest is covered by a lock file next to it or at the repository root (workspaces).
lock_for() {
  case "$1" in
    package.json) echo "package-lock.json yarn.lock pnpm-lock.yaml bun.lock bun.lockb npm-shrinkwrap.json" ;;
    pubspec.yaml) echo "pubspec.lock" ;;
    Gemfile) echo "Gemfile.lock" ;;
    Podfile) echo "Podfile.lock" ;;
    Cargo.toml) echo "Cargo.lock" ;;
    go.mod) echo "go.sum" ;;
    pyproject.toml) echo "poetry.lock uv.lock pdm.lock Pipfile.lock" ;;
  esac
}
grep -E '(^|/)(package\.json|pubspec\.yaml|Gemfile|Podfile|Cargo\.toml|go\.mod|pyproject\.toml)$' "$FILES" | while IFS= read -r m; do
  d=$(dirname "$m"); b=$(basename "$m"); found=0; ignored=""
  for l in $(lock_for "$b"); do
    for c in "$d/$l" "$l"; do
      c=${c#./}
      grep -qxF "$c" "$FILES" && found=1
      [ "$USE_GIT" -eq 1 ] && [ -z "$ignored" ] && git check-ignore -q "$c" 2>/dev/null && ignored="$c"
    done
  done
  [ "$found" -eq 1 ] && continue
  if [ -n "$ignored" ]; then echo "$m: lock file gitignored ($ignored)"; else echo "$m: no committed lock file"; fi
done | emit "[SUPPLY-01, SUPPLY-13] manifests without a committed lock file (normal for a library's own manifest; a finding for apps, samples and CI tooling the repository builds and distributes)"
echo "#### [SUPPLY-09] tool downloads without an adjacent checksum check (scripts)"
echo '```'
grep -E '\.(sh|bash|zsh|rb|py|ya?ml)$|(^|/)(Makefile|Fastfile|Allurefile|Pluginfile|Dangerfile|Dockerfile|Githubfile)$' "$FILES" | while IFS= read -r f; do
  grep -nE '(curl|wget)[[:space:]]|gh release download|Invoke-WebRequest|URI\.open|Net::HTTP\.(get|start)|open-uri' "$f" 2>/dev/null | while IFS=: read -r ln rest; do
    start=$((ln>3?ln-3:1))
    if ! sed -n "${start},$((ln+6))p" "$f" | grep -qiE 'sha(1|256|512)?sum|shasum|checksum|gpg --verify|cosign|minisign|--hash|integrity'; then echo "$f:$ln:$(echo "$rest" | cut -c1-180)"; fi
  done
done | mask | head -"$MAX"
echo '```'
echo

echo "## 4. [DIST-03, DIST-04, NATIVE-01] Dependencies: resolved versions and advisory checks"
echo
echo "Nothing is fetched by this script. Advisory tools send package names and versions to public databases: fine for public dependencies, ask first for private ones. Record the tool, its version and the database date in the report, then check applicability (is the vulnerable code compiled in and reachable?)."
echo '```'
if [ -f Package.resolved ] || grep -qE 'Package\.resolved$' "$FILES"; then
  R=$( [ -f Package.resolved ] && echo Package.resolved || grep -E 'Package\.resolved$' "$FILES" | head -1 )
  echo "# SwiftPM pins ($R):"
  perl -0ne 'while (/"identity"\s*:\s*"([^"]+)".*?"location"\s*:\s*"([^"]+)".*?"state"\s*:\s*\{(.*?)\}/sg) { my ($i,$l,$st)=($1,$2,$3); my ($rev)=$st=~/"revision"\s*:\s*"([0-9a-f]+)"/; my ($v)=$st=~/"version"\s*:\s*"([^"]+)"/; my ($b)=$st=~/"branch"\s*:\s*"([^"]+)"/; printf "  %-32s %-12s %s %s\n", $i, ($v//("branch:".($b//"?"))), ($rev//""), $l; }' "$R" 2>/dev/null | head -30
  echo "  -> osv-scanner --lockfile='$R'"
fi
grep -E '(^|/)Podfile\.lock$' "$FILES" | head -3 | while IFS= read -r f; do echo "# CocoaPods: osv-scanner --lockfile='$f'"; done
grep -E '(^|/)(package-lock\.json|yarn\.lock|pnpm-lock\.yaml)$' "$FILES" | head -3 | while IFS= read -r f; do echo "# npm: (cd '$(dirname "$f")' && npm audit --omit=dev --json)   or   osv-scanner --lockfile='$f'"; done
grep -qE '(^|/)build\.gradle(\.kts)?$' "$FILES" && echo "# Gradle: ./gradlew <module>:dependencies --configuration releaseRuntimeClasspath ; osv-scanner scan source -r ."
grep -E '(^|/)go\.mod$' "$FILES" | head -3 | while IFS= read -r f; do echo "# Go: (cd '$(dirname "$f")' && govulncheck ./...)   (reports only called vulnerable functions)"; done
grep -E '(^|/)Cargo\.lock$' "$FILES" | head -3 | while IFS= read -r f; do echo "# Rust: (cd '$(dirname "$f")' && cargo audit)"; done
grep -E '(^|/)Gemfile\.lock$' "$FILES" | head -3 | while IFS= read -r f; do echo "# Ruby: (cd '$(dirname "$f")' && bundle audit check --update)"; done
grep -E '(^|/)(poetry\.lock|Pipfile\.lock|uv\.lock|requirements[^/]*\.txt)$' "$FILES" | head -3 | while IFS= read -r f; do echo "# Python: pip-audit -r '$f' (or on the lock file)"; done
grep -E '(^|/)composer\.lock$' "$FILES" | head -3 | while IFS= read -r f; do echo "# PHP: (cd '$(dirname "$f")' && composer audit)"; done
grep -qE '\.csproj$' "$FILES" && echo "# .NET: dotnet list package --vulnerable --include-transitive"
grep -E '(^|/)pubspec\.lock$' "$FILES" | head -3 | while IFS= read -r f; do echo "# Dart: osv-scanner --lockfile='$f'"; done
echo "# tools available here: $(for t in osv-scanner govulncheck cargo-audit pip-audit bundle-audit npm; do command -v "$t" >/dev/null 2>&1 && printf '%s ' "$t"; done)"
echo "# vendored copies are invisible to these tools: check each against its upstream changelog and advisories."
echo '```'
echo

if [ "$HISTORY" -eq 1 ] && [ "$USE_GIT" -eq 1 ]; then
  echo "### [SECRET-04] Git history: commits that added or removed high-confidence secrets"
  echo '```'
  # history_search <regex>: all refs. If a ref can't be read (missing objects), find the refs that
  # contain the unreadable commit, exclude them by name, and record that in the status.
  HIST_EXCLUDES=()
  history_search() {
    local re="$1" rc bad commits ref
    git log "${HIST_EXCLUDES[@]}" --all --oneline -E -G"$re" > "$WORK/hist" 2> "$WORK/hist.err"; rc=$?
    if [ "$rc" -ne 0 ] && [ "${#HIST_EXCLUDES[@]}" -eq 0 ]; then
      bad=$(grep -oE '[0-9a-f]{40}' "$WORK/hist.err" | head -1)
      if [ -n "$bad" ]; then
        commits=$(git log --all --format='%H %T' 2>/dev/null | awk -v t="$bad" '$1==t || $2==t {print $1}')
        for c in $commits; do
          while IFS= read -r ref; do [ -n "$ref" ] && HIST_EXCLUDES+=("--exclude=$ref"); done < <(git for-each-ref --contains "$c" --format='%(refname)' 2>/dev/null)
        done
      fi
      if [ "${#HIST_EXCLUDES[@]}" -gt 0 ]; then
        note_error "history search skipped refs with unreadable objects ($(head -1 "$WORK/hist.err")): ${HIST_EXCLUDES[*]#--exclude=}"
        echo "# skipped refs with unreadable objects: ${HIST_EXCLUDES[*]#--exclude=} (check: git fsck)"
        git log "${HIST_EXCLUDES[@]}" --all --oneline -E -G"$re" > "$WORK/hist" 2> "$WORK/hist.err"; rc=$?
      fi
    elif [ "$rc" -ne 0 ]; then
      :
    else
      [ "${#HIST_EXCLUDES[@]}" -gt 0 ] && echo "# skipped refs with unreadable objects: ${HIST_EXCLUDES[*]#--exclude=}"
    fi
    if [ "$rc" -ne 0 ]; then
      note_error "history search over all refs failed (exit $rc: $(head -1 "$WORK/hist.err")); retried on HEAD only"
      echo "# all-refs search FAILED ($(head -1 "$WORK/hist.err")); results below cover HEAD's history only. Check: git fsck"
      git log HEAD --oneline -E -G"$re" > "$WORK/hist" 2>> "$WORK/stderr" || note_error "history search on HEAD failed too"
    fi
    head -40 "$WORK/hist"
  }
  history_search "-----BEGIN ([A-Z]+ )?PRIVATE KEY-----|$PROVIDER_RE"
  echo "# deleted sensitive files still in history:"
  { git log "${HIST_EXCLUDES[@]}" --all --diff-filter=D --name-only --pretty=format: 2>> "$WORK/stderr" || note_error "deleted-files history search failed"; } | grep -iE '\.(p12|p8|pem|key|jks|keystore|pfx|mobileprovision|env)$|(^|/)\.env(\.[a-z]+)?$|google-services\.json|GoogleService-Info\.plist|credentials\.json|service[-_]account|\.npmrc$|\.netrc$|(^|/)(secrets?|credentials?)[^/]*$|\.properties$|\.xcconfig$' | sort -u | head -20
  echo "# commits that added or removed secret-looking assignments (vendor-specific secrets have no fixed format):"
  history_search '([Ss]ecret|SECRET|[Pp]assword|PASSWORD|[Pp]rivate[_-]?[Kk]ey|PRIVATE_KEY|[Ss]igning[_-]?[Kk]ey|SIGNING_KEY)[A-Za-z_.-]*["'"'"']?[[:space:]]*[:=][[:space:]]*["'"'"']?[A-Za-z0-9_./+=-]{16,}'
  echo "# commits that added or removed JWTs (decode them: an old token without exp is still valid unless the key was rotated):"
  history_search 'eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}'
  echo '```'
  echo
fi

echo "---"
if [ -s "$ERRORS" ]; then
  echo "**Recon status: INCOMPLETE.** These searches failed, so their sections may be missing hits:"
  sed 's/^/- /' "$ERRORS" | sort -u | head -20
  [ -s "$WORK/stderr" ] && { echo; echo "First errors:"; echo '```'; sort -u "$WORK/stderr" | head -5; echo '```'; }
  exit 3
fi
echo "**Recon status: complete.** Leads only. Next: record scope, run the distribution pass, build the threat model, then trace each relevant lead from an attacker-controlled source to its sink."
````
