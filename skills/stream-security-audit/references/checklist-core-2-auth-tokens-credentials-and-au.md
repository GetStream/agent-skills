# checklist-core - 2. AUTH: tokens, credentials and authentication

Part of [`checklist-core.md`](checklist-core.md).

## 2. AUTH: tokens, credentials and authentication

- **AUTH-01 Non-expiring and long-lived tokens.** Look for:
  - JWTs without `exp`, or with lifetimes of months or years, in samples, docs, fixtures, test-support products and CI;
  - token helpers (dev tokens, server-SDK `createToken`) whose expiry is optional or off by default;
  - a connect API that accepts a static token only when it never expires, while expiring tokens need a refresh callback. That makes "static, non-expiring" the easy path that quick starts teach.

  **Check:**
  - recon's JWT notes: claims and `exp`, never the signature;
  - the defaults of every token helper;
  - what the quick-start docs and samples pass to connect.

  **Report:**
  - a non-expiring credential that ships, is the default, or is what samples teach for production: a vulnerability, rated by what the token grants and who can get it;
  - an SDK that merely *allows* non-expiring tokens: hardening.

  Either way, a non-expiring token turns every token leak (LOG-01, AUTH-05, AUTH-07, STORE-06) into permanent access. Say so in those findings.
- **AUTH-02 Expiry and refresh.**
  - Is there a refresh path: a token provider, or a refresh token?
  - What happens when refresh fails? Does the client keep the stale token, fall back to a cached or another user's token, or silently go anonymous?
  - Are refresh tokens stored with the same care as access tokens?
  - Does the client act on `exp`, or only on 401s?

  **Report:** using a stale credential, or another user's, is a vulnerability (see SESSION-02). Retry loops with no attacker are reliability problems, not findings.
- **AUTH-03 Development, guest and unsigned token modes.** Dev tokens, `alg: none`, fixed or empty signatures, "auth disabled" switches, anonymous or guest modes. **Check:**
  - Is the mode clearly named and opt-in?
  - Does a production backend reject it by default (documented, or server source in scope)?
  - Do samples use it the way integrators will copy it?

  **Report:**
  - a dev mode that works against production by default, or that samples present as the normal path, is a vulnerability: anyone can impersonate any user;
  - a clearly labelled helper that production rejects is Clean.
- **AUTH-04 Client-side token minting.** Any signing of auth tokens in client code, samples or test-support products; a secret must then ship. Report it here and under SECRET-01 or SECRET-03.
- **AUTH-05 Tokens in URLs.** Look in:
  - query strings of REST and WebSocket connect URLs;
  - signed media URLs and redirect URLs.

  From there tokens reach:
  - server, proxy and CDN logs;
  - analytics, crash reports and `Referer` headers;
  - browser history;
  - the SDK's own request logging.

  **Check:** build the connect URL and every request URL, then find every log, error and callback that includes them. **Report:**
  - a session token in a URL that gets logged or sent to a third party: a vulnerability (pair with LOG-01);
  - a token in the query of a TLS WebSocket connect to the vendor's own host: common practice, hardening at most, unless it is logged.
- **AUTH-06 Credentials sent to the wrong host.** Look for:
  - a shared HTTP client, interceptor or cookie store that attaches auth to URLs taken from content: attachments, images, previews, avatars, model-provided URLs;
  - redirects across hosts;
  - configurable base URLs;
  - integrator hooks that add headers (a CDN or image-headers provider) that the SDK calls for every content URL, so the app's own credentials reach hosts a peer chose. Check whether the hook receives the URL, and whether the docs tell integrators to check the host.

  **Check:** trace every request path that takes a URL from content or configuration, and list the headers it sends. Verify redirect behavior with a local redirect server, not from documentation. **Report:** a token sent to a host a peer chose is High-shaped.
- **AUTH-07 Token storage.**
  - Plain preferences, files, databases or web storage, vs secure storage.
  - Keychain accessibility class, and iCloud Keychain sync.
  - Inclusion in device backups.
  - Copies kept after logout.
  - Tokens in extension or app-group containers.

  **Report:** rate by attacker (physical, backup, local app): usually Low to Medium. Medium to High when a long-lived token lands where other apps or backups can read it.
- **AUTH-08 Tokens exposed through the API surface.** Look for:
  - public getters for the raw token;
  - tokens in delegate, callback and event payloads;
  - `description`/`debugDescription`/`toString`/`__repr__`/`inspect` of tokens, clients, configs, requests and errors;
  - `Codable`/`Serializable` encoding of objects that hold a token;
  - request objects handed to integrator interceptors and analytics hooks.

  **Report:**
  - a vulnerability when a default path sends the token somewhere persistent or third-party (logs, crash reports, analytics);
  - otherwise hardening: redact it in descriptions.
