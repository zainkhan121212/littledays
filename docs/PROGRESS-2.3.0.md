# LittleDays 2.3.0 progress (resume file)

Brief: `E:\LITTLE DAYS\review\LittleDays-CLAUDE-START-HERE.md`. Deadline 15 Dec 2026 20:10 PKT.
Working tree: `E:\LITTLE DAYS\LD211` (already 2.3.0 / code 8). Clean 2.2.1 baseline: `E:\LITTLE DAYS\work\base221` (hash verified).
Diff of earlier 2.3.0 work vs 2.2.1: `E:\LITTLE DAYS\work\ld211-vs-221.diff` (modules diffed separately).
Device: Pixel 8 Pro `37211FDJG005F1`. Owner app `app.littledays.journal` 2.2.1 code 7 is installed: NEVER uninstall / clear.
Test-only package: `app.littledays.journal.proofqa` (built with `-PldProofQA`, entry `tests/pdfDevice.jsx`, fictional data).
Tools: adb `E:\LITTLE DAYS\tools\sdk\platform-tools`, logs in `E:\LITTLE DAYS\tools\*230*.log`.

## Done before this session (found 05:35, earlier session 05:04-05:20)
- PDF: stage-coded errors, bundled asset resolver (native `bookAsset`), image size cap, page validation via PdfRenderer (`bookPage`), in-app proof pager (`src/Proof.tsx`), Save a copy (`saveBook` SAF), share separated from generation.
- Book cover: upload photo / from this book / garden; archive includes cover photos.
- DayField pickers in import, reminders, Explore filters; month-end fix.
- Compose: Save row near top; city lookup (Use city only / approx pin); forecast keyed by area.
- ReminderBell with chime + swing; Feel icon changed. Playlist moved below actions; renamed "Preview & export PDF".
- Unit tests 32/32 pass (tools\unit230.log). proofqa APK built 05:20, NOT yet run.

## Checklist / status
- [ ] 1 PDF proof verified on device (proofqa run, then real build)
- [ ] 2 Capture: date header, dictate text, place, Save above fold, land on saved day
- [ ] 3 Books: designer flow, templates, fonts, crop, Pro gating
- [ ] 4 Identity: icon, splash, intro, bell, themes drawer + 10 scenes
- [ ] 5 Pull to refresh, delete-a-day hold, garden polish
- [ ] 6 Small friction items + docs/SUBMISSION.md
- [ ] 7 Final release build, checksums, source ZIP, test table

