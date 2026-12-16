# SDK Security Audit Checklist - Extended (Sections 7-18 & Coverage Ledger)

Continuation of [`checklist-core.md`](checklist-core.md).

## 7. STORE: local storage, files and caches

- **STORE-01 At-rest protection.** Databases, caches, logs and downloaded attachments: platform file-protection classes, encryption claims, where the database lives. Flag it when the SDK documents stronger protection than it applies.
- **STORE-02 Shared or world-readable locations.**
  - app groups and shared preference suites;
  - external storage and `MODE_WORLD_*`;
  - `/tmp` and Downloads on desktop;
  - permissions on created files (umask).
- **STORE-03 File names and paths from content.** Server or peer names used in paths allow traversal (`../../Library/Preferences/x.plist`), overwriting other files, or writing outside the intended folder. Path APIs may percent-decode names. Check containment after standardizing the path.
  - Android "Dirty Stream": a `content://` URI's `OpenableColumns.DISPLAY_NAME` comes from the app that provides it; used in `File(dir, name)` it writes wherever the name points (IPC-04).
  - When testing a payload, `..` only climbs out of directories that already exist: `dir/new/../x` fails if `new` doesn't exist yet. Count the levels from a folder that is really there; a failed payload is not a fix.
- **STORE-04 Handling downloaded files.**
  - extension or type confusion when the saved file is opened;
  - on desktop, executables or scripts saved without the platform's quarantine mark (macOS `com.apple.quarantine`, Windows Mark-of-the-Web);
  - downloads opened automatically with the default handler.
- **STORE-05 HTTP and media caches.** Authenticated responses, signed URLs or private images cached on disk (`URLCache`, the OkHttp cache, service-worker caches) and left behind after logout (SESSION-01).
- **STORE-06 Clipboard.**
  - tokens, secrets or debug cURL commands copied to a global or synced clipboard;
  - sensitive content copied without expiry or local-only flags;
  - the clipboard read without a user action.
- **STORE-07 Backups and cloud sync.** Tokens, keys and message databases included in device or cloud backups (iCloud, `allowBackup`); Keychain items without `ThisDeviceOnly`; synchronizable Keychain items.
- **STORE-08 Temporary files and exports.** Exports, previews, decrypted copies, log bundles and share files left in temp or cache folders; predictable names; files never deleted.
- **STORE-09 Retention of deleted content.** Messages, attachments and edits that were deleted, expired, moderated or "disappearing", still in the local database, caches or thumbnails. **Report:** when the product promises deletion.
- **STORE-10 Sensitive input fields.** Secure text entry for secrets; autocorrect and keyboard learning off on secret fields; autofill hints for OTPs and passwords; secrets kept in long-lived view state.
- **STORE-11 Screen capture.** Screenshots, screen recording and app-switcher snapshots of sensitive screens. Usually the integrator's choice. **Report:** only if the SDK claims protection.

## 8. SESSION: logout, user switching and multiple accounts

- **SESSION-01 Wipe on logout and user switch.** Every trace of user A is removed before user B uses the device:
  - database, caches and files;
  - tokens and Keychain items;
  - in-memory state, pending requests, offline queues and drafts;
  - push registration;
  - extension containers.

  **Check:** after logout the in-memory token is cleared, and a request through the old client fails instead of going out with A's token. A logout with no connected user (the connection failed, or the app started offline) still deregisters push and clears data.

  Cross-user exposure on shared devices (families, kiosks, support staff) is a common, high-impact SDK bug.
- **SESSION-02 In-flight work across logout.** Token-provider callbacks, request completions, retry and offline queues, and periodic workers can complete after logout and either:
  - write A's data into B's session; or
  - send B's queued actions with A's token, or A's with B's.

  Look for a session generation or user-ID check before they act, including in retries after a token-expired error that re-read the current token.