- **AUTH-09 Token and user binding.**
  - Does the client check that the token's subject is the user it connects as?
  - Can user A's token be in use while local state says user B (mixed caches)?
  - What happens when a guest upgrades to a user?

  **Report:** when it leads to cross-user data (see SESSION).
- **AUTH-10 Revocation on logout.** Does logout call the product's revoke or invalidate endpoint (if one exists), or only drop the token locally? With non-expiring tokens, a leaked token then stays valid forever. **Report:** usually hardening. Mention it in token-leak findings.
- **AUTH-11 Unverified token contents used for decisions.** Reading roles, permissions or user IDs from an unverified JWT payload to decide what the user may do. Using them for display is fine.
- **AUTH-12 OAuth, SSO and login flows** (if the SDK runs one):
  - system browser (`ASWebAuthenticationSession`, Custom Tabs) vs an embedded web view, which enables credential phishing and cookie access;
  - PKCE, `state`, exact redirect-URI matching, no implicit flow;
  - no client secret in the app;
  - no codes or tokens in logged URLs or fragments.
- **AUTH-13 Local authentication gates.** For biometric or passcode "app lock" features:
  - a boolean check, bypassable on a compromised device, vs a key released by secure hardware (Keychain access control, `BiometricPrompt` with a `CryptoObject`);
  - the fallback paths.

  **Report:** only against what the SDK claims.
- **AUTH-14 End-user passwords and one-time codes** (if the SDK handles them):
  - never logged, stored, kept in long-lived state, or sent anywhere but the auth endpoint;
  - secure text entry;
  - OTP autofill hints.
- **AUTH-15 What the public key alone allows.** Find out from the docs or the owner what the client-shipped API key permits without a user token: anonymous access, user creation, reading public data. A public key that allows privileged operations is a secret in disguise. That's a server-configuration issue: an open question unless it's confirmed.

## 3. TLS: transport security

- **TLS-01 Cleartext allowed.** Look for:
  - `http://` or `ws://` defaults and fallbacks;
  - configurable hosts that silently accept cleartext;
  - ATS or network-security-config exceptions in the SDK's own manifests (on Android, they merge into the host app) and in samples.
- **TLS-02 Certificate validation disabled or weakened.** Look for:
  - trust-all managers, and hostname verifiers that return true;
  - custom trust evaluation that ignores the result;
  - `verify=False`, `InsecureSkipVerify`, `rejectUnauthorized: false`;
  - debug switches that disable validation and can be on in release;
  - user-installed CAs trusted in release builds (Android).
- **TLS-03 Pinning.** If present: does it fail open on error, can configuration turn it off, are there backup pins, does it expire? A missing pin isn't a vulnerability; at most it's hardening for high-value SDKs.
- **TLS-04 Redirects.** HTTPS-to-HTTP downgrades, and credentials or custom auth headers carried to another host (see AUTH-06). Platform defaults differ by OS version and by header, so verify with a local redirect server.
- **TLS-05 WebSockets and long-lived connections.**
  - `wss` only, with the same trust rules as HTTP;
  - tokens in the connect URL (AUTH-05);
  - frame and message size limits (INPUT-05).
- **TLS-06 Secondary channels.** Each of these is its own transport to check:
  - uploads, CDN and link previews;
  - GIF providers and model endpoints;
  - analytics and crash reporting;
  - push providers and remote config.
- **TLS-07 Interception hooks.** Public interceptors, custom session or client injection and proxy settings are fine as API. Check that the docs don't suggest logging bodies, or disabling trust, in production.
- **TLS-08 Protocol versions and ciphers.** Explicitly enabled TLS 1.0 or 1.1, weak cipher lists, flags that accept expired or invalid certificates.

## 4. INPUT: parsing untrusted data

Data from the server or from other users must never crash, hang or corrupt the client. In a collaborative product, a payload that crashes the client is a remote denial of service against everyone who receives it. It is often persistent too: the payload is re-delivered, or re-read from the local cache, on every launch.

- **INPUT-01 Trapping operations on decoded data.** Look for:
  - force unwraps, forced casts, `try!`, `!!`, unchecked indexing;
  - `fatalError`/`precondition`/`require`/`check` running in release on payload data;
  - dictionary initializers given duplicate keys;
  - ranges whose lower bound exceeds the upper.
