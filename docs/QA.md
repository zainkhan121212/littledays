# LittleDays 2.2.1 verification

Baseline SHA-256 C33E6C1D4A330515100260B4F9287218821547C9B68E9C5700113A0E2E45A9D1 matched the APK on the Pixel. This version combines that Android source with the 2.1.1 planter garden, local profile and navigation work. Android installed 2.2.0 and then 2.2.1 in place on the Pixel 8 Pro.

## Local tests

Run the root and backend commands in the [README](../README.md). The root suite includes a mocked RevenueCat adapter, transaction binding, approval across restarts, definite failures, uncertain purchases, subscription access, practice orders, time-zone boundaries, archives and SQLite. The backend loopback test covers email registration, sign-out, re-entry, account deletion, sharing, media and other service flows with fictional data.

For interaction tests, export the web target to dist-all. Make Playwright and a locally installed Chrome available. Run each script with Node from the root, for example `node tests/redesign.cjs 211`. The last argument selects the evidence folder for the preview scripts. Run one export at a time.

| Script in tests/ | Coverage |
|---|---|
| redesign.cjs | Home, composer, day, Garden, You and Feel at 375 and 1280 CSS pixels |
| smoke.cjs | Same-day saves, backfill, archive navigation, a letter, book, restart, search and the practice checkout including delay, restart, approval and A4 isolation |
| extended.cjs | Explore, mood, letter, deletion and undo, film controls, postcard, editor and dated import |
| extra.cjs | Leap birthday, writing tools, duplicate detection, 12-photo import and undated drafts |
| motion.cjs | Mock location and weather, song, date selection, night appearance and dock drag |
| keepsakes.cjs | Introduction, photo viewer, Garden buds, music, book and voice controls |
| contrast.cjs | Sampled text against midday, sunset and night backgrounds. A spot check cannot establish full accessibility compliance. |
| record.cjs | Local video of the web export with fictional data |

The web export uses browser storage and HTML download stand-ins. It cannot establish native audio, haptic strength, camera quality, Android blur, PDF file delivery, frame rate, battery use or device lock behaviour.

## 15 December 2026 results

For 2.2.0, TypeScript, 30 root tests, the additional device profile test and the loopback backend test passed. All six browser journeys and the contrast check ran successfully. Browser checkout uses practice mode. Phone-only Google and RevenueCat logic was tested with simulated provider responses covering identity mismatch, silent account validation, cancellation, decline, pending orders, interruption, restore, expired access, duplicate taps, active plans and incorrect products.

The Android build passed signature and ZIP alignment verification. The package, version code, three ABIs, debug flag, embedded JavaScript, three public settings, native Google package, Google verification code and purchases SDK were checked. The 2.2.1 build also passed TypeScript and 31 root tests. The installed APK matched the local SHA-256.

## Pixel 8 Pro · Google and RevenueCat Test Store

On 2.2.0 the original Lifetime account retained access after refresh and restore. Google sign-out and sign-in through the device picker led to a free account with no purchase history and three plans. Cancelling the monthly test returned to the plans. Choosing Test failed purchase left a pending order in error. Restore found no purchase, allowing the failed order to be closed manually.

After the 2.2.1 update the free account signed in silently. The same explicit failure immediately returned to the three plans. Retrying with Test valid purchase enabled Monthly and displayed one active product. Manual restore and refresh retained Monthly, and after a full process restart the You tab confirmed Google sign-in and Monthly. No real charges were made.

Google Play billing, the RevenueCat web dashboard, cross-device restore, renewals, refunds, store management links and PDF delivery were outside this phone test. See the [device checklist](GOOGLE-AND-REVENUECAT.md).
