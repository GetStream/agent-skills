# SDK security check catalog

Platform-agnostic. Each item has an ID, a description of what to look for and, where it isn't obvious, how to check it and when it becomes a reportable vulnerability. Platform APIs and grep targets are in `platforms/*.md`. The recon searches (recon-patterns.md) are labelled with these IDs.

**How to use it.** Walk every item, in the order the threat model suggests, and record a result for each one in the coverage ledger (end of this file):
- a finding or hardening ID;
- Clean, with what you read or ran;
- N/A, with why;
- Not checked, with why.

An item with no result is a gap in the audit, not a clean result. Where an item says **Report**, that's the usual classification and severity. The rubric in `reporting.md` decides.

Contents
- Attacker positions and content provenance
- 1. SECRET: secrets in the codebase and in what ships
- 2. AUTH: tokens, credentials and authentication
- 3. TLS: transport security
- 4. INPUT: parsing untrusted data
- 5. RENDER: rendering untrusted content
- 6. LINK: links, URLs and navigation
- 7. STORE: local storage, files and caches
- 8. SESSION: logout, user switching and multiple accounts
- 9. IPC: platform integration and IPC
- 10. LOG: logging, errors, telemetry and diagnostics
- 11. CRYPTO: cryptography and randomness
- 12. CONC: concurrency and state
- 13. NATIVE: memory-unsafe and native code
- 14. AI: AI and LLM features
- 15. AUTHZ: client-side authorization assumptions
- 16. SUPPLY: supply chain, build and CI
- 17. API: defaults, API design, samples and docs
- 18. DIST: distribution, dependencies and release artifacts
- Coverage ledger

## Attacker positions and content provenance

- **Remote peer**: another user of the product who can send content (messages, profiles, file names, reactions, custom fields) that the SDK renders or processes on the victim's device. Usually the most important position: low cost, often scales to many victims.
- **Model output**: text, tool calls or UI programs produced by an LLM, steerable by anyone who can get text into its context (prompt injection via a message, a web page, a tool result, a file).
- **Network**: on-path attacker (public Wi-Fi, hostile proxy). Only matters when transport protection can be weakened or bypassed.
- **Malicious or compromised backend / CDN / third-party host**: the SDK's own server, a configurable base URL, an attachment host, a link-preview or GIF provider.
- **Local app / process**: another app on the device, a browser extension, another tab or origin, a process on the same host.
- **Integrator misuse**: a developer using the SDK in a way its API invites (insecure default, misleading name, doc example with a secret).
- **Physical / forensic**: someone with the unlocked or locked device, a backup, a sysdiagnose or bug report, or a shared device after logout.
- **Anyone with the repository or package**: for secrets committed to a public repo or shipped in a binary.

**Content provenance.** Before assigning one of these positions, establish who writes the field. The backend generates some fields (ids, timestamps, counts). It normalizes others (file names, URLs, scraped link previews), only admins can set some, and only some are passed through verbatim from a peer. A field that looks peer-controlled in the client model may never be peer-controlled in practice. When the server's behavior is unknown, the finding is conditional on it.

---

## 1. SECRET: secrets in the codebase and in what ships

Anything in a client binary, a published package or a public repository is public. Sort every hit into one of two kinds:
- A **secret**: server API secret, signing key, private key, service-account key, admin or server token, LLM provider key, database password, CI or registry token.
- A **public identifier**: publishable API key, app ID, OAuth client ID, Firebase config keys meant for clients, tenant ID.

Only secrets are findings. Never test a credential you find against a live service. Judge whether it is real from its format, its context and the owner's answer. Refer to it by type, location and fingerprint, never by value.

- **SECRET-01 Secrets in shipped code and resources.** Look in:
  - source files, resource bundles and config JSON or plist files;
  - `Info.plist`, `AndroidManifest.xml` meta-data, `BuildConfig` fields, `.xcconfig`, `gradle.properties`;
  - values inlined at build time (`process.env.*`, `import.meta.env.*`, `--dart-define`, Babel env plugins);
  - generated config.

  **Report:** Vulnerability, rated by what the secret grants. A secret that mints tokens for any user, or gives admin API access, is account takeover for every user of every integrator.