- **INPUT-02 Numeric conversions and arithmetic.**
  - floating-point to integer conversions that trap on NaN, infinity or out-of-range values (Swift `Int(Double)`);
  - checked arithmetic that traps on overflow, and `Math.toIntExact`;
  - C casts (undefined behavior);
  - sizes from payloads used in allocations.
- **INPUT-03 Date and time conversions.** Dates converted to integer nanoseconds or microseconds overflow for far-future or far-past values: 64-bit nanoseconds end in 2262. Look for user-settable timestamps (expiry; pin, mute or ban until; scheduled sends; reminders) flowing into custom date parsers.
- **INPUT-04 Recursion depth.** Recursive decoders, renderers and evaluators with no depth limit on nested input (JSON, Markdown, expression trees, UI component trees). Secondary threads often have small stacks (512 KiB on Apple GCD threads). A generic "any JSON" type that recurses once per level can overflow at a few hundred levels, below the platform parser's own limit. Free-form custom-data fields are the usual vector. A depth or size limit that throws can be a denial of service of its own: when one over-deep field fails the decode of a whole list response (a channel list, query results), one peer's content hides the list from every member. Check that the limit drops the field or the item, not the response.
- **INPUT-05 Resource budgets.** Huge strings and arrays, quadratic algorithms on attacker-sized input, unbounded caches. Check every axis:
  - total bytes downloaded or buffered;
  - decoded dimensions;
  - node and component count;
  - recursion depth;
  - concurrency;
  - CPU or time per render, including repeated work on every streaming update;
  - cache growth.

  Read the caps that exist before calling something unbounded. "Each download is capped, but nothing limits how many run at once" is a narrower finding.
- **INPUT-06 Decompression and archives.** Gzip, zip and image bombs; zip slip (entry names with `..` or absolute paths).
- **INPUT-07 Regular expressions.** Patterns built from input, and catastrophic backtracking on content: mentions, links, emoji, Markdown. Inline-syntax regexes tried at every position of the text (a `matchAsPrefix` loop, or a sticky regex with no literal start character to skip ahead to) are quadratic even without nested quantifiers.
- **INPUT-08 Unsafe deserialization.** Native object formats used on data that crosses a trust boundary:
  - Apple: `NSKeyedUnarchiver` without secure coding;
  - Java: `ObjectInputStream`, Jackson default typing;
  - Python: `pickle`, `yaml.load`;
  - Ruby: `Marshal.load`;
  - .NET: `BinaryFormatter`, Newtonsoft `TypeNameHandling`;
  - PHP: `unserialize`.
- **INPUT-09 XML.** External entities or DTD processing enabled (XXE); entity-expansion bombs.
- **INPUT-10 Injection into interpreters.**
  - format strings: `String(format:)`, `printf`, `NSLog(var)`;
  - SQL and predicates built by interpolation: `NSPredicate(format:)`, `rawQuery`. Local query injection is usually low impact, but can expose other locally cached data;
  - `NSExpression(format:)`, which can call methods;
  - shell commands;
  - CR/LF in header values;
  - unescaped path segments in API URLs (see LINK-04).
- **INPUT-11 Type confusion and object pollution.**
  - loosely typed payloads (string vs number vs object) that reach a crash path or a security decision;
  - JavaScript prototype pollution through deep-merge or set-by-path of payload JSON (`__proto__`);
  - server payload fields that overwrite local-only state (mass assignment), including free-form custom data (`extraData`, custom fields) flattened into the same map as local-only fields when it is saved to the database and read back, so a peer key named like a local field replaces it;
  - unchecked generic casts on type-erased values (`as T` on `Any`, `dynamic` or `Map<String, Any>`, Kotlin unchecked casts) that throw, or fail later, when a peer sends another type.
- **INPUT-12 Unicode.**
  - bidi overrides and zero-width characters in names and file names shown as trusted metadata;
  - normalization or case-folding differences between a check and a use (mention resolution, allowlists, file names);
  - homoglyph display names (see RENDER-05).
- **INPUT-13 Bad payloads persisted locally.** Is a bad payload stored in the local database or cache and decoded again at launch, before the user can do anything? That makes a crash loop that lasts until reinstall. Check the startup path.

## 5. RENDER: rendering untrusted content

- **RENDER-01 Script execution.**
  - web views showing content: JavaScript enabled, file access, universal access from file URLs, JS bridges that content can reach;
  - `innerHTML` and its equivalents;
  - HTML attachments previewed in a web view;
  - `NSAttributedString` HTML import.
