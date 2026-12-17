# Recon search patterns

The searches that [`recon.md`](recon.md) runs. Each entry has catalog IDs, what it finds, and an extended regular expression. Every pattern works unchanged in ripgrep (`rg`), `git grep -E` and `grep -E`; the search tools of Claude Code and Cursor use ripgrep.

Run each pattern with your own search tool, over the scope its entry names (scopes are defined in recon.md). An entry marked **file names** uses the all-files scope, so tests, fixtures and lock files count; any other entry that names no scope uses the lead scope. Patterns are case-sensitive unless the entry says otherwise. A hit is a lead, not a finding: read the code before reporting anything.

Some entries have a second pattern:

- "Drop hits that match": match it against the whole output line, `path:line:text`. It is case-sensitive, even when the entry is not.
- "lines that also match": match it against the text of the line, not against its path.

Your agent's search tool takes a pattern as it is written here. On a command line:

- pass the pattern after `-e`: one pattern starts with a dash, which the tool would read as an option;
- put it in single quotes, and write each `'` inside it as `'\''`. Several patterns contain both `'` and `"`. Nothing else needs escaping;
- or don't retype it: read its line from this file into a variable, `P=$(sed -n '<line number>p' recon-patterns.md)`, and pass `-e "$P"`.

## 1. Inventory

Entries marked **file names** match the list of the repository's files (`git -c core.quotePath=false ls-files`), not their contents.

**[DIST-01] Manifests** (file names)
```text
(^|/)(Package\.swift|Podfile|[^/]+\.podspec|Cartfile|build\.gradle(\.kts)?|settings\.gradle(\.kts)?|libs\.versions\.toml|gradle-wrapper\.properties|package\.json|pubspec\.yaml|go\.mod|requirements[^/]*\.txt|pyproject\.toml|Pipfile|setup\.py|setup\.cfg|Gemfile|[^/]+\.gemspec|[^/]+\.csproj|packages\.config|Directory\.Packages\.props|Cargo\.toml|composer\.json|CMakeLists\.txt|vcpkg\.json|conanfile\.(txt|py))$
```

**[DIST-03, SUPPLY-01] Resolution and lock files** (file names; also list the gitignored ones, see recon.md)
```text
(^|/)(Package\.resolved|Podfile\.lock|Cartfile\.resolved|package-lock\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lockb?|pubspec\.lock|go\.sum|poetry\.lock|Pipfile\.lock|uv\.lock|Gemfile\.lock|Cargo\.lock|composer\.lock|packages\.lock\.json|gradle\.lockfile)$
```

**[NATIVE-01, SUPPLY-03] Licence files below the repository root** (file names, case-insensitive). Their folders hold vendored code, or the repository's own packages in a monorepo.
```text
/(LICEN[CS]E|COPYING)(\.[a-z]+)?$
```

**[NATIVE-01, SUPPLY-03] Folders named for vendored code** (file names, case-insensitive). List each folder once, with the folder below it.
```text
(^|/)(vendor|vendored|third[_-]?party|external|extern|deps)/
```

**[NATIVE-01, SUPPLY-03] Third-party licence headers in source files.** Lead scope; list the files only, leave out `LICENSE`, `COPYING` and `NOTICE` files, and count the hits per directory two or three levels deep: a directory full of foreign headers is vendored code.
```text
Permission is hereby granted, free of charge|Licensed under the Apache License|SPDX-License-Identifier|Redistribution and use in source and binary forms|GNU (Lesser )?General Public License
```

**[NATIVE-01, SUPPLY-03] Vendoring mentioned in docs and build files.** Case-insensitive; only `*.md`, `*.txt`, `*.mk` and `Makefile`, without changelogs.
```text
vendor(ed|ing)|third[- ]party|do not edit|update_[a-z]+ version
```

**[SUPPLY-12] Binary artifacts and binary dependencies** (file names, case-insensitive)
```text
\.(xcframework|framework|a|so|dylib|dll|jar|aar|wasm|node|bundle)(/|$)
```

**[SUPPLY-12] Prebuilt binaries declared in manifests.** All files; keep hits in `Package.swift`, `*.podspec`, `build.gradle(.kts)`, `package.json` and `CMakeLists.txt`.
```text
\.binaryTarget\(|vendored_frameworks|vendored_libraries|prebuilt|\.xcframework
```

**[SUPPLY-04] Build plugins, codegen and install-time scripts.** All files; keep hits in `Package.swift`, `*.podspec`, `package.json`, `setup.py`, `pyproject.toml` and `build.gradle(.kts)`. Also list any `build.rs`, `buildSrc/` and `binding.gyp`.
```text
\.plugin\(|\.buildTool\(|\.prebuildCommand\(|script_phases|prepare_command|"(pre|post)?install"[[:space:]]*:|"prepare"[[:space:]]*:|"prepublish(Only)?"[[:space:]]*:|cmdclass|build_ext
```

