# LittleDays 2.3.0 (version code 8)

Package `app.littledays.journal`, signed with the original certificate
(SHA-256 FAC61745…591033B9C). Internal RevenueCat Test Store build.

## PDF proof fix (top priority)
- Root cause 1: on Android release builds, bundled images (the garden cover) resolve to a
  bare resource name (`assets_meadow`). Reading it as a file was rejected, so every proof
  with the garden cover failed. A native resolver (`bookAsset`) now copies it to a real file.
- Root cause 2: file `copy`/`move`/`write` calls were not awaited. Kept photos, the archive
  export and the finished PDF could be read before they existed. They now use the
  synchronous API or are awaited.
- Each stage reports its own error (cover, photo n, print, storage, validate). Pages are checked
  with Android's PdfRenderer before the proof opens.
- A missing photo names the date, offers "Review <date>", and (proof only) "Make a proof with
  a placeholder". Final PDFs never use placeholders.
- Progress labels: Preparing the cover, Preparing photo n of N, Building your proof, Checking pages.
- Fixed an extra blank page at the end of every proof.

## Faster capture
- Date header reads "Today · Tue, 15 Dec"; calendar opens on the chosen day; Today button;
  future days dimmed and unselectable.
- Dictate text (Android): English UK/US, Urdu, Hindi. Asks before online recognition, never
  saves audio, inserts once at the cursor with Undo.
- City-only place from current location, with "Finding city…", Retry and Remove.
- Sticky Save bar at the top of the composer, with the reason when Save is off.
- Weather and song folded into one summary line.

## Books design studio
- 11 templates (Original keeps the old styles), live studio with Undo/Redo/Reset, cover from
  garden / book photo / upload with crop, fonts, colours, page order.
- Free vs Pro table in `src/access.ts`; all Pro features need `littledays_pro`.
  Free users can preview Pro looks on their own book; designs saved with Pro keep working.
- Customise and PDF proof sit next to the reader.

## Identity
- New launcher icon (adaptive + monochrome), splash and a short journal-motif intro.
- Bell chime and swing on reminders.
- Palette button opens a curved Themes drawer with 10 painted backgrounds
  (backdrop only; memories keep their own weather and time of day).

## Moving around
- Pull down on Home, Garden or Books: a droplet turns into a sprout, then the journal reloads.
- Hold a past date for 450 ms (or use "Delete all moments for this day" on the day page):
  a sheet explains the impact; hold the delete button for 2.5 s; Undo for 9 s.
- Garden: streak card, pulsing cue on today, count badge, optional date list.

## Small fixes
- Undo after deleting a day now works on the first tap.
- Disabled buttons (such as Save before you add anything) now look disabled on Android.
- The native splash stays until fonts load, so no grey placeholder flashes before the intro.
- Future dates dimmed on Home with a one-time letter hint.
- Account screen: "Google for Pro" explains Google is only for purchases (no backup/sync).
- docs/SUBMISSION.md updated: test purchases are not revenue.
