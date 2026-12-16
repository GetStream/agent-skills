# SDK Security Audit Checklist - AI, Supply Chain, Dist & Coverage Ledger

Continuation of [`checklist-extended.md`](checklist-extended.md).

## 14. AI: AI and LLM features

Treat model output like content from an anonymous remote peer: anything in the model's context can steer it.

- **AI-01 Actions from model output.** Model output that, without the user deciding:
  - opens URLs;
  - calls client tools or runs mutations;
  - sends messages;
  - reads device data: location, contacts, files, clipboard, photos;
  - navigates the app.
- **AI-02 Approval and consent.** Look for:
  - auto-approve flags;
  - approval keyed on a name the model controls;
  - approval UI the model renders itself;
  - controls that stay live while the reply streams, so the action can change after its label was shown.

  A generated control that runs an integrator-registered tool only after a deliberate tap is not "without consent", and not a vulnerability. Hardening options: show the tool and its arguments, use SDK-owned confirmation for sensitive tools, and mark generated UI.
- **AI-03 Exfiltration channels.**
  - auto-loaded images and links whose URLs the model controls (query-string exfiltration);
  - tool arguments that carry private context to third parties;
  - URLs *computed* in generative UI (bindings, interpolation, function calls) from user input, password fields or tool results.

  Safe pattern: load only URLs that appear literally in model output, or verbatim in a tool result.
- **AI-04 Generative UI and model-written programs.**
  - a sandbox: no reflection, no arbitrary host calls;
  - resource limits: depth, nodes, loops, string sizes, evaluation time;
  - the cost of re-evaluating on every streaming update.
- **AI-05 Confused deputy.** Which host tools, queries and mutations a program or tool call can invoke, with whose privileges, and how their arguments are validated.
- **AI-06 Cross-context reads.** Programs or tool calls reading state they shouldn't: other surfaces, other conversations, other users' data, hidden form fields.
- **AI-07 Prompt injection into privileged context.** Untrusted content (messages, web pages, files, tool results) placed in system or developer roles, or concatenated into instructions without delimiters.
- **AI-08 Secrets in prompts and tool definitions.** System prompts, hidden context and tool schemas shipped in the client are public. Flag secrets in them, or security that depends on keeping them secret. For provider keys, see SECRET-02.
- **AI-09 Local models.** Where model files are downloaded from and loaded; whether their integrity is checked; formats that run code on load (pickle-based checkpoints).
- **AI-10 Rendering model output.** Markdown, code blocks, and "run" or "copy" affordances: apply RENDER and LINK to model output.

## 15. AUTHZ: client-side authorization assumptions

The server must enforce permissions; the SDK only reflects them. Findings here are about the SDK claiming or implying enforcement it can't provide, or delivering data it only hides.

- **AUTHZ-01 Enforcement in the UI only.** A hidden button whose API call is still possible isn't an SDK vulnerability unless the server doesn't check either. List it as "verify server-side".
- **AUTHZ-02 Privacy features enforced on the client.** Hidden read receipts, invisible mode, blocks and mutes, deleted or moderated messages, shadow bans: if the data still reaches the device and is only hidden, anyone with a proxy sees it. **Report:** severity depends on what the product promises.
- **AUTHZ-03 Over-fetching.** Payloads carrying other users' emails, phone numbers, IP addresses, devices, or private fields the UI never shows.
- **AUTHZ-04 Local state used for decisions.** Cached roles or permissions still used after they changed on the server; local "is admin" flags.
- **AUTHZ-05 Identity supplied by the client.** Requests in which the client sends a user ID, role or tenant that the server might trust instead of the token. Verify it server-side; it stays an open question unless server source is in scope.

## 16. SUPPLY: supply chain, build and CI

