# LittleDays 2.3.0

A private photo calendar, a garden that grows once per saved date and a magazine made from the month. This repository contains the native Expo and React Native app, an Android Media3 module, an optional local service and fictional review data.

## Review the app

[Google and RevenueCat test instructions](docs/GOOGLE-AND-REVENUECAT.md). This debuggable APK is for private use only.

The 2.3.0 Android review build updates 2.1.0. Home keeps the painted meadow, calendar and floating glass bar. Open Garden for a seven-day streak and dated planters, or tap the compass for Explore. A saved day blooms in a pot. See [release notes](docs/RELEASE.md), [verification](docs/QA.md) and [setup](docs/SETUP.md).

If you already have LittleDays, export your journal first from You → Account and export. Choose Update when opening the APK. If Android reports a signature mismatch, stop and keep the old installation. Uninstalling erases app data. No production signing key is included.

Use LittleDays-2.3.0.apk on Android 7.0 or later. This release variant embeds its JS and sample data and uses the Android development certificate. It is for assignment review. Test with fictional media. The app runs offline without Metro or an account.

1. Transfer the APK to a test phone and open it in Files, or run `adb install -r LittleDays-2.3.0.apk` from the review directory with an authorized test device. Launch LittleDays. Package ID is `app.littledays.journal`. Export first if replacing another installation. Removing the app can erase a local journal.
2. Choose **Look around a sample month**. The sample stays on 14 December 2026 and has nine saved December dates. Save a line today. Expect ten flowers. Add a second moment today and expect ten again. Tap 3 December, save a missed moment and look for eleven.
3. Open **Garden → A letter from your past** and answer November's question. Leave the extra diary option off to keep the count unchanged. Tap the month heading for older gardens.
4. Open **Books → Read December 2026**. Turn a page, customise the issue, then choose **Preview & export PDF → Save sample PDF**. This is a free sample. The proof and full reader also work without payment. See [test-store setup](docs/SETUP.md) to test purchases outside the sample.
5. Use **You → Reset sample** for another demo. Exit, choose **Plant my first day** and save a line offline. The personal calendar follows the device clock. Reopen after closing the app. A fresh personal journal starts empty.
6. For your own photos choose **Make a book from photos**. Review dates before adding. Undated photos remain drafts in Books. For eligibility checks or device testing use fictional photos only.

7. In your personal journal, try **You → Account and export → Sign up with email**. This local profile uses email as an identifier and a passcode on this device. It does not verify ownership, send mail or offer recovery. Export your archive first.
8. Choose You → Go Pro, sign in with Google and test the membership. The personal edition screen checks Pro before exporting.

## Run from source

Use Node 24.21 or compatible Node 24 with npm. Start in the directory containing this README.

```sh
npm ci --include=dev
npm --prefix backend ci
npm run check
npm test
node --test tests/profile.cjs
npm --prefix backend test
npx expo export --platform all --output-dir dist-all
```

To build Android locally configure the Android SDK, NDK and Java as described in [setup](docs/SETUP.md). For development use `npm run android`. iOS requires a Mac with Xcode or a provisioned remote build. The app depends on native modules, so use a native development build. The web target exists for isolated screen tests and uses different storage and output helpers.

## Navigate the repository

- [Feature coverage and status](docs/CHECKLIST.md) · [QA and reproduction](docs/QA.md) · [Services, billing and builds](docs/SETUP.md)
- [Submission note and first 100 buyers](docs/SUBMISSION.md) · [Six-minute recording script](docs/WALKTHROUGH.md) · [Design decisions](docs/DESIGN.md) · [Artwork, prompts and licenses](docs/ASSETS.md)
- [App shell](App.tsx) · [journal model](src/journal.ts) · [native store](src/store.ts) · [migration history](src/schema.ts) · [ZIP](src/archive.ts) · [PDF](src/layout.ts) · [server](backend/server.mjs)
- [Environment template](.env.example) · [Expo build profiles](eas.json) · [Android module](modules/little-film)

## Data boundaries

The review APK has no backend, email sender, speech server or order provider configured. It uses local SQLite and app files. Optional device lock uses SecureStore. The database, ZIP and generated exports are unencrypted. Android system backup is disabled. A raw ZIP contains hidden entries, sealed letters, profile details and saved media including original metadata if retained by the picker. Trim controls set playback ranges and retain the full audio. It does not include store receipts, passwords, the device PIN, app-only gift drafts or previously rendered PDFs and films. Large archives use memory and the importer caps expanded content at 300 MiB. Always check the new copy before removing your journal.

You can clear the local journal after confirmation under Account and export. Deleted or abandoned media in the private media folder is collected on a subsequent cold start. Clearing a journal also removes its linked local edition and movie snapshots. Existing exports, separately shared copies and remote backups have their own lifecycle. Archive replacement resets widget and notification consent. Exercise deletion, restore, permission denial, interrupted recording and unlock on a test phone before storing sensitive content. This build is for evaluation.