- **SESSION-03 Push registration.** Is the device registration removed or moved on logout and user switch? Otherwise B's device receives A's notifications.
- **SESSION-04 Multiple clients and accounts.** Two client instances in one process (multi-account apps, extensions) sharing singletons, caches or database paths keyed by something other than the user.
- **SESSION-05 Extensions and background processes.** Notification, share and widget extensions still holding a token, or data, for a user who has logged out of the main app.

## 9. IPC: platform integration and IPC

- **IPC-01 URL schemes, universal links and intents** registered or recommended by the SDK; routing helpers that open screens from link parameters.
- **IPC-02 Exported components.**
  - Android activities, services, receivers and providers exported by the library manifest, which merges into the host;
  - `PendingIntent` mutability, and implicit intents;
  - `FileProvider` paths and `grantUriPermissions`.
- **IPC-03 Push payloads.** Notification service extensions and FCM handlers parse untrusted fields, may download URLs from them, and may store data in shared containers.
- **IPC-04 Files from other apps.** Share extensions, document pickers, drag and drop, `content://` URIs: untrusted names, types and sizes. The display name another app's provider returns is attacker-chosen; see STORE-03.
- **IPC-05 Web messaging and isolation.**
  - `postMessage` handlers without origin checks, and `postMessage(data, '*')` with sensitive data;
  - iframes without `sandbox`;
  - service workers;
  - cookies without `Secure`/`HttpOnly`/`SameSite`;
  - CORS assumptions;
  - CSP compatibility: an SDK that needs `unsafe-eval` forces integrators to weaken their CSP.
- **IPC-06 Desktop shells.** Electron `nodeIntegration`, `contextIsolation` and `sandbox`; preload bridges; `shell.openExternal` on content URLs; custom protocol handlers.
- **IPC-07 Permissions and device data.**
  - permissions requested only at the point of use;
  - library manifests that add dangerous permissions;
  - camera, microphone, location, contacts or photo data sent anywhere unexpected.
- **IPC-08 Overlays and tapjacking.** Approval and payment buttons that can be clicked through an overlay on Android (`filterTouchesWhenObscured`); clickjacking of web widgets in iframes.

## 10. LOG: logging, errors, telemetry and diagnostics

- **LOG-01 Tokens and secrets in logs.** Auth headers, tokens, API secrets, signed URLs and connect URLs in any log statement, at any level. They usually arrive through:
  - request and response dumps, and cURL renderings;
  - error descriptions;
  - URL logging of WebSocket connects.

  **Check:**
  1. Which level emits each one, and is that level on by default in release?
  2. How visible is that log on the platform: Apple unified-logging public/private, Android logcat, the browser console, server log aggregation?

  **Report:** a token in release logs by default is a vulnerability, typically Medium (local, physical or diagnostics attacker). It's higher if logs leave the device by default, or if the token never expires (AUTH-01).
- **LOG-02 Personal data and content in logs.** Message text, emails, phone numbers, names or locations at default log levels.
- **LOG-03 Release defaults.** The default log level and destinations in release builds; logging on by default; `privacy: .public` on sensitive values; `console.log` not stripped.
- **LOG-04 Log files and viewers.**
  - logs written to disk: where, how protected, how rotated;
  - in-app log viewers, "share logs" and shake-to-debug features;
  - whether release builds can reach them.
- **LOG-05 Errors and exceptions.**
  - error objects, descriptions and stack traces that carry tokens, full request URLs or headers;
  - server error bodies echoed into the UI or logs;
  - exceptions surfaced to integrators, who will log them.
- **LOG-06 Crash reporting and analytics.** Personal data or tokens in crash reports, breadcrumbs, custom keys and analytics events; whether integrators can opt out.
- **LOG-07 Telemetry the SDK sends itself.** Which personal data goes where, whether that's disclosed, and whether it can be turned off. **Report:**
  - undisclosed collection of personal data is a privacy vulnerability;
  - a missing declaration on its own is compliance, which is out of scope.
- **LOG-08 Debug features in release.** Debug menus, environment switchers, network inspectors, test hooks that read launch arguments or environment variables, and remote-config flags that change security behavior in release builds.

## 11. CRYPTO: cryptography and randomness