- **SUPPLY-01 Dependency pinning.** Lock files committed for the repo's own builds; dependencies on branches or unpinned git refs. Version ranges in published library manifests are normal.
- **SUPPLY-02 Binary dependencies.** Binary targets, prebuilt frameworks and native libraries without checksums or provenance.
- **SUPPLY-03 Provenance of vendored code.** Version and commit recorded, an update script, local patches documented.
- **SUPPLY-04 Code that runs at build or install time.** Package-manager lifecycle scripts, build plugins, codegen with network access, Run Script phases.
- **SUPPLY-05 Privileged CI triggers.**
  - `pull_request_target`, `workflow_run` and comment-triggered jobs that check out or build untrusted code while holding secrets or write tokens;
  - self-hosted runners on public repos;
  - fork PR code running on a runner group that an IP allow list trusts (static-IP or self-hosted runners admitted by a registry, a backend or a firewall).

  Runner labels and groups are readable without admin rights from a recent run: `gh api repos/<owner>/<repo>/actions/runs/<run-id>/jobs --jq '.jobs[] | [.name, (.labels | join(",")), .runner_group_name] | @tsv'`.
- **SUPPLY-06 Script injection.** Event fields (titles, bodies, branch names, commit messages) interpolated into shell. Trace it through shared actions, reusable workflows and plugins (fastlane plugins, composite actions) at the version the lock file pins.
- **SUPPLY-07 Unpinned third-party actions** in jobs that hold secrets or write tokens.
- **SUPPLY-08 CI secrets and token scope.**
  - secrets available to fork PRs, printed to logs, or written to artifacts;
  - overly broad `GITHUB_TOKEN` permissions;
  - cache poisoning between untrusted jobs and release jobs.
- **SUPPLY-09 Unverified downloads.** `curl | sh`; tools downloaded without checksum or signature verification.
- **SUPPLY-10 Release integrity.**
  - who can publish, and registry 2FA;
  - signing, provenance and attestations;
  - tag and branch protection;
  - release jobs triggered by mutable refs.

  Environment protection is readable with `gh api repos/<owner>/<repo>/environments --jq '.environments[] | [.name, (.deployment_branch_policy | tostring)] | @tsv'` and `gh api repos/<owner>/<repo>/environments/<env>/deployment-branch-policies`.
- **SUPPLY-11 Dependency confusion and typosquatting.** Internal package names that resolve from public registries; registry scoping; look-alike dependency names.
- **SUPPLY-12 Committed binaries** of unknown origin: `.ipa`, `.apk`, `.jar`, `.so`, `.a`, `.xcframework`.
- **SUPPLY-13 Waiting before adopting new versions.** A compromised release is usually found and pulled within days, so a short wait keeps it out. **Check:** the dependency update bot waits a few days before proposing a new version (Dependabot `cooldown`, Renovate `minimumReleaseAge`), for every ecosystem it covers, GitHub Actions included. Scripts and lanes that update lock files themselves need the same wait. A pin whose tag has moved, or that has no release at all, counts as new. Security updates may skip the wait. A cooldown only matters where a lock file or an exact pin decides what builds: where nothing is locked, report the missing lock (SUPPLY-01) instead. **Report:** Hardening.
- **SUPPLY-14 Shared CI code.** Reusable workflows, composite actions and CI plugins (fastlane plugins, Gradle convention plugins, shared scripts) run with the caller's secrets. **Check:** callers pin them to a commit SHA, like third-party actions (SUPPLY-07). Inside a shared workflow, a reference to its own actions or scripts at a branch (`@main`) makes the caller's pin incomplete: what runs can change without the caller noticing. **Report:** Hardening; with SUPPLY-07 when the job holds signing or publishing secrets.
- **SUPPLY-15 Credentials limited to the job that publishes.** **Check:**
  - publishing secrets and `id-token: write` (OIDC trusted publishing) are granted only to the job that publishes, not at workflow level;
  - helper tools (SBOM generators, scanners, changelog and notification tools) run in jobs that hold no publishing credential;
  - checkouts don't keep the token (`persist-credentials: false`), and a token is passed only to the step that needs it;
  - an environment with required reviewers protects only the secrets stored in that environment: an approval on a job that does nothing, while the publishing secrets are repository or organization secrets that other jobs read, protects nothing;
  - snapshot and nightly workflows that pass release signing or publishing secrets to whatever ref they are dispatched on let anyone with write access publish from an unreviewed branch; limit them with an environment branch policy.

  **Report:** Hardening. With SUPPLY-16 or a third-party tool in the publishing job, describe the path from that tool to the credential.
