# Recon script - part 2

Concatenated after [`recon.md`](recon.md) by the `awk` extraction command in `SKILL.md`.

````bash
echo "### [AUTH-01, AUTH-03, SECRET-03] JWTs: header and claims (signatures never shown)"
echo
search all "-o" 'eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}' > "$WORK/jwts"
if [ -s "$WORK/jwts" ]; then
  echo '```'
  perl -MMIME::Base64 -MDigest::SHA=sha256_hex -e '
    sub b64u { my $s = shift; $s =~ tr{-_}{+/}; $s .= "=" x ((4 - length($s) % 4) % 4); return decode_base64($s); }
    sub day { my @g = gmtime(shift); return sprintf("%04d-%02d-%02d", $g[5] + 1900, $g[4] + 1, $g[3]); }
    my (%seen, %where, %tok, @order);
    while (<STDIN>) {
      chomp;
      next unless /^(.*?):(\d+):(eyJ[A-Za-z0-9_-]+\.eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/;
      my ($f, $l, $t) = ($1, $2, $3);
      my $fp = substr(sha256_hex($t), 0, 8);
      push @order, $fp unless $seen{$fp}++;
      push @{ $where{$fp} }, "$f:$l";
      $tok{$fp} = $t;
    }
    my ($none, $long, @out) = (0, 0);
    for my $fp (@order) {
      my ($h, $p) = split /\./, $tok{$fp};
      my $hj = b64u($h); my $pj = b64u($p);
      my ($alg) = $hj =~ /"alg"\s*:\s*"([^"]*)"/;
      my ($exp) = $pj =~ /"exp"\s*:\s*(\d+)/;
      my ($iat) = $pj =~ /"iat"\s*:\s*(\d+)/;
      my %c; my @claims = grep { !$c{$_}++ } ($pj =~ /"([A-Za-z0-9_:.-]+)"\s*:/g);
      my $life;
      if (!defined $exp) { $life = "exp: NONE (never expires)"; $none++; }
      else {
        $life = "exp: " . day($exp) . ($exp < time ? " (expired)" : "");
        if (defined $iat) { my $d = ($exp - $iat) / 86400; $life .= sprintf(", lifetime %.1f days", $d); $long++ if $d > 30; }
      }
      my @w = @{ $where{$fp} };
      my $at = join(", ", @w[0 .. ($#w < 3 ? $#w : 3)]) . (@w > 4 ? sprintf(" (+%d more)", @w - 4) : "");
      push @out, sprintf("sha256:%s  alg=%s%s  claims=[%s]  %s\n    at %s\n", $fp, ($alg // "?"), ((defined $alg && lc $alg eq "none") ? " (UNSIGNED)" : ""), join(",", @claims), $life, $at);
    }
    printf "# %d distinct JWT(s): %d without exp, %d with a lifetime over 30 days\n", scalar(@order), $none, $long;
    print @out;
  ' < "$WORK/jwts" | head -n $((MAX * 2 + 1))
  echo '```'
  echo "For each token: real or fixture? which environment and key? what does it grant? A token without exp is a permanent credential until the key is rotated (AUTH-01)."
  echo
fi

echo "### Tokens and authentication"
s "[AUTH-01, AUTH-02] expiry and refresh handling" 'expiresIn|expires_in|expiresAt|expires_at|expiration|isExpired|tokenExpired|TOKEN_EXPIRED|noExpir|neverExpir|refreshToken|refresh_token|tokenProvider|token_provider|tokenRefresh'
s "[AUTH-03, AUTH-04] dev, guest and unsigned tokens; client-side token minting" 'devToken|dev_token|developmentToken|\.development\(|guestToken|guest_token|anonymousUser|"alg"[[:space:]]*:[[:space:]]*"none"|jwt\.(encode|sign)|JWT\.create|Jwts\.builder|SignJWT|createToken\(|generateToken\(|HS256|HMAC<SHA256>'
s "[AUTH-05, AUTH-06, AUTH-08] auth headers and token handling" 'Authorization|Bearer |x-api-key|auth[_-]?type|access[_-]?token|refresh[_-]?token|tokenProvider|token_provider' -i
s "[AUTH-05] tokens and keys in URL query strings" '[?&"'"'"'](token|access_token|auth|authorization|api_key|apikey|key|signature|sig|password)=|URLQueryItem\(name: *"(token|access_token|auth|authorization|api_key|apikey|signature|password)"|appendQueryParameter\("(token|access_token|auth|authorization|api_key|apikey|signature|password)"|searchParams\.(set|append)\(["'"'"'](token|access_token|auth|authorization|api_key|apikey|signature|password)' -i
search lead "-l" 'var (debugD|d)escription|override fun toString|toString\(\)[[:space:]]*(\{|=)|def __(repr|str)__|inspect\.custom|CustomReflectable|customMirror' > "$WORK/descfiles"
while IFS= read -r f; do grep -qiE 'token|secret|authorization|password|bearer|credential' "$f" 2>/dev/null && echo "$f"; done < "$WORK/descfiles" | emit "[AUTH-08, LOG-05] files that define description/toString/repr and also handle tokens or secrets (check redaction)"
s "[AUTH-08] value types holding credentials (generated descriptions print every field: data class, record, struct, case class)" '(data class|record|struct|case class)[[:space:]]+[A-Za-z]*(Token|Credential|Secret|Password|Session|Auth)[A-Za-z]*[[:space:](<:{]'
s "[AUTH-07, STORE-07] tokens or secrets in plain storage" '(UserDefaults|NSUserDefaults|SharedPreferences|localStorage|sessionStorage|AsyncStorage|PlayerPrefs|MMKV|shared_preferences|document\.cookie)[^;]*(token|secret|password|credential|session)' -i
s "[AUTH-12] login flows (OAuth, SSO)" 'ASWebAuthenticationSession|SFAuthenticationSession|AppAuth|OIDAuthorization|code_challenge|code_verifier|redirect_uri|response_type=token|authorization_code|client_secret|oauth' -i
s "[AUTH-13, AUTH-14, STORE-10] local authentication, passwords and secret input fields" 'LAContext|evaluatePolicy|kSecAccessControl|SecAccessControlCreateWithFlags|BiometricPrompt|FingerprintManager|CryptoObject|isSecureTextEntry|SecureField|textContentType|oneTimeCode|autocorrectionType|TYPE_TEXT_VARIATION_PASSWORD|textPassword|autocomplete="(current-password|new-password|one-time-code)"|type="password"'
s "[AUTH-11, CRYPTO-05] signature / token verification" 'compare_digest|timingSafeEqual|secure_compare|hash_equals|hmac\.Equal|FixedTimeEquals|MessageDigest\.isEqual|HMAC|hmac|jwt\.(decode|verify)|algorithms?[[:space:]]*[:=]|SecKeyVerifySignature|Signature\.getInstance|verifySignature'

echo "### Transport"
s "[TLS-01] cleartext http:// URLs (benign hosts filtered)" 'http://[A-Za-z0-9]' '' 'http://(localhost|127\.0\.0\.1|0\.0\.0\.0|10\.0\.2\.2|\[::1\]|www\.w3\.org|schemas\.|www\.apple\.com/DTDs|xmlns|example\.(com|org)|ns\.adobe\.com|purl\.org|json-schema\.org|opensource\.org|www\.apache\.org/licenses)'
s "[TLS-01, TLS-05] ws:// URLs" 'ws://[A-Za-z0-9]' '' 'ws://(localhost|127\.0\.0\.1|0\.0\.0\.0|10\.0\.2\.2)'
sa "[TLS-01] cleartext / ATS exceptions (incl. project files)" 'NSAllowsArbitraryLoads|NSExceptionAllowsInsecureHTTPLoads|NSAllowsLocalNetworking|cleartextTrafficPermitted="true"|usesCleartextTraffic="true"'
s "[TLS-02, TLS-03, TLS-08] TLS validation overrides, custom trust, pinning, protocol versions" 'InsecureSkipVerify|verify[[:space:]]*=[[:space:]]*False|rejectUnauthorized[[:space:]]*:[[:space:]]*false|NODE_TLS_REJECT_UNAUTHORIZED|badCertificateCallback|ALLOW_ALL_HOSTNAME_VERIFIER|X509TrustManager|HostnameVerifier|checkServerTrusted|URLCredential\(trust|didReceive challenge|SecTrustEvaluate|ServerCertificateValidationCallback|CURLOPT_SSL_VERIFY(PEER|HOST)|VERIFY_NONE|trustAllCerts|onReceivedSslError|CertificatePinner|pinnedCertificates|publicKeyHash|tlsMinimumSupportedProtocol|minimumTLSVersion|TLSv1(\.1)?["'"'"']|\.tlsProtocol1[01]?[^0-9]'
s "[TLS-04, AUTH-06] redirect and cookie handling" 'willPerformHTTPRedirection|followRedirects|followSslRedirects|redirect:[[:space:]]*["'"'"']?(follow|manual)|allow_redirects|CheckRedirect|HTTPCookieStorage|CookieManager|cookieJar|withCredentials|credentials:[[:space:]]*["'"'"']include'

echo "### Storage"
s "[STORE-01, AUTH-07] preferences / web storage / game prefs" 'UserDefaults|NSUserDefaults|SharedPreferences|localStorage\.|sessionStorage\.|AsyncStorage|PlayerPrefs|document\.cookie|MMKV'
s "[STORE-01, STORE-07, AUTH-07] secure storage, protection classes, backup exclusion" 'kSecAttrAccessible[A-Za-z]*|kSecAttrSynchronizable|FileProtectionType|NSFileProtection[A-Za-z]*|NSPersistentStoreFileProtectionKey|completeFileProtection|isExcludedFromBackup|EncryptedSharedPreferences|AndroidKeyStore|MasterKey|flutter_secure_storage|Keychain|SecItemAdd'
s "[STORE-02, STORE-07] shared containers / external storage / backup flags" 'containerURL\(forSecurityApplicationGroupIdentifier|suiteName:|getExternalStorage|getExternalFilesDir|Environment\.getExternalStorageDirectory|MODE_WORLD_(READ|WRIT)ABLE|allowBackup|fullBackupContent|dataExtractionRules'
s "[STORE-03, INPUT-06] file write sinks and archive extraction" 'write\(to:|createFile\(atPath|moveItem\(|copyItem\(|removeItem\(|FileOutputStream|Files\.write|fs\.writeFile|writeFileSync|os\.WriteFile|ZipInputStream|ZipFile|extractall|SSZipArchive|ZIPFoundation|unzipItem|Archive\(|saveTo\(|writeAsBytes|writeAsString'
# Path resolution and copies: Dart File.copy and Uri.resolve, Java/Kotlin nio Path.resolve, Node path.resolve.
# Kotlin data-class .copy( and Promise.resolve( are dropped as noise.
s "[STORE-03] file copies and path resolution (check what the name or relative part comes from)" '\.copy\(|copyTo\(|\.resolve\(' '' '^[^:]*\.kts?:[0-9]+:.*\.copy\(|Promise\.resolve\('
s "[STORE-03] file names derived from content (check containment)" 'lastPathComponent|standardizedFileURL|appendingPathComponent\([a-z]|fileURLWithPath:[^)]*relativeTo|path\.join\([^)]*(name|title|filename)|File\([a-zA-Z]+, *[a-z]+\.(name|title|fileName)|os\.path\.join\([^)]*(name|filename)|filepath\.Join\([^)]*(name|Name)'
s "[STORE-04, STORE-08] temp, cache and download locations; quarantine" 'temporaryDirectory|NSTemporaryDirectory|cachesDirectory|getCacheDir|createTempFile|mkstemp|mktemp|tmpfile|os\.tmpdir|tempfile\.|downloadsDirectory|quarantine|LSQuarantine|Zone\.Identifier'
s "[STORE-05] HTTP and media caches" 'URLCache|urlCache|requestCachePolicy|okhttp3\.Cache|HttpResponseCache|Cache-Control|diskCache|DiskCache|caches\.open|ImageCache|imageCache'
s "[STORE-06] clipboard" 'UIPasteboard|NSPasteboard|ClipboardManager|setPrimaryClip|ClipData|navigator\.clipboard|Clipboard\.(setData|getData|setString)|clipboard\.(writeText|readText)'
s "[STORE-11, IPC-08] screen capture and overlays" 'FLAG_SECURE|filterTouchesWhenObscured|isCaptured|capturedDidChange|userDidTakeScreenshotNotification|privacySensitive'

echo "### Session lifecycle"
s "[SESSION-01, SESSION-02, AUTH-10] logout, user switch and cleanup paths" 'logout|logOut|signOut|disconnectUser|clearCache|clearAll|deleteAll|removeAll\(|resetState|revoke|invalidateToken|(^|[^a-z])wipe' -i
s "[SESSION-03, IPC-03] push registration and push payloads" 'registerForRemoteNotifications|didRegisterForRemoteNotifications|deviceToken|addDevice|removeDevice|FirebaseMessaging|onNewToken|UNNotificationServiceExtension|onMessageReceived|PushProvider'

echo "### Links, navigation, deep links"
s "[LINK-01..03] URL opening" 'UIApplication\.shared\.open|NSWorkspace\.shared\.open|openURL|OpenURLAction|Intent\.ACTION_VIEW|startActivity\(|launchUrl|canLaunchUrl|Linking\.openURL|window\.open\(|shell\.openExternal|location\.href[[:space:]]*=|location\.assign|SFSafariViewController|CustomTabsIntent'
s "[LINK-06, LINK-07] in-app browsers, target=_blank, data detectors" 'SFSafariViewController|CustomTabsIntent|target=["'"'"']_blank|window\.opener|noopener|dataDetectorTypes|autoLink|Linkify|NSDataDetector'
s "[IPC-01, IPC-02, IPC-05] deep link / IPC entry points" 'CFBundleURLSchemes|applinks:|onOpenURL|open url: URL|continue userActivity|exported="true"|<intent-filter|android:scheme|PendingIntent\.get|FLAG_MUTABLE|grantUriPermissions|<provider|registerReceiver|addEventListener\(["'"'"']message|onmessage[[:space:]]*='

echo "### Web content and script execution"
s "[RENDER-01..03, IPC-05, IPC-06] web views, HTML injection, eval" 'WKWebView|UIWebView|loadHTMLString|loadFileURL|evaluateJavaScript|WKScriptMessageHandler|addJavascriptInterface|setJavaScriptEnabled|setAllowFileAccess|setAllowUniversalAccessFromFileURLs|innerHTML|outerHTML|dangerouslySetInnerHTML|v-html|insertAdjacentHTML|document\.write|[^.a-zA-Z]eval\(|new Function\(|JSContext|JavaScriptCore|nodeIntegration|contextIsolation|webSecurity|DocumentType\.html|documentType: *\.html'
s "[INPUT-11, IPC-05] prototype pollution and string-evaluated timers (JS)" '__proto__|constructor\.prototype|lodash\.(merge|set|defaultsDeep)|_\.(merge|set|defaultsDeep)\(|deepmerge|setTimeout\(["'"'"']|setInterval\(["'"'"']'

echo "### Parsing, deserialization, injection"
s "[INPUT-08, INPUT-09] unsafe deserialization / XML" 'NSKeyedUnarchiver|unarchiveObject|unarchiveTopLevelObject|ObjectInputStream|readObject\(|pickle\.loads?|yaml\.load\(|unsafe_load|Marshal\.load|BinaryFormatter|unserialize\(|XMLParser|NSXMLParser|DocumentBuilderFactory|SAXParserFactory|XMLInputFactory|libxml|resolveExternalEntities|NSExpression\(format|TypeNameHandling|activateDefaultTyping|enableDefaultTyping'
s "[INPUT-10, LINK-04] query / format string / command construction" 'NSPredicate\(format: *"[^"]*\\\(|String\(format: *[a-z]|NSLog\([a-z]|rawQuery\(|execSQL\(|sqlite3_exec|Runtime\.getRuntime\(\)\.exec|ProcessBuilder|subprocess\.|os\.system|child_process|execSync|Process\(\)|NSTask|popen\(|(^|[^.a-zA-Z_])system\(' '' 'case system\(|\.system\('
s "[INPUT-07] regex built from variables (ReDoS / injection)" 'NSRegularExpression\(pattern: *[a-z]|Regex\([a-z]|new RegExp\([a-z]|re\.compile\([a-z]|Pattern\.compile\([a-z]|regexp\.MustCompile\([a-z]|RegExp\([a-z]'
s "[INPUT-04] recursive generic JSON / tree types (check depth limits)" 'indirect enum|indirect case|case (array|object|dictionary)\(\[|sealed class Json|JsonElement|enum (RawJSON|JSON|AnyCodable|JSONValue)'

echo "### Crash-prone operations (relevant when input is untrusted; triage by data flow)"
search lead "" 'try!|as! |fatalError\(|preconditionFailure\(|precondition\(|!!\.|!!$|!! |\.first!|\.last!|unsafelyUnwrapped' | cut -d: -f1 | sort | uniq -c | sort -rn | head -15 | sed 's/^/    /' | { echo "#### [INPUT-01] force/trap operations per file (top 15)"; echo '```'; cat; echo '```'; echo; }
s "[INPUT-02, INPUT-03] numeric conversions that can trap or overflow" 'Int\([^)]*(Double|Float|CGFloat|\.rounded|\.value|duration|width|height|size|count)|Int32\(|UInt\(|toInt\(\)|Math\.toIntExact|int\(float|\* *1_?000_?000_?000|nanoseconds' '' 'Int\(exactly|Int\(clamping|Int\(truncatingIfNeeded'

echo "### Memory-unsafe code and concurrency escape hatches"
s "[NATIVE-02, NATIVE-03] unsafe pointers, C string functions, FFI" 'Unsafe(Mutable)?(Raw)?(Buffer)?Pointer|withUnsafe(Mutable)?(Bytes|BufferPointer)|memcpy|strcpy|strcat|sprintf|[^a-z]gets\(|alloca\(|unsafe[[:space:]]*\{|JNIEnv|extern "C"|Marshal\.(Copy|PtrToStructure)'
s "[CONC-01, CONC-03] concurrency safety escape hatches" '@unchecked Sendable|nonisolated\(unsafe\)|@preconcurrency|DispatchQueue\.main\.sync|@Volatile|synchronized\(|threading\.Lock'

echo "### Crypto, randomness and code loading"
s "[CRYPTO-01, CRYPTO-03] weak crypto / insecure randomness" 'Insecure\.(MD5|SHA1)|CC_MD5|CC_SHA1|kCCAlgorithmDES|kCCOptionECBMode|/ECB/|"DES|MessageDigest\.getInstance\("(MD5|SHA-?1)"|createHash\(["'"'"'](md5|sha1)|hashlib\.(md5|sha1)|Math\.random\(|java\.util\.Random|new Random\(|rand\.Seed|math/rand|random\.random\(|mt_rand|[^a-z]srand\(|[^a-zA-Z_]rand\(\)'
s "[CRYPTO-02, CRYPTO-04] keys, IVs, ciphers and key derivation" 'SecretKeySpec\(|IvParameterSpec\(|GCMParameterSpec|CCCrypt\(|CCKeyDerivationPBKDF|AES\.GCM|ChaChaPoly|SymmetricKey\(|createCipheriv|createDecipheriv|Cipher\.getInstance|crypto\.subtle|pbkdf2|PBKDF2|scrypt|argon2|bcrypt|SecKeyCreate|SecKeyEncrypt|KeyGenerator|KeyPairGenerator'
s "[CRYPTO-06, NATIVE-05, AI-09] code, models and config loaded at runtime" 'dlopen|dlsym|loadLibrary|System\.load\(|Bundle\(url:|Bundle\(path:|DexClassLoader|PathClassLoader|importScripts|import\(["'"'"']https?:|MLModel\(contentsOf|compileModel|\.gguf|\.safetensors|torch\.load|RemoteConfig|remoteConfig|CodePush|codePush|expo-updates'

echo "### Logging, errors and telemetry"
search lead "" '(print\(|debugPrint\(|NSLog\(|os_log\(|Logger\(|[A-Za-z_]*([Ll]og|[Ll]ogger|LOG|LOGGER)\.[a-zA-Z]+\(|console\.(log|debug|info|warn|error)|println\(|Timber\.)' > "$WORK/logcalls"
grep -iE '^[^:]*:[0-9]+:.*(token|secret|password|passwd|authorization|bearer|api_?key|cookie|session|credential)' "$WORK/logcalls" | emit "[LOG-01] log calls mentioning secrets"
grep -iE '^[^:]*:[0-9]+:.*(url|request|header|endpoint|query|curl|payload|body)' "$WORK/logcalls" | grep -viE '^[^:]*:[0-9]+:.*(token|secret|password)' | emit "[LOG-01, LOG-02, AUTH-05] log calls printing URLs, requests, headers or bodies (check what they contain)"
s "[LOG-01, LOG-03] verbose HTTP logging / cURL rendering / public log privacy" 'HttpLoggingInterceptor|Level\.BODY|privacy: *\.public|%\{public\}|logRequests|logResponses|cURL|curlRepresentation|LogLevel\.(debug|verbose|all)|logLevel *= *\.(debug|verbose|all)' -i
s "[LOG-05] error types and descriptions (check they don't carry tokens, URLs or headers)" 'LocalizedError|errorDescription|localizedDescription|failureReason|NSUnderlyingErrorKey|userInfo\[|class [A-Za-z]+(Error|Exception)[ (:]|extends (Error|Exception)'
s "[LOG-06, LOG-07] crash reporting, analytics and telemetry" 'Crashlytics|Sentry|Bugsnag|Datadog|Instabug|NewRelic|AppCenter|FirebaseAnalytics|Analytics\.(track|log)|Amplitude|Mixpanel|Segment|PostHog|setUserIdentifier|setCustomValue|setCustomKey|captureException|addBreadcrumb|[Tt]elemetry'
s "[LOG-04, LOG-08, API-05] debug features, test hooks and environment switches" 'ProcessInfo\.processInfo\.(arguments|environment)|CommandLine\.arguments|BuildConfig\.DEBUG|__DEV__|NODE_ENV|kDebugMode|isDebug|debugMode|enableDebug|skipAuth|disableAuth|allowInsecure|motionEnded|LogViewer|logViewer|exportLogs|shareLogs'

echo "### Permissions and device capabilities"
s "[IPC-07] capability requests" 'NS[A-Za-z]+UsageDescription|requestAuthorization|requestAccess\(|AVCaptureDevice|CLLocationManager|PHPhotoLibrary|CNContactStore|SFSpeechRecognizer|uses-permission|requestPermissions|navigator\.(geolocation|mediaDevices)'

echo "### AI / LLM surfaces"
# AI features often use the product's own names, not LLM API names: list files and folders named for them too.
grep -iE '(^|/|_|-)ai(_|-|/)|assistant|typewriter|streaming|(^|[^a-z])llm' "$FILES" | emit "[AI-01..AI-10] files and folders named for AI or streamed-response features (read them even when the API-name leads are empty)"
s "[AI-01, AI-02, AI-05] tool calls, approvals, actions" 'autoApprove|auto_approve|requiresApproval|requires_approval|needsApproval|approvalPolicy|toolChoice|tool_choice|function_call|userInitiated|dangerously' -i
s "[AI-07, AI-08] prompts and message roles" 'systemPrompt|system_prompt|role[[:space:]]*[:=][[:space:]]*["'"'"']?(system|developer)|\.system\(|instructions[[:space:]]*[:=]'

echo "### [SECRET-09] Internal details in docs, scripts and agent files"
DOCS_RE='^[^:]*(\.(md|mdc|txt|rst|sh|bash|zsh|ya?ml|sql|env[A-Za-z.]*)|(^|/)(Makefile|Dockerfile|Justfile)):'
search lead "-i" '(create|alter|drop)[[:space:]]+table|insert[[:space:]]+into|select[[:space:]]+[a-z_*, ]+[[:space:]]+from[[:space:]]+[a-z_.]+|psql[[:space:]]|pg_dump|mysqldump|goose[[:space:]]|redis-cli|valkey-cli' | grep -E "$DOCS_RE" | emit "[SECRET-09] database names, schema and queries"
search lead "" '[A-Za-z0-9-]\.(internal|corp|intra|lan)([:/"'"'"'[:space:]]|$)|\.svc\.cluster\.local|(^|[^0-9.])(10\.[0-9]{1,3}|192\.168|172\.(1[6-9]|2[0-9]|3[01]))\.[0-9]{1,3}\.[0-9]{1,3}' | grep -vE '10\.0\.2\.2' | emit "[SECRET-09] internal hostnames and private IP addresses"
search lead "" '\.\./[A-Za-z0-9_.-]+/(projects|lib|cmd|internal|services|server|backend|deploy|infra)/|gh repo clone|go install [a-z0-9.-]+/[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+' | grep -E "$DOCS_RE" | emit "[SECRET-09] other repositories and their layout (check which are private)"
search lead "" '(^|[^A-Za-z0-9_])[A-Z][A-Z0-9]*(_[A-Z0-9]+)*_(SECRET|SECRET_KEY|API_SECRET|PASSWORD|PASSWD|TOKEN|PRIVATE_KEY|ACCESS_KEY)([^A-Za-z0-9_]|$)' | grep -E "$DOCS_RE" | grep -vE '^\.github/(workflows|actions)/|secrets\.|(GITHUB_TOKEN|GH_TOKEN|NPM_TOKEN|NODE_AUTH_TOKEN)([^A-Z_]|$)' | emit "[SECRET-09] credential-holding environment variables named in docs, scripts and agent files"
echo

````