- **RENDER-02 Markdown and rich text.** Is raw HTML enabled? Is output sanitized by a maintained sanitizer with a strict config, not a homemade regex? Do custom renderers build HTML strings? Check `javascript:` and `data:` link destinations under LINK-01.
- **RENDER-03 SVG and active formats.** Inline SVG with scripts or external references; PDFs or HTML opened in-process.
- **RENDER-04 Remote resources loaded automatically.** Images, link previews, avatars, video thumbnails and map snapshots from arbitrary URLs leak the viewer's IP, user agent and read time to whoever controls the URL (a tracking pixel). Client-side link-preview fetching leaks the same way, and on desktop it can reach internal hosts. It's worse with model output (AI-03). **Report:** a Low or Medium privacy leak when URLs a peer chose load on render with no proxy. Note it if the product promises otherwise.
- **RENDER-05 Spoofing.**
  - fake system or admin messages;
  - display names, avatars or mentions that imitate another user;
  - content that imitates SDK chrome: buttons, approval dialogs, "verified" badges;
  - bidi tricks in file names (`invoice<U+202E>fdp.exe`, shown as `invoiceexe.pdf`).

  Link text that differs from its destination is ordinary Markdown and HTML behavior, and IDN homographs are an ecosystem-wide display problem. Both are hardening at most, unless the SDK presents the text as verified or hides the destination where users expect to see it.
- **RENDER-06 Renderer complexity.** Markdown renderers, syntax highlighters and layout code are often recursive or super-linear. Probe with short pathological inputs:
  - one very long token or whitespace run in a code block;
  - a few hundred nested quotes;
  - 15 to 20 nested lists;
  - a GFM table with a wide header and many one-cell rows: rows are padded to the header width, so the cell count grows with header width times rows;
  - the same inputs with `\r` and `\r\n` line separators.

  Send the probes through the SDK's own text pre-processing (newline rewriting, mention or link wrapping) as well as the raw renderer: pre-processing can neutralize a payload or let another one through, and a raw-renderer probe can overstate or miss the real cost.

  On the UI thread, these become a persistent crash or freeze of the screen that shows them.
- **RENDER-07 Media decoding.** Bundled third-party decoders (GIF, WebP, APNG, video); huge dimensions or frame counts that exhaust memory; missing downsampling.
- **RENDER-08 Custom content types.** Every custom attachment, poll, location, contact card, sticker or embed has its own parser and renderer: apply INPUT and RENDER to each. Location shares and map previews also send coordinates to third parties.
- **RENDER-09 Notification content.** Message content shown in local or push notifications and on the lock screen: the SDK's default vs what the product promises.

## 6. LINK: links, URLs and navigation

- **LINK-01 Scheme allowlists.** Before opening any URL from content or model output:
  - allow `http`, `https` and `mailto` (and `tel`, with confirmation);
  - block `javascript:`, `data:`, `file:`, `content:`, `intent:` and app-specific schemes.

  **Report:**
  - opening a non-web URL without a user gesture, or from a control whose appearance hides the destination: a vulnerability;
  - after a deliberate tap on a visible link: a conditional vulnerability at most, usually Low. The impact depends on the host's own handlers. Recommend a web-only default, and rate higher only with a concrete sensitive action in a realistic host.
- **LINK-02 Deep links into the host app.** Content or model output that opens the host's own URL scheme or universal links can drive in-app actions: one-tap actions, OAuth callbacks, payments. A safe default is "web links only; the integrator can widen it".
- **LINK-03 Hidden destinations.** Buttons, cards or generated UI that open URLs without showing them.
- **LINK-04 URL construction.**
  - untrusted path segments concatenated into API URLs (`../admin`);
  - unescaped query components;
  - protocol-relative `//attacker.com` treated as a relative URL;
  - base-URL overrides taken from content.
- **LINK-05 Parser differentials.** A URL validated with one parser and opened with another; checks on a string prefix; tricks with percent-encoding and Unicode.
- **LINK-06 Where links open.** The system browser, `SFSafariViewController` or Custom Tabs, vs an in-app web view without browser protections (phishing; no address bar). `target="_blank"` without `rel="noopener"` is minor in modern browsers.
- **LINK-07 Data detectors.** Automatic linking of phone numbers, addresses and dates in peer content gives one tap to call or open maps. That's fine as a visible link; note it if it dials without confirmation.
- **LINK-08 Open redirects.** SDK-hosted pages or server-SDK helpers that redirect to a URL taken from a parameter.

---

Continue with Sections 7-18 and the Coverage Ledger in [`checklist-extended.md`](checklist-extended.md).
