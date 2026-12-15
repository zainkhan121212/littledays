# Build and service runbook

The supplied APK is a standalone Android review build. Use fictional data. The private APK uses Google sign-in and RevenueCat Test Store for littledays_pro. There is no production service, email sender or print contract attached. No secrets go in the repository. Variables starting with EXPO_PUBLIC_ are embedded in the app and are readable by anyone. Copy .env.example to .env.local only if you need a separate configured build. Rebuild after changing it.

## Native build

Use npm and the two lockfiles from the project root. See [README](../README.md). The Windows build used Node 24, Expo 58, React Native 0.88, JDK 21 for Gradle and an available JDK 17 toolchain, Android platform 37.0, target 36, build tools 37.0.0, NDK 27.1.12297006 and CMake 3.22.1. Set ANDROID_HOME and JAVA_HOME. If needed set org.gradle.java.installations.paths to the JDK 17 directory in the local Gradle user properties. Use a short checkout path on Windows. The project plugin reduces CMake object path lengths. In this workspace the SDK copy of Ninja 1.10.2 failed on long generated object names. A workspace-local [Ninja 1.13.1](https://github.com/ninja-build/ninja/releases/tag/v1.13.1) resolved it. The workspace helper ../tools/env.ps1 is optional and is excluded from the source archive.

```powershell
$env:NODE_ENV='production'
npx expo prebuild --platform android --no-install
Set-Location android
./gradlew.bat -PlittleDaysTestStore :app:assembleRelease --max-workers=4 "-PreactNativeArchitectures=arm64-v8a,armeabi-v7a,x86_64"
Set-Location ..
$apk="android/app/build/outputs/apk/release/app-release.apk"
& "$env:ANDROID_HOME/build-tools/37.0.0/apksigner.bat" verify --verbose $apk
adb devices
adb install -r $apk
adb shell am start -n app.littledays.journal/.MainActivity
```

Use the included development certificate route only for local evaluation. For a store release configure your own signing credentials, package ownership, privacy declarations, support and deletion URLs and a new version code. No private signing files are included. The Android module is under modules/little-film, outside generated native folders. Expo autolinking registers it. Recreate native projects from app.json when necessary in a clean checkout.

For iOS use a Mac with compatible Xcode, CocoaPods and an installed simulator. Run `npx expo prebuild --platform ios` then `npx expo run:ios --configuration Release`. Check widget and share extension identifiers, app groups and provisioning in Xcode before signing. The simulator profile in eas.json is also available with an authorized EAS account. Remote builds upload source and require separate authorization. Physical iOS distribution needs signing and registered device or TestFlight access. The iOS Hermes export alone cannot be installed. Review [Expo widgets](https://docs.expo.dev/versions/latest/sdk/widgets/) and [Expo distribution](https://docs.expo.dev/build/internal-distribution/) when setting up the targets.

## Local service

Run `npm --prefix backend ci` after root installation. `node backend/server.mjs` listens on loopback port 8787. LD_STORAGE selects a private SQLite file, otherwise private.sqlite in the working directory. SQL migrations 001–003 run on startup. Never put this file in a public directory. Use a private HTTPS reverse proxy and a test URL in EXPO_PUBLIC_BACKEND_URL for release-mode device tests. Development JS also accepts localhost, 127.0.0.1 or the Android emulator host alias 10.0.2.2. Use HTTPS if the native network policy blocks local HTTP. Do not publish this test server.

1. With the backup service configured, open You → Account and export → Private backup. Register an email or legacy username with a password of at least 12 characters. This is separate from the local device profile. There is no email ownership verification. Use fictional data. Signing out of backup clears the local token even if the server is unreachable. A remote session can survive offline logout until expiry.
2. Back up after an offline save. The server receives the entire unencrypted archive, including hidden media. It keeps a single latest copy per account, readable by its operator. Requests are limited to under 96 MiB including base64 and JSON. For larger journals use the free local ZIP. Restore replaces the local journal after confirmation. Test a failed request and manual retry. Changes are never continuously synchronized.
3. In Shared spaces create a family, couple, child or memorial space and invite the second account. Test decline, revoke, viewer, contributor, remove, leave and deletion. Only explicitly chosen copies are posted. Removing a member removes that member's posts. Refresh both accounts to see changes.
4. In Family letters link captions to a nickname, schedule a specific reviewed digest and inspect the recipient inbox after the opening time. Edit the account name before release. Revocation removes the copy from the service. A recipient can opt out of all digests from that sender. This uses in-app inboxes. Caregiver age-18 capsules stay local.
5. For a private link capture a postcard or cover and confirm upload of the exact PNG. The link is a bearer link to this image with optional passphrase. Anyone with the link and required passphrase can save a copy until expiry or revocation. Review via a separate test client. Disable request-path logging before hosting. Revoking never retracts a copy already saved.
6. Sessions expire after 30 days. Logout ends the active session. Account deletion removes the server row, backup, linked shares, owned spaces, memberships and scheduled digests. Local data persists until separately cleared. Server snapshots, backups and external recipient copies need separate retention controls.

Before production deployment add managed authentication and recovery, service access limits, operator key management, abuse protection, backups with deletion and retention policies, resilient media storage, durable synchronization retries, monitoring without journal content and an independent privacy review. This evaluation service has no production hardening or password recovery.

## Google sign-in and Test Store

Follow the [private test guide](GOOGLE-AND-REVENUECAT.md). This APK is configured with public project values. No real money moves. The reader, proof and journal archive are free.

## Optional services for isolated testing

| Feature | Enable on test server and rebuild client | Remaining production dependency |
|---|---|---|
| Physical editions | LD_TEST_ORDERS=1 and EXPO_PUBLIC_TEST_ORDERS=1. Sign in, use a fictional journal, open a physical proof, choose a fictional city and review test cost and delivery. The quote and status are fixtures. The PDF is discarded. | Replace the test contract with the printer's sandbox, proof validation, deliverable address, tax, shipping, order cancellation and status callbacks. Never submit a real order for this assignment. |
| Gift | Same test flags. Use Books → Gift a year with another test account name. Reserve a test year. On the due date have the other account refresh and redeem. The fixture records a 365-day test period. It grants no store rights. | Implement provider-confirmed gift payment, approved redemption mechanism, refunds and real delivery. The $29.99 fixture exercises arithmetic only. |
| Email | Set LD_PICKUP_DIR to an existing private directory and EXPO_PUBLIC_EMAIL_REMINDERS=1. Request verification in Reminders with a fictional address and read the code in the local .eml file. Confirm, save timing, then inspect generic messages after the 30-second pickup cycle. Verify Stop and sign-out. | Integrate a verified mail sender, suppression and one-click unsubscribe. The server only writes pickup files. Clear the private fixture directory after review. Already written files are outside the account database. |
| Speech | On Windows with .NET Framework and en-US System.Speech installed, compile with `./backend/dictate.ps1` in PowerShell 7. Set LD_DICTATION=1 and EXPO_PUBLIC_DICTATION=1. Sign in and use You → Writing tools after saving a voice note. Review and edit before applying. | Use an approved speech runtime for other hosts and languages. The entire chosen recording is uploaded after confirmation. The server converts the selected range locally and removes temporary files. |
| Movie | Android uses the bundled [Media3 Transformer](https://developer.android.com/media/media3/transformer) module. Other clients need a configured authenticated backend with FFmpeg. Select a few moments in Books → Memory film. Enable sound if desired, render, inspect and share. | Verify Media3 timing and cancellation on devices. The server renders up to 366 selected slides within its request limit. Android supports a chosen audio file. Validate codecs and licensing before distribution. |

Keep test flags disabled outside a controlled test environment. No external messages, orders, charges or publication were performed.
## Verification resources

- [RevenueCat Test Store](https://www.revenuecat.com/docs/test-and-launch/sandbox/test-store) covers the public project key and test-only configuration. [Purchase errors](https://www.revenuecat.com/docs/test-and-launch/errors) explains uncertain outcomes. Restore first if the result is uncertain. Close a stuck test order only after confirming store failure. One active Pro membership covers all issues and sizes.
- [Expo SecureStore](https://docs.expo.dev/versions/latest/sdk/securestore/) documents platform storage and uninstall behaviour. A passcode prevents casual access to the app. It does not encrypt SQLite. Privacy lets you change the passcode, enable available biometrics or remove the profile without removing your journal. No reset is available. Export a copy first.
- [Expo Video](https://docs.expo.dev/versions/latest/sdk/video/) and [BlurView](https://docs.expo.dev/versions/latest/sdk/blur-view/) cover player lifecycle and Android blur fallback. Check the day loop on Home and Garden, reduced motion, battery saver and the tinted fallback on older phones.
- See [QA](QA.md) for screen checks and current limitations.