**CI, release and security docs** (file names)
```text
^(\.github/workflows/|\.github/actions/|\.gitlab-ci\.yml|\.circleci/|bitrise\.yml|codemagic\.yaml|azure-pipelines\.yml|Jenkinsfile|\.buildkite/|fastlane/(Fastfile|Appfile|Matchfile|Pluginfile|Gemfile)|\.travis\.yml|SECURITY\.md|\.github/SECURITY\.md|\.github/dependabot\.ya?ml|renovate\.json5?|\.renovaterc|lefthook\.yml|\.pre-commit-config\.yaml|Makefile|Dangerfile)
```

**[SECRET-01..06, SUPPLY-12] Sensitive or binary files committed** (file names, case-insensitive)
```text
\.(p12|p8|pem|key|jks|keystore|pfx|cer|der|mobileprovision|provisionprofile|env|ipa|apk|aab|xcarchive|jar|aar|so|dylib|a|dll|exe|zip|tgz|tar\.gz|7z)$|(^|/)(google-services\.json|GoogleService-Info\.plist|credentials\.json|service[-_]account[^/]*\.json|\.env(\.[a-z]+)?|\.npmrc|\.pypirc|id_rsa|id_ed25519)$
```

**[SECRET-09] Agent instructions, skills and local-environment files** (file names). In a public repository, read each of them in full.
```text
(^|/)(AGENTS\.md|CLAUDE\.md|GEMINI\.md|\.cursorrules|copilot-instructions\.md|SKILL\.md)$|(^|/)\.(claude|cursor|windsurf|codex)/|\.mdc$|(^|/)(docker-compose[^/]*|compose)\.ya?ml$|(^|/)\.devcontainer/
```

## 2. Pattern leads

### Secrets

All files, tests, source maps and project files included. Run these patterns whether or not a secret scanner is installed (see recon.md). Never copy a matched value: write its first four characters, its length and where it is.