- **SECRET-02 Provider keys in the client.** LLM keys (OpenAI, Anthropic, Gemini) and maps, translation, speech, GIF or link-preview keys with billing or data access. Separate keys designed for client use (restricted by bundle ID or referrer) from server keys. **Report:** a server-grade key in a client is a vulnerability: abuse, billing and access to data.
- **SECRET-03 Secrets in samples, docs and tests.** Look in:
  - demo apps and example projects;
  - README snippets and generated docs;
  - fixtures, UI-test configuration and mock servers.

  Samples get copied into production, and the repo is public. **Check:** is the credential real? Its format (test or live prefix), whether it matches a known demo environment, and whether code uses it against a real host. **Report:**
  - a real credential with meaningful access is a vulnerability, with Exposure "Sample only";
  - credentials for a public demo environment: say what they grant (usually Low, or hardening);
  - placeholders and fake fixtures are Clean.
- **SECRET-04 Secrets in git history.** Removed files and edited lines stay in history, in forks and in every clone. **Check:** the history step of recon.md (gitleaks, trufflehog without verification, or `git log -G` with the recon patterns), plus deleted `.env` files, keystores, `.p8`/`.p12` files and service-account JSON. **Report:** as SECRET-01 or SECRET-03, unless the owner confirms rotation. Recommend rotation; rewriting history is not enough.
- **SECRET-05 Secrets in published artifacts.** Look for:
  - source maps with `sourcesContent`;
  - `.env` or config files in npm tarballs, wheels and gems;
  - test-support products;
  - XCFramework and AAR resources and assets;
  - container images.

  See DIST-01.
- **SECRET-06 Secrets in CI and release tooling.** Look for:
  - plaintext values in workflows, Fastfiles and Makefiles;
  - `.npmrc` `_authToken`, `.pypirc`, `.netrc`;
  - signing passwords, and keystores with their passwords next to them;
  - `set -x` or `echo` printing secrets into public logs;
  - secrets written into artifacts or caches.
- **SECRET-07 Hard-coded credentials and backdoors.** Look for:
  - default passwords, shared test accounts, master keys;
  - "skip auth" flags;
  - magic user IDs or headers that bypass checks;
  - debug endpoints that also work in release builds.
- **SECRET-08 Obfuscation used as protection.** XOR'd, base64'd, split or "encrypted" keys whose decryption key ships alongside. Treat them as plaintext and report them under SECRET-01 or SECRET-02.
- **SECRET-09 Internal details in a public repository.** Descriptions of the vendor's private systems that a public repository doesn't need. They are no credential, but they hand an attacker a map, and once pushed they are hard to take back. Look in:
  - agent instruction files and skills: `AGENTS.md`, `CLAUDE.md`, `.claude/`, `.cursor/` rules, `.github/copilot-instructions.md`, `skills/` folders, prompt files;
  - scripts, Compose files and docs that set up or troubleshoot a local backend or internal tooling;
  - logs, configs and command output pasted into docs, issue templates or code comments.

  What to look for:
  - database, table and column names, especially where credentials or auth switches live (a `secret` column, a "disable auth" flag);
  - internal service names, ports and topology, internal hostnames and IP ranges;
  - names and paths of private repositories, internal binaries and their flags;
  - internal environment variables, feature flags and test profiles.

  **Check:** is the fact already public (the public API, published docs, an open-source server)? Then it isn't a finding. Is it in the published package as well (DIST-06)? **Report:** Hardening, as information disclosure. It is a vulnerability when it includes a credential (SECRET-01, SECRET-04) or describes a way in that doesn't need one. To remove it: delete it in a new commit, and tell the owner's security team. Rewriting history is not enough: closed pull requests keep their diffs, and forks and caches keep copies, so GitHub Support has to purge them. Keep such files in a private repository.
---

## Reference Modules (Load Only What You Need)

| Module | Covers | Size |
|---|---|---:|
| [`checklist-core-2-auth-tokens-credentials-and-au.md`](checklist-core-2-auth-tokens-credentials-and-au.md) | 2. AUTH: tokens, credentials and authentication; 3. TLS: transport security; 4. INPUT: parsing untrusted data | 17.5 KB |
