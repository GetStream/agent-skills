# React Native & Expo Simulator Verification Checklist

Use when verifying a React Native / Expo app on an iOS simulator or Android emulator. Pin **one** simulator UDID (or Android serial) for the entire session so screenshots never land on the wrong device.

## Run Loop (Avoid Second Native Builds & Stale Bundles)

```bash
# Expo dev build: run Metro in background redirected to a log (never pipe - a closed pipe kills Metro)
npx expo start --dev-client --clear > /tmp/metro.log 2>&1 &
npx expo run:ios --device <udid>
xcrun simctl spawn <udid> defaults write <bundleId> EXDevMenuIsOnboardingFinished -bool YES

# Every relaunch: ALWAYS terminate first (launch on a running app is a no-op!)
xcrun simctl terminate <udid> <bundleId>
xcrun simctl launch <udid> <bundleId> --initialUrl "http://localhost:8081"

# Android emulator equivalents
adb devices
npx expo run:android
adb shell am force-stop <applicationId>
adb exec-out screencap -p > screen-1.png
adb shell cmd uimode night yes
```

## Non-Negotiable Traps

1. **Terminate before every relaunch:** `simctl launch` on a running app returns the existing PID without restarting, showing stale UI.
2. **Never use fixed `sleep`:** Poll the Metro log for `iOS Bundled` / `metro:bundling:done` and take screenshots until two consecutive captures match (and differ from the splash screen).
3. **Prevent system permission alerts before launching:** System alerts cannot be tapped via `simctl` and block screenshots until reboot (`xcrun simctl shutdown <udid> && xcrun simctl boot <udid>`). Pre-set privacy while the app is stopped:
   ```bash
   xcrun simctl privacy <udid> revoke photos <bundleId>
   xcrun simctl privacy <udid> grant microphone <bundleId>
   ```
4. **Bundle & env pitfalls:** `EXPO_PUBLIC_*` is inlined at bundle time (restart Metro with `--clear` after `.env` edits). Without `watchman`, Metro misses edits (`brew install watchman` or restart with `--reset-cache`). `PlatformConstants could not be found` means another project's Metro owns port 8081 (run on `--port 8082`).
5. **Never pipe checks you want exit codes from:** `npx tsc --noEmit | head` returns 0 on failure; redirect to `/tmp/out.log` and inspect `$?`.
6. **Hardware keyboard & tap checks:** Turn off Connect Hardware Keyboard when testing keyboard avoidance or message edits. Screenshots do not prove tap handlers work - drive real taps (via simulator MCP/UI tool) or temporary state hooks, then remove temporary code before finishing.
7. **Simulator limits:** Camera capture (`takeAndUploadImage()`), real mic/audio, push delivery, and true keyboard heights require a physical device. Local backend is `localhost` on iOS simulator and `10.0.2.2` on Android emulator (`adb reverse tcp:8081 tcp:8081` for physical Android).