- **SUPPLY-16 Tools resolved at run time.** `npx -y tool@1.2.3`, `yarn dlx`, `pnpm dlx`, `uvx`, `pipx run`, `go run module@version`, `pip install tool` and `gem install tool` pin at most the top-level version; the tool's own dependencies are resolved from the registry on every run. **Check:** CI and release tooling is installed from a lock file (a manifest and lock file for the tool, `pip install --require-hashes`), or runs only in jobs with no credentials. **Report:** Hardening.
- **SUPPLY-17 Release tags can't be moved.** SwiftPM, Go modules, Carthage, CocoaPods and git dependencies resolve versions by tag, so a moved tag serves different code under a released version. **Check:** a tag protection rule or ruleset blocks updating and deleting release tags, and no release workflow moves, deletes or re-creates a tag (look for force pushes and tag deletion in workflows and release scripts). Tag rulesets are readable with `gh api repos/<owner>/<repo>/rulesets --jq '.[] | select(.target == "tag")'`. **Report:** Hardening.
- **SUPPLY-18 Review before merge.** **Check:**
  - the default and release branches require a pull request with an approving review, and block force pushes and deletion;
  - who can bypass that, and whether a release workflow pushes straight to the branch: a repository rule can't exempt the built-in GitHub Actions token, so such releases either push through a dedicated bot identity or stop pushing (commit nothing back, or open a pull request).

  **Report:** Hardening; part of the path in any finding where a single account could merge malicious code.
- **SUPPLY-19 Stale and unowned publishing credentials.** **Check:** CI secrets for registries the project no longer publishes to (a registry that became read-only, an abandoned channel), personal access tokens used by workflows, and long-lived keys (bot app keys, registry tokens, signing keys) with no named owner or rotation date. **Report:** Hardening. Recommend revoking what nothing reads.
- **SUPPLY-20 Dependency and code scanning.** **Check:** a dependency update bot covers every ecosystem in the repository (GitHub Actions included); dependency review runs on pull requests; code scanning covers the main languages and the workflows. **Report:** Hardening, one line for whatever is missing.

Report each root cause on its own, with its preconditions. They have different owners and severities:
- "an admin must comment `/merge` on the attacker's PR" (injection);
- "an upstream tag must be moved" (unpinned action);
- "the download host must be compromised" (no checksum).

## 17. API: defaults, API design, samples and docs

- **API-01 Insecure defaults.** Secure by default, with an integrator opt-out, for each of these:
  - logging level and debug features;
  - TLS;
  - approvals;
  - auto-loading media and opening links;
  - data retention and storage encryption.
- **API-02 APIs that invite misuse.** Names and docs that make the insecure path the easy one:
  - `devToken` in production samples;
  - `allowAllCertificates`;
  - "pass your secret here";
  - a static, non-expiring token as the quick-start path.
- **API-03 Missing security hooks.** No way to:
  - restrict link schemes;
  - disable remote images;
  - clear data on logout;
  - supply a trust policy;
  - redact logs;
  - require approval for tools.
- **API-04 Samples and docs.** Sample apps, README snippets and docs that show hard-coded tokens and secrets, dev tokens, disabled TLS, broad permissions or insecure storage. Samples get copied into production. **Report:** Exposure is "Sample only".
- **API-05 Failing open.** Errors in security checks treated as success: pin validation errors, permission lookups, signature-verification exceptions, approval timeouts.

## 18. DIST: distribution, dependencies and release artifacts

- **DIST-01 Artifact parity.** What integrators install is not the repository:
  - Build or dry-run each distribution channel and list its contents.
  - Look for files the manifest adds or drops, prebuilt or minified bundles, source maps, generated code, native libraries, install scripts, and test-support products that ship secrets or insecure code.
  - A safe source file that isn't packaged, sitting next to an old vulnerable bundle that is, means the bundle is what you audit.