**[SECRET-01..06] private keys** (all files)
```text
-----BEGIN ([A-Z]+ )?PRIVATE KEY-----
```
**[SECRET-01..06] cloud, provider, CI and registry tokens; webhook URLs** (all files)
```text
AKIA[0-9A-Z]{16}|ASIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{35}|xox[abposr]-[0-9A-Za-z-]{10,}|gh[pousr]_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{40,}|glpat-[A-Za-z0-9_-]{20,}|sk_live_[0-9A-Za-z]{16,}|rk_live_[0-9A-Za-z]{16,}|sk_test_[0-9A-Za-z]{16,}|sk-ant-[A-Za-z0-9_-]{20,}|sk-(proj-)?[A-Za-z0-9_-]{32,}|hf_[A-Za-z0-9]{34}|npm_[A-Za-z0-9]{36}|pypi-AgE[A-Za-z0-9_-]{50,}|SG\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{43}|AAAA[A-Za-z0-9_-]{7}:[A-Za-z0-9_-]{100,}|GOCSPX-[A-Za-z0-9_-]{28}|shpat_[a-fA-F0-9]{32}|hooks\.slack\.com/services/T[A-Z0-9]+/B[A-Z0-9]+/[A-Za-z0-9]+|discord(app)?\.com/api/webhooks/[0-9]+/[A-Za-z0-9_-]+
```
**[SECRET-01..06] credentials embedded in URLs (scheme://user:password@host)** (all files)
```text
[a-z][a-z0-9+.-]*://[^/[:space:]:@"'$\\(){}]+:[^/[:space:]:@"'$\\(){}]{3,}@
```
Drop hits that match:
```text
://(user|username|USER|USERNAME|name):(pass|password|PASSWORD|secret)@
```
**[SECRET-06] registry and machine credentials in config files** (all files)
```text
_authToken|_auth[[:space:]]*=|_password[[:space:]]*=|^machine[[:space:]]+[^[:space:]]+[[:space:]]+(login|password)
```
**[SECRET-01, SECRET-03, SECRET-07] secret-looking assignments** (all files; case-insensitive)
```text
(api[_-]?secret|client[_-]?secret|secret[_-]?key|private[_-]?key|signing[_-]?key|password|passwd)["']?[[:space:]]*[:=][[:space:]]*["'][^"'[:space:]]{8,}["']
```
Drop hits that match:
```text
placeholder|YOUR_|<[a-z_]+>|example|dummy|changeme|xxxx|\*\*\*\*
```
**[SECRET-03, AUTH-01] JWT locations** (all files; leave the signature out of the output and decode the claims as recon.md describes)
```text
eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}
```

### Tokens and authentication

**[AUTH-01, AUTH-02] expiry and refresh handling**
```text
expiresIn|expires_in|expiresAt|expires_at|expiration|isExpired|tokenExpired|TOKEN_EXPIRED|noExpir|neverExpir|refreshToken|refresh_token|tokenProvider|token_provider|tokenRefresh
```
**[AUTH-03, AUTH-04] dev, guest and unsigned tokens; client-side token minting**
```text
devToken|dev_token|developmentToken|\.development\(|guestToken|guest_token|anonymousUser|"alg"[[:space:]]*:[[:space:]]*"none"|jwt\.(encode|sign)|JWT\.create|Jwts\.builder|SignJWT|createToken\(|generateToken\(|HS256|HMAC<SHA256>
```
**[AUTH-05, AUTH-06, AUTH-08] auth headers and token handling** (case-insensitive)
```text
Authorization|Bearer |x-api-key|auth[_-]?type|access[_-]?token|refresh[_-]?token|tokenProvider|token_provider
```
**[AUTH-05] tokens and keys in URL query strings** (case-insensitive)
```text
[?&"'](token|access_token|auth|authorization|api_key|apikey|key|signature|sig|password)=|URLQueryItem\(name: *"(token|access_token|auth|authorization|api_key|apikey|signature|password)"|appendQueryParameter\("(token|access_token|auth|authorization|api_key|apikey|signature|password)"|searchParams\.(set|append)\(["'](token|access_token|auth|authorization|api_key|apikey|signature|password)
```

**[AUTH-08, LOG-05] Files that define a description, `toString` or `repr` and also handle tokens or secrets** (check the redaction). Lead scope: list the files that match the first pattern, then keep those that also match the second, case-insensitive.
```text
var (debugD|d)escription|override fun toString|toString\(\)[[:space:]]*(\{|=)|def __(repr|str)__|inspect\.custom|CustomReflectable|customMirror
```
```text
token|secret|authorization|password|bearer|credential
```

**[AUTH-08] value types holding credentials (generated descriptions print every field: data class, record, struct, case class)**
```text
(data class|record|struct|case class)[[:space:]]+[A-Za-z]*(Token|Credential|Secret|Password|Session|Auth)[A-Za-z]*[[:space:](<:{]
```
**[AUTH-07, STORE-07] tokens or secrets in plain storage** (case-insensitive)
```text
(UserDefaults|NSUserDefaults|SharedPreferences|localStorage|sessionStorage|AsyncStorage|PlayerPrefs|MMKV|shared_preferences|document\.cookie)[^;]*(token|secret|password|credential|session)
```
**[AUTH-12] login flows (OAuth, SSO)** (case-insensitive)
```text
ASWebAuthenticationSession|SFAuthenticationSession|AppAuth|OIDAuthorization|code_challenge|code_verifier|redirect_uri|response_type=token|authorization_code|client_secret|oauth
```
**[AUTH-13, AUTH-14, STORE-10] local authentication, passwords and secret input fields**
```text
LAContext|evaluatePolicy|kSecAccessControl|SecAccessControlCreateWithFlags|BiometricPrompt|FingerprintManager|CryptoObject|isSecureTextEntry|SecureField|textContentType|oneTimeCode|autocorrectionType|TYPE_TEXT_VARIATION_PASSWORD|textPassword|autocomplete="(current-password|new-password|one-time-code)"|type="password"
```
**[AUTH-11, CRYPTO-05] signature / token verification**
```text
compare_digest|timingSafeEqual|secure_compare|hash_equals|hmac\.Equal|FixedTimeEquals|MessageDigest\.isEqual|HMAC|hmac|jwt\.(decode|verify)|algorithms?[[:space:]]*[:=]|SecKeyVerifySignature|Signature\.getInstance|verifySignature
```

### Transport

**[TLS-01] cleartext http:// URLs (benign hosts filtered)**
```text
http://[A-Za-z0-9]
```
Drop hits that match:
```text
http://(localhost|127\.0\.0\.1|0\.0\.0\.0|10\.0\.2\.2|\[::1\]|www\.w3\.org|schemas\.|www\.apple\.com/DTDs|xmlns|example\.(com|org)|ns\.adobe\.com|purl\.org|json-schema\.org|opensource\.org|www\.apache\.org/licenses)
```
**[TLS-01, TLS-05] ws:// URLs**
```text
ws://[A-Za-z0-9]
```
Drop hits that match:
```text
ws://(localhost|127\.0\.0\.1|0\.0\.0\.0|10\.0\.2\.2)
```
**[TLS-01] cleartext / ATS exceptions (incl. project files)** (all files)
```text
NSAllowsArbitraryLoads|NSExceptionAllowsInsecureHTTPLoads|NSAllowsLocalNetworking|cleartextTrafficPermitted="true"|usesCleartextTraffic="true"
```
**[TLS-02, TLS-03, TLS-08] TLS validation overrides, custom trust, pinning, protocol versions**
```text
InsecureSkipVerify|verify[[:space:]]*=[[:space:]]*False|rejectUnauthorized[[:space:]]*:[[:space:]]*false|NODE_TLS_REJECT_UNAUTHORIZED|badCertificateCallback|ALLOW_ALL_HOSTNAME_VERIFIER|X509TrustManager|HostnameVerifier|checkServerTrusted|URLCredential\(trust|didReceive challenge|SecTrustEvaluate|ServerCertificateValidationCallback|CURLOPT_SSL_VERIFY(PEER|HOST)|VERIFY_NONE|trustAllCerts|onReceivedSslError|CertificatePinner|pinnedCertificates|publicKeyHash|tlsMinimumSupportedProtocol|minimumTLSVersion|TLSv1(\.1)?["']|\.tlsProtocol1[01]?[^0-9]
```
**[TLS-04, AUTH-06] redirect and cookie handling**
```text
willPerformHTTPRedirection|followRedirects|followSslRedirects|redirect:[[:space:]]*["']?(follow|manual)|allow_redirects|CheckRedirect|HTTPCookieStorage|CookieManager|cookieJar|withCredentials|credentials:[[:space:]]*["']include
```

### Storage

**[STORE-01, AUTH-07] preferences / web storage / game prefs**
```text
UserDefaults|NSUserDefaults|SharedPreferences|localStorage\.|sessionStorage\.|AsyncStorage|PlayerPrefs|document\.cookie|MMKV
```
**[STORE-01, STORE-07, AUTH-07] secure storage, protection classes, backup exclusion**
```text
kSecAttrAccessible[A-Za-z]*|kSecAttrSynchronizable|FileProtectionType|NSFileProtection[A-Za-z]*|NSPersistentStoreFileProtectionKey|completeFileProtection|isExcludedFromBackup|EncryptedSharedPreferences|AndroidKeyStore|MasterKey|flutter_secure_storage|Keychain|SecItemAdd
```
**[STORE-02, STORE-07] shared containers / external storage / backup flags**
```text
containerURL\(forSecurityApplicationGroupIdentifier|suiteName:|getExternalStorage|getExternalFilesDir|Environment\.getExternalStorageDirectory|MODE_WORLD_(READ|WRIT)ABLE|allowBackup|fullBackupContent|dataExtractionRules
```
**[STORE-03, INPUT-06] file write sinks and archive extraction**
```text
write\(to:|createFile\(atPath|moveItem\(|copyItem\(|removeItem\(|FileOutputStream|Files\.write|fs\.writeFile|writeFileSync|os\.WriteFile|ZipInputStream|ZipFile|extractall|SSZipArchive|ZIPFoundation|unzipItem|Archive\(|saveTo\(|writeAsBytes|writeAsString
```
**[STORE-03] file copies and path resolution (check what the name or relative part comes from)**
```text
\.copy\(|copyTo\(|\.resolve\(
```
Drop hits that match:
```text
^[^:]*\.kts?:[0-9]+:.*\.copy\(|Promise\.resolve\(
```
**[STORE-03] file names derived from content (check containment)**
```text
lastPathComponent|standardizedFileURL|appendingPathComponent\([a-z]|fileURLWithPath:[^)]*relativeTo|path\.join\([^)]*(name|title|filename)|File\([a-zA-Z]+, *[a-z]+\.(name|title|fileName)|os\.path\.join\([^)]*(name|filename)|filepath\.Join\([^)]*(name|Name)
```
**[STORE-04, STORE-08] temp, cache and download locations; quarantine**
```text
temporaryDirectory|NSTemporaryDirectory|cachesDirectory|getCacheDir|createTempFile|mkstemp|mktemp|tmpfile|os\.tmpdir|tempfile\.|downloadsDirectory|quarantine|LSQuarantine|Zone\.Identifier
```
**[STORE-05] HTTP and media caches**
```text
URLCache|urlCache|requestCachePolicy|okhttp3\.Cache|HttpResponseCache|Cache-Control|diskCache|DiskCache|caches\.open|ImageCache|imageCache
```
**[STORE-06] clipboard**
```text
UIPasteboard|NSPasteboard|ClipboardManager|setPrimaryClip|ClipData|navigator\.clipboard|Clipboard\.(setData|getData|setString)|clipboard\.(writeText|readText)
```
**[STORE-11, IPC-08] screen capture and overlays**
```text
FLAG_SECURE|filterTouchesWhenObscured|isCaptured|capturedDidChange|userDidTakeScreenshotNotification|privacySensitive
```

### Session lifecycle

**[SESSION-01, SESSION-02, AUTH-10] logout, user switch and cleanup paths** (case-insensitive)
```text
logout|logOut|signOut|disconnectUser|clearCache|clearAll|deleteAll|removeAll\(|resetState|revoke|invalidateToken|(^|[^a-z])wipe
```
**[SESSION-03, IPC-03] push registration and push payloads**
```text
registerForRemoteNotifications|didRegisterForRemoteNotifications|deviceToken|addDevice|removeDevice|FirebaseMessaging|onNewToken|UNNotificationServiceExtension|onMessageReceived|PushProvider
```

### Links, navigation, deep links

**[LINK-01..03] URL opening**
```text
UIApplication\.shared\.open|NSWorkspace\.shared\.open|openURL|OpenURLAction|Intent\.ACTION_VIEW|startActivity\(|launchUrl|canLaunchUrl|Linking\.openURL|window\.open\(|shell\.openExternal|location\.href[[:space:]]*=|location\.assign|SFSafariViewController|CustomTabsIntent
```
**[LINK-06, LINK-07] in-app browsers, target=_blank, data detectors**
```text
SFSafariViewController|CustomTabsIntent|target=["']_blank|window\.opener|noopener|dataDetectorTypes|autoLink|Linkify|NSDataDetector
```
**[IPC-01, IPC-02, IPC-05] deep link / IPC entry points**
```text
CFBundleURLSchemes|applinks:|onOpenURL|open url: URL|continue userActivity|exported="true"|<intent-filter|android:scheme|PendingIntent\.get|FLAG_MUTABLE|grantUriPermissions|<provider|registerReceiver|addEventListener\(["']message|onmessage[[:space:]]*=
```

### Web content and script execution

**[RENDER-01..03, IPC-05, IPC-06] web views, HTML injection, eval**
```text
WKWebView|UIWebView|loadHTMLString|loadFileURL|evaluateJavaScript|WKScriptMessageHandler|addJavascriptInterface|setJavaScriptEnabled|setAllowFileAccess|setAllowUniversalAccessFromFileURLs|innerHTML|outerHTML|dangerouslySetInnerHTML|v-html|insertAdjacentHTML|document\.write|[^.a-zA-Z]eval\(|new Function\(|JSContext|JavaScriptCore|nodeIntegration|contextIsolation|webSecurity|DocumentType\.html|documentType: *\.html
```
**[INPUT-11, IPC-05] prototype pollution and string-evaluated timers (JS)**
```text
__proto__|constructor\.prototype|lodash\.(merge|set|defaultsDeep)|_\.(merge|set|defaultsDeep)\(|deepmerge|setTimeout\(["']|setInterval\(["']
```

### Parsing, deserialization, injection

**[INPUT-08, INPUT-09] unsafe deserialization / XML**
```text
NSKeyedUnarchiver|unarchiveObject|unarchiveTopLevelObject|ObjectInputStream|readObject\(|pickle\.loads?|yaml\.load\(|unsafe_load|Marshal\.load|BinaryFormatter|unserialize\(|XMLParser|NSXMLParser|DocumentBuilderFactory|SAXParserFactory|XMLInputFactory|libxml|resolveExternalEntities|NSExpression\(format|TypeNameHandling|activateDefaultTyping|enableDefaultTyping
```
**[INPUT-10, LINK-04] query / format string / command construction**
```text
NSPredicate\(format: *"[^"]*\\\(|String\(format: *[a-z]|NSLog\([a-z]|rawQuery\(|execSQL\(|sqlite3_exec|Runtime\.getRuntime\(\)\.exec|ProcessBuilder|subprocess\.|os\.system|child_process|execSync|Process\(\)|NSTask|popen\(|(^|[^.a-zA-Z_])system\(
```
Drop hits that match:
```text
case system\(|\.system\(
```
**[INPUT-07] regex built from variables (ReDoS / injection)**
```text
NSRegularExpression\(pattern: *[a-z]|Regex\([a-z]|new RegExp\([a-z]|re\.compile\([a-z]|Pattern\.compile\([a-z]|regexp\.MustCompile\([a-z]|RegExp\([a-z]
```
**[INPUT-04] recursive generic JSON / tree types (check depth limits)**
```text
indirect enum|indirect case|case (array|object|dictionary)\(\[|sealed class Json|JsonElement|enum (RawJSON|JSON|AnyCodable|JSONValue)
```

### Crash-prone operations

Relevant when the input is untrusted: triage by data flow.

**[INPUT-01] Force and trap operations.** Lead scope; count the hits per file and list the 15 files with the most.
```text
try!|as! |fatalError\(|preconditionFailure\(|precondition\(|!!\.|!!$|!! |\.first!|\.last!|unsafelyUnwrapped
```

**[INPUT-02, INPUT-03] numeric conversions that can trap or overflow**
```text
Int\([^)]*(Double|Float|CGFloat|\.rounded|\.value|duration|width|height|size|count)|Int32\(|UInt\(|toInt\(\)|Math\.toIntExact|int\(float|\* *1_?000_?000_?000|nanoseconds
```
Drop hits that match:
```text
Int\(exactly|Int\(clamping|Int\(truncatingIfNeeded
```

### Memory-unsafe code and concurrency escape hatches

**[NATIVE-02, NATIVE-03] unsafe pointers, C string functions, FFI**
```text
Unsafe(Mutable)?(Raw)?(Buffer)?Pointer|withUnsafe(Mutable)?(Bytes|BufferPointer)|memcpy|strcpy|strcat|sprintf|[^a-z]gets\(|alloca\(|unsafe[[:space:]]*\{|JNIEnv|extern "C"|Marshal\.(Copy|PtrToStructure)
```
**[CONC-01, CONC-03] concurrency safety escape hatches**
```text
@unchecked Sendable|nonisolated\(unsafe\)|@preconcurrency|DispatchQueue\.main\.sync|@Volatile|synchronized\(|threading\.Lock
```

### Crypto, randomness and code loading

**[CRYPTO-01, CRYPTO-03] weak crypto / insecure randomness**
```text
Insecure\.(MD5|SHA1)|CC_MD5|CC_SHA1|kCCAlgorithmDES|kCCOptionECBMode|/ECB/|"DES|MessageDigest\.getInstance\("(MD5|SHA-?1)"|createHash\(["'](md5|sha1)|hashlib\.(md5|sha1)|Math\.random\(|java\.util\.Random|new Random\(|rand\.Seed|math/rand|random\.random\(|mt_rand|[^a-z]srand\(|[^a-zA-Z_]rand\(\)
```
**[CRYPTO-02, CRYPTO-04] keys, IVs, ciphers and key derivation**
```text
SecretKeySpec\(|IvParameterSpec\(|GCMParameterSpec|CCCrypt\(|CCKeyDerivationPBKDF|AES\.GCM|ChaChaPoly|SymmetricKey\(|createCipheriv|createDecipheriv|Cipher\.getInstance|crypto\.subtle|pbkdf2|PBKDF2|scrypt|argon2|bcrypt|SecKeyCreate|SecKeyEncrypt|KeyGenerator|KeyPairGenerator
```
**[CRYPTO-06, NATIVE-05, AI-09] code, models and config loaded at runtime**
```text
dlopen|dlsym|loadLibrary|System\.load\(|Bundle\(url:|Bundle\(path:|DexClassLoader|PathClassLoader|importScripts|import\(["']https?:|MLModel\(contentsOf|compileModel|\.gguf|\.safetensors|torch\.load|RemoteConfig|remoteConfig|CodePush|codePush|expo-updates
```

### Logging, errors and telemetry

**[LOG-01, LOG-02, AUTH-05] Log calls.** Lead scope. Find the log calls with the first pattern, then split the hits:
- [LOG-01] lines that also match the second pattern (case-insensitive): log calls that mention secrets;
- [LOG-01, LOG-02, AUTH-05] the remaining lines that match the third pattern (case-insensitive): log calls that print URLs, requests, headers or bodies. Check what they contain.
```text
(print\(|debugPrint\(|NSLog\(|os_log\(|Logger\(|[A-Za-z_]*([Ll]og|[Ll]ogger|LOG|LOGGER)\.[a-zA-Z]+\(|console\.(log|debug|info|warn|error)|println\(|Timber\.)
```
```text
token|secret|password|passwd|authorization|bearer|api_?key|cookie|session|credential
```
```text
url|request|header|endpoint|query|curl|payload|body
```

**[LOG-01, LOG-03] verbose HTTP logging / cURL rendering / public log privacy** (case-insensitive)
```text
HttpLoggingInterceptor|Level\.BODY|privacy: *\.public|%\{public\}|logRequests|logResponses|cURL|curlRepresentation|LogLevel\.(debug|verbose|all)|logLevel *= *\.(debug|verbose|all)
```
**[LOG-05] error types and descriptions (check they don't carry tokens, URLs or headers)**
```text
LocalizedError|errorDescription|localizedDescription|failureReason|NSUnderlyingErrorKey|userInfo\[|class [A-Za-z]+(Error|Exception)[ (:]|extends (Error|Exception)
```
**[LOG-06, LOG-07] crash reporting, analytics and telemetry**
```text
Crashlytics|Sentry|Bugsnag|Datadog|Instabug|NewRelic|AppCenter|FirebaseAnalytics|Analytics\.(track|log)|Amplitude|Mixpanel|Segment|PostHog|setUserIdentifier|setCustomValue|setCustomKey|captureException|addBreadcrumb|[Tt]elemetry
```
**[LOG-04, LOG-08, API-05] debug features, test hooks and environment switches**
```text
ProcessInfo\.processInfo\.(arguments|environment)|CommandLine\.arguments|BuildConfig\.DEBUG|__DEV__|NODE_ENV|kDebugMode|isDebug|debugMode|enableDebug|skipAuth|disableAuth|allowInsecure|motionEnded|LogViewer|logViewer|exportLogs|shareLogs
```

### Permissions and device capabilities

**[IPC-07] capability requests**
```text
NS[A-Za-z]+UsageDescription|requestAuthorization|requestAccess\(|AVCaptureDevice|CLLocationManager|PHPhotoLibrary|CNContactStore|SFSpeechRecognizer|uses-permission|requestPermissions|navigator\.(geolocation|mediaDevices)
```

### AI and LLM surfaces

**[AI-01..AI-10] Files and folders named for AI or streamed-response features** (file names, case-insensitive). AI features often use the product's own names rather than LLM API names: read these files even when the API-name leads below are empty.
```text
(^|/|_|-)ai(_|-|/)|assistant|typewriter|streaming|(^|[^a-z])llm
```

**[AI-01, AI-02, AI-05] tool calls, approvals, actions** (case-insensitive)
```text
autoApprove|auto_approve|requiresApproval|requires_approval|needsApproval|approvalPolicy|toolChoice|tool_choice|function_call|userInitiated|dangerously
```
**[AI-07, AI-08] prompts and message roles**
```text
systemPrompt|system_prompt|role[[:space:]]*[:=][[:space:]]*["']?(system|developer)|\.system\(|instructions[[:space:]]*[:=]
```

### [SECRET-09] Internal details in docs, scripts and agent files

Lead scope. Except for the hostnames, keep only hits in docs, scripts and agent files: `*.md`, `*.mdc`, `*.txt`, `*.rst`, `*.sh`, `*.bash`, `*.zsh`, `*.yml`, `*.yaml`, `*.sql`, `.env*`, `Makefile`, `Dockerfile` and `Justfile`.

**[SECRET-09] Database names, schema and queries** (case-insensitive)
```text
(create|alter|drop)[[:space:]]+table|insert[[:space:]]+into|select[[:space:]]+[a-z_*, ]+[[:space:]]+from[[:space:]]+[a-z_.]+|psql[[:space:]]|pg_dump|mysqldump|goose[[:space:]]|redis-cli|valkey-cli
```

**[SECRET-09] Internal hostnames and private IP addresses** (all lead-scope files; drop `10.0.2.2`, the Android emulator's host address)
```text
[A-Za-z0-9-]\.(internal|corp|intra|lan)([:/"'[:space:]]|$)|\.svc\.cluster\.local|(^|[^0-9.])(10\.[0-9]{1,3}|192\.168|172\.(1[6-9]|2[0-9]|3[01]))\.[0-9]{1,3}\.[0-9]{1,3}
```

**[SECRET-09] Other repositories and their layout** (check which are private)
```text
\.\./[A-Za-z0-9_.-]+/(projects|lib|cmd|internal|services|server|backend|deploy|infra)/|gh repo clone|go install [a-z0-9.-]+/[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+
```

**[SECRET-09] Credential-holding environment variables named in docs, scripts and agent files.** Drop hits in `.github/workflows/` and `.github/actions/`, lines with `secrets.`, and `GITHUB_TOKEN`, `GH_TOKEN`, `NPM_TOKEN` and `NODE_AUTH_TOKEN`.
```text
(^|[^A-Za-z0-9_])[A-Z][A-Z0-9]*(_[A-Z0-9]+)*_(SECRET|SECRET_KEY|API_SECRET|PASSWORD|PASSWD|TOKEN|PRIVATE_KEY|ACCESS_KEY)([^A-Za-z0-9_]|$)
```

### Focused checks for files left out of the lead scope

**Xcode Run Script phases.** In each `project.pbxproj`, count the lines with `shellScript = ` and read the first few; list the distinct `CODE_SIGN_ENTITLEMENTS` values.

**Minified bundles and source maps** (file names; shipped if they are inside a published folder)
```text
\.min\.js$|\.map$
```

**[SUPPLY-12] Committed package-manager bundles** (file names; compare each with the registry copy of the same version)
```text
(^|/)\.yarn/(releases|plugins)/|(^|/)\.pnp\.(cjs|loader\.mjs)$
```

**Active content in SVG files** (`*.svg` only)
```text
<script|[[:space:]]on[a-z]+=|javascript:
```

## 3. Supply chain and CI

"Workflow files" are the files under `.github/workflows/` and `.github/actions/`. "Release scripts" are the `*.sh`, `*.bash`, `*.zsh`, `*.rb`, `*.py`, `*.yml`, `*.yaml`, `*.js`, `*.mjs` and `*.ts` files in a folder named `.github`, `script`, `scripts`, `Scripts`, `tool`, `tools`, `fastlane`, `ci`, `.circleci` or `.buildkite`, at any depth, plus every `Makefile`, `Fastfile`, `Allurefile`, `Pluginfile`, `Dockerfile` and `Justfile`. Pick both sets from the list of tracked files and pass the files to the search. Don't pass the folder names: on a file system that ignores case, `scripts/` and `Scripts/` are one folder, and every hit comes twice.

**[SUPPLY-05] Privileged triggers** (workflow files). Check for checkouts of untrusted refs and for comment-triggered commands.
```text
pull_request_target|workflow_run|issue_comment
```

**[SUPPLY-06] Event fields and inputs interpolated into workflows** (workflow files). Script injection when inside `run:`.
```text
\$\{\{[[:space:]]*(github\.event\.(issue|pull_request|comment|review|review_comment|head_commit|commits|pages|discussion)|github\.head_ref|inputs\.)
```

**[SUPPLY-07] Actions not pinned to a commit SHA** (workflow files; drop hits that match `@[0-9a-f]{40}`)
```text
uses:[[:space:]]*[^ .][^@[:space:]]*@
```

**[SUPPLY-08, SECRET-06] Token permissions, secrets used, self-hosted runners** (workflow files)
```text
permissions:|contents:[[:space:]]*write|id-token:[[:space:]]*write|runs-on:[[:space:]]*\[?[[:space:]]*self-hosted|secrets\.[A-Z_]+
```

**[SUPPLY-14] Shared workflows and actions from other repositories** (workflow files). Pin them by SHA, and check what they reference themselves.
```text
uses:[[:space:]]*[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+/\.github/(workflows|actions)/
```

**[SUPPLY-07, SUPPLY-14] Actions or workflows referenced at a branch** (workflow files)
```text
uses:[[:space:]]*[^ #]+@(main|master|develop|trunk|dev)([[:space:]#]|$)
```

**[DIST-08, DIST-09] SBOMs, signing and attestations** (case-insensitive; workflow files and release scripts, since release scripts can attach them without a workflow). Confirm that each runs on release. No hit at all is worth recording too.
```text
cyclonedx|spdx-sbom|spdx-json|sbom|actions/attest|attest-build-provenance|attestation verify|cosign|sigstore|slsa
```

**[SUPPLY-16] Tools resolved from a registry at run time** (release scripts; drop lines with `--require-hashes`)
```text
(^|[^a-z])(npx[[:space:]]+(-y|--yes)|yarn[[:space:]]+dlx|pnpm[[:space:]]+dlx|bunx[[:space:]]|uvx[[:space:]]|pipx[[:space:]]+run|go[[:space:]]+run[[:space:]]+[^ ]+@|gem[[:space:]]+install[[:space:]]|pip3?[[:space:]]+install[[:space:]])
```

**[SUPPLY-17] Tags moved, deleted or force-pushed** (release scripts)
```text
git[[:space:]]+(tag|push)[^|#]*([[:space:]]-f([[:space:]]|$)|--force|--delete|[[:space:]]-d[[:space:]])|:refs/tags/|git/refs/tags|deleteRef|tag[[:space:]]+-f
```

**[DIST-10] A security policy that invites public reports** (`SECURITY.md`, `.github/SECURITY.md` or `docs/SECURITY.md`; case-insensitive; drop lines that also match `do not|don't|never|not (report|use|open)`)
```text
open (an|a new) issue|github issue|issue tracker|create an issue|security tag
```

**[SUPPLY-09] pipe-to-shell installs**
```text
(curl|wget)[^|#]*\|[[:space:]]*(sudo[[:space:]]+)?(ba|z)?sh
```
**[SUPPLY-06] branch / PR names reaching shell (CI scripts, fastlane, plugins)**
```text
headRefName|head_ref|HEAD_REF|BRANCH_NAME|GITHUB_HEAD_REF|sh\("[^"]*#\{|system\("[^"]*#\{|`[^`]*#\{
```

**[SUPPLY-01] Dependencies on branches or git refs.** All files; keep hits in manifests (`Package.swift`, `Podfile`, `*.podspec`, `Cartfile`, `pubspec.yaml`, `package.json`, `Gemfile`, `build.gradle(.kts)`, `libs.versions.toml`, `go.mod`, `Cargo.toml`, `requirements*.txt`, `pyproject.toml`, `composer.json`, `*.csproj`).
```text
\.branch\(|branch:[[:space:]]*["']|:branch[[:space:]]*=>|branch[[:space:]]*=[[:space:]]*["']|"git\+|github:[A-Za-z0-9_-]+/|revision:|:git[[:space:]]*=>|git[[:space:]]*=[[:space:]]*["']https?:
```

**[SUPPLY-01, DIST-03] Version requirements** in the main manifests (not those under `Tests`, `Examples`, `Samples` or `Integration`). Ranges are normal for libraries; lock files only apply to the repository's own builds.
```text
\.package\(|dependency|implementation|api\(|"[@a-z0-9/_.-]+": *"[~^<>=*0-9]|require |^[[:space:]]*[a-z0-9_-]+ *= *"|PackageReference
```

**[SUPPLY-09] Tool downloads** in `*.sh`, `*.bash`, `*.zsh`, `*.rb`, `*.py`, `*.yml` and `*.yaml` files and in every `Makefile`, `Fastfile`, `Allurefile`, `Pluginfile`, `Dangerfile`, `Dockerfile` and `Githubfile`. For each hit, read from three lines before to six lines after it: report the hit when none of those lines matches the second pattern (case-insensitive), which means nothing checks what was downloaded.
```text
(curl|wget)[[:space:]]|gh release download|Invoke-WebRequest|URI\.open|Net::HTTP\.(get|start)|open-uri
```
```text
sha(1|256|512)?sum|shasum|checksum|gpg --verify|cosign|minisign|--hash|integrity
```

## 5. Git history

Used by the history step in recon.md, when no secret scanner is installed or the repository carries gitleaks settings. Each pattern goes to `git log --all --oneline -E -G'<pattern>'`, which lists the commits that added or removed a match.

**[SECRET-04] High-confidence secrets:** the private-key and provider-token patterns from the Secrets section above, joined with `|`.

**[SECRET-04] Secret-looking assignments** (vendor-specific secrets have no fixed format)
```text
([Ss]ecret|SECRET|[Pp]assword|PASSWORD|[Pp]rivate[_-]?[Kk]ey|PRIVATE_KEY|[Ss]igning[_-]?[Kk]ey|SIGNING_KEY)[A-Za-z_.-]*["']?[[:space:]]*[:=][[:space:]]*["']?[A-Za-z0-9_./+=-]{16,}
```

**[SECRET-04, AUTH-01] JWTs.** Decode the ones you find as recon.md describes: an old token without `exp` is still valid unless its key was rotated.
```text
eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}
```

**[SECRET-04] Deleted sensitive files still in history.** Match the names that `git log --all --diff-filter=D --name-only --pretty=format:` prints (case-insensitive).
```text
\.(p12|p8|pem|key|jks|keystore|pfx|mobileprovision|env)$|(^|/)\.env(\.[a-z]+)?$|google-services\.json|GoogleService-Info\.plist|credentials\.json|service[-_]account|\.npmrc$|\.netrc$|(^|/)(secrets?|credentials?)[^/]*$|\.properties$|\.xcconfig$
```