## Agents running (05:45) — own files, no builds/devices
- Identity: assets/icon.png, assets/brand/**, app.json icon/splash keys, src/design/Intro.tsx
- Themes: src/scene/Scene|moment|media, src/design/Themes.tsx, App.tsx header+wrapper, Settings Appearance, prefs.scene
- Capture: compose, Media, ComposeTools, Pickers, WeatherUI, service, weather, Explore dates, ui Field props, Dictate.tsx, DictationModule.kt, withDictation.js (needs app.json plugin line)
- Books studio: NOT started yet (will own layout.ts, Books Designer/Cover/Reader, templates, fonts)

## PDF findings (device, fictional data, proofqa package)
- 2.2.1 path `Asset.fromModule(meadow).downloadAsync().localUri -> base64Sync` FAILS in standalone build => garden cover stage ("cover"). Root cause #1.
- Root cause #2: expo-file-system 58 `File.copy/move/write` are async (return Promise) but were called without await: retain(), restore(), exportAll(), makePDF move, saveMovie, iOS widget copy. Fixed with copySync/writeSync and `await move`.
- New: progress labels, missing-photo Review/placeholder (proof only), trace callback, PDF shown in-app with Save/Share.

## Log
- 05:35 session start. Verified baseline hash. Reviewed earlier diff.
- 05:41 proofqa run 1/2: text+sample OK, photo FAIL (retain race), legacy read FAIL.
- 05:55 fixed async file calls, rebuilt proofqa (tools/pdf230d.log).
- 06:00 proofqa OFFLINE: 10 cases OK (text/sample/photo/upload/voice/long mixed script/31-day month, A5+A4), missing fails with image stage, placeholder proof OK. Page screenshots: work/qa-pages/s0.png, s1s.png.
- Books studio agent started (owns layout.ts, Books Designer/Cover/Reader, templates, archive, BookFiles.bundled).
- Identity agent DONE: new icon/adaptive/mono/splash (assets/brand), Intro motif. Needs prebuild to reach APK. Previews work/brand-previews/sheet.png.
- Me: delete-a-day (journal.removeDay/restoreDay, src/design/DaySheet.tsx, Home long-press 450ms, hold 2.5s, undo 9s), future dates dimmed + one-time hint, saved-day highlight, garden: streak vs month labels, today cue, ✦count glint, one hint + optional date list. tests/day.test.ts. 36/36 tests pass.
- TODO me: pull-to-refresh (after themes agent finishes App.tsx), DaySheet in Day screen (compose.tsx, after capture agent), accounts copy, SUBMISSION.md, full build into `.review` package (never over owner app).
- 06:00 Capture agent DONE (Dictate text via DictationModule.kt `LittleDictation`, sticky Save, weather&song summary, pickers). Added "./withDictation" to app.json.
- Themes agent DONE (10 scenes, src/design/Themes.tsx drawer, prefs.scene, Appearance entry).
- Me: PullRefresh wired in App.tsx (Home/Garden/Books), DaySheet in Day screen, account copy, SUBMISSION.md, build script tools/build230.ps1 (loads 3 env names only, -Review, -NoPrebuild).
- Prebuild regenerated android/ from plugins (backup work/android-backup-0615); keystore SHA-256 unchanged FAC617...; review/proofqa/testStore flags reproduced via withShortPaths.js.
- Trial build 1 OOM (4 workers). Trial build 2 OK -> installed as app.littledays.journal.review (was 2.1.1). Phone then LOCKED (PIN) -> UI testing blocked until owner unlocks.
- Waiting: Books studio agent. Then final build (3 ABIs, normal package) + review build for testing.
- 06:15 Books agent DONE (11 templates, BookStudio, access.ts, fonts.ts). bookFonts added to App.tsx useFonts. tsc clean, 56/56 tests.
- proofqa run with new layouts: all OK. Found+fixed extra blank last page in proofs (`.pg:last-child` -> `:last-of-type`, aside came last). Rerun OK: text 3p, sample 10p, month 32p.
- 06:20 Final build started: tools/build230.ps1 -NoPrebuild (TestStore, 3 ABIs) -> tools/release230.log. Next: verify cert/version, build -Review arm64 for UI test, source zip via tools/srczip230.py.
- 06:25 Pull-to-refresh did nothing on Android: fixed (Gesture.Native on RN ScrollView + pan.simultaneousWithExternalGesture). Verified on phone. Themes drawer verified on phone.
- 06:31 Phone disconnected (restart?) before delete-day test. Final APK rebuilt with fixes: release/LittleDays-2.3.0/ (APK, source zip, SHA256SUMS, README with pass/fail table, CHANGELOG, screenshots).
- STILL TO TEST ON PHONE (.review copy, sample journal via You -> Explore a sample month): delete-day hold flow + undo, Dictate text, Books studio, icon/splash. Helpers: tools/tap.py "text", tools/shot.py name.
- 07:00 Phone tests on .review (sample journal): delete-day PASS; Undo first tap swallowed -> FIXED (sheet closes after finger lifts); dictation UI PASS (mic revoked again after test); disabled buttons looked active -> FIXED (muted colours); Books studio + in-app proof PASS; grey loader flash before intro -> FIXED (hold native splash until fonts load). Sample reset, test copy back on its own journal, stay-awake setting reverted.
- 07:15 FINAL: release/LittleDays-2.3.0 rebuilt (code 8, cert FAC617..., 3 ABIs), source zip + SHA256SUMS remade. Remaining NOT VERIFIED: real speech, crop gestures, Google/RevenueCat flows, MP4, TalkBack.