- **DIST-02 Channel differences.** The same SDK can ship differently through each package manager: resources, compiler flags, optional modules, minimum OS. Note which channels each finding applies to.
- **DIST-03 Exact dependencies.**
  - Record the resolution source (lock file, resolved file) and the revision of every first-party and security-relevant dependency. Audit those revisions, not whatever is cached locally.
  - For first-party dependencies, also check the revision the released version resolves: the dependency's tag matching the version the published manifest requires. The development branch may pin a newer branch or commit than integrators get.
  - First-party dependencies used only by a debug or optional product still need a disposition, even if it's "excluded: debug-only, not reviewed".
- **DIST-04 Advisories and applicability.**
  1. Run the ecosystem's advisory tool, and record its name and the database date.
  2. For each hit, decide whether it applies: is the vulnerable function or extension compiled in, and reachable with attacker input?
  3. Report applicable advisories as findings. List the others under "Reviewed and rejected", with the reason.
  4. Check vendored copies by hand against the upstream changelog and advisories; scanners don't see them.
  5. For memory-safety advisories in vendored native code, close the question explicitly, one way or the other.
- **DIST-05 Test-support and sample code in packages.** Test helpers, mock servers and samples published as products or included in packages: what they contain (secrets, insecure defaults) and whether they can end up in release builds.
- **DIST-06 Debug information.** Source maps, debug symbols, internal paths and hostnames in what ships. That's information disclosure, usually hardening. For the same details in the repository itself, see SECRET-09.
- **DIST-07 Support-policy impact.** Which released versions contain each finding, and the first version that will contain the fix. Integrators pinned to older versions stay exposed.
- **DIST-08 SBOM with each release.** **Check:** each release carries a machine-readable SBOM (CycloneDX or SPDX), generated by the release, that lists what ships:
  - runtime dependencies at their resolved versions, without build and test tooling;
  - vendored and prebuilt components, with hashes for binaries;
  - for a prebuilt native binary, the third-party libraries compiled into it (for WebRTC: BoringSSL, libvpx, Opus and so on), with versions or commits and, where available, CPEs, not just the binary's own name.

  **Report:** Hardening.
- **DIST-09 Provenance, and checks by whoever repackages it.** **Check:** release files carry build provenance (signed attestations, or signatures). A repository that repackages another one's binary (a binary wrapper package, a mirror) verifies the provenance before it repackages (for example `gh attestation verify`), and the checksum the package manager pins (a SwiftPM `binaryTarget` checksum, a lock file hash) matches the verified file. **Report:** Hardening.
- **DIST-10 Disclosure channel.** **Check:** a `SECURITY.md` asks for private reports and names the channels (private vulnerability reporting, a security email), and does not suggest public issues; private vulnerability reporting is turned on; published advisories exist for past fixes. **Report:** Hardening; note the channel in the report either way.

## Coverage ledger

Keep the ledger next to the report as `<report-name>-coverage.md`, private like the report. Give every catalog item one row:

```markdown
| ID | Result | Evidence |
|---|---|---|
| AUTH-01 | Finding F-07 | `Sample/Credentials.kt:12`: sample token has no `exp`; README quick start uses it |
| AUTH-12 | N/A | The SDK runs no login flow |
| LOG-01 | Finding F-03 | `HttpLogger.kt:48` logs request headers at info level, on by default |
| TLS-02 | Clean | No custom trust handling: the OkHttp client keeps the platform trust manager (`NetworkModule.kt:30`) |
| CRYPTO-07 | Not checked | No E2EE claims found; owner to confirm |
```

Use one of these results:
- `Finding F-n`, or `Hardening H-n` (the report's own IDs; see reporting.md for why they don't look like catalog IDs);
- `Rejected`, with the reason (also listed under "Reviewed and rejected" in the report);
- `Clean`;
- `N/A`, with why;
- `Not checked`, with why.

"Clean" needs evidence: what you read or ran, not "no grep hits". When an item has several results (one finding and one hardening line, say), list them all. The report's Method section gives the counts and lists every item that's Not checked.