Find every cryptographic primitive, and every random value with a security purpose. Hashes used as cache keys, checksums against corruption and UUIDs used as message IDs are not security uses.

- **CRYPTO-01 Weak algorithms for security purposes.**
  - MD5 or SHA-1 for signatures, for integrity against attackers, or for passwords;
  - DES, 3DES or RC4;
  - ECB mode;
  - RSA without OAEP or PSS;
  - short keys.
- **CRYPTO-02 Hard-coded keys, IVs and salts.**
  - keys in the binary or the repo;
  - static or reused IVs and nonces with CTR or GCM;
  - encryption without authentication (CBC without a MAC);
  - keys derived from constants or device identifiers.
- **CRYPTO-03 Insecure randomness.** Non-cryptographic generators (`Math.random`, `java.util.Random`, `rand`, `mt_rand`, seeded generators) used for:
  - tokens and nonces;
  - OAuth `state` and PKCE verifiers;
  - temporary file names in shared directories;
  - IDs that act as capabilities.

  These are fine: `SecRandomCopyBytes`, `arc4random` and `UUID` on Apple, `SecureRandom`, `crypto.getRandomValues`, Python `secrets`, Go `crypto/rand`.
- **CRYPTO-04 Password and key derivation.** Passwords or PINs hashed without a slow KDF (PBKDF2 with many iterations, scrypt, Argon2) and a salt; keys derived with a plain hash.
- **CRYPTO-05 Signature and MAC verification.**
  - signatures and HMACs checked over the exact bytes received, not re-serialized JSON;
  - the algorithm pinned, never taken from the token;
  - `exp`, `aud` and `iss` checked wherever the SDK verifies tokens;
  - constant-time comparison;
  - replay windows and nonces honored.
- **CRYPTO-06 Integrity of downloaded code and models.** Updates, plugins, scripts, models and behavior-changing remote config are signature-checked before use, and fetched over TLS.
- **CRYPTO-07 Custom protocols and end-to-end encryption.** If the SDK claims E2EE or runs its own protocol, compare it against what the product promises:
  - who can add devices or keys silently;
  - how users verify keys;
  - forward secrecy;
  - metadata exposure;
  - fallbacks to plaintext.

## 12. CONC: concurrency and state

- **CONC-01 Races on security state.** Data races on auth, session, connection or user state that produce wrong-user requests, or crashes (memory corruption in languages without race safety).
- **CONC-02 Check-then-act.** TOCTOU on files (check if it exists, then write; check, then open) and on permissions.
- **CONC-03 Safety escape hatches.** `@unchecked Sendable`, `nonisolated(unsafe)`, `unsafe` blocks or manual locks around security-relevant state.
- **CONC-04 Reentrancy.** Callbacks into integrator code while holding locks, or in the middle of updating auth or session state.

## 13. NATIVE: memory-unsafe and native code

- **NATIVE-01 Vendored and bundled native libraries.**
  - name, version, upstream and local patches;
  - advisories fixed upstream since that version;
  - whether the vulnerable function is compiled in and reachable with attacker input (DIST-04).
- **NATIVE-02 Manual memory management in safe languages.** `UnsafeMutablePointer`, `withUnsafeBytes`, `sun.misc.Unsafe`, `unsafe` in Go, Rust or C#. At JNI and FFI boundaries: null, lifetimes, UTF-8, and panics crossing FFI.
- **NATIVE-03 Classic C sinks.**
  - `memcpy`, `strcpy`, `sprintf`;
  - length arithmetic, and integer overflow in allocation sizes;
  - use-after-free in callbacks;
  - format strings.
- **NATIVE-04 Symbol collisions.** A vendored library with unprefixed symbols linked next to the host's own copy, where the wrong version wins.
- **NATIVE-05 Dynamic loading.** Libraries loaded from writable paths, search-order hijacking on desktop, code loaded from downloaded files.

---

Continue with Sections 14-18 and the Coverage Ledger in [`checklist-supply-and-ledger.md`](checklist-supply-and-ledger.md).
