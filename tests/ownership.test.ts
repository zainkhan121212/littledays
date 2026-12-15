import { test } from 'node:test'
import assert from 'node:assert/strict'
import { pack, unpack, allMedia } from '../src/archive.ts'
import { empty, fresh, sample, save, plus } from '../src/journal.ts'
import { schedule } from '../src/reminders.ts'
import { layout, printHtml } from '../src/layout.ts'
test('ZIP round trip preserves media, metadata and hidden text, new journal never inherits widget consent', () => {
  const j = sample()
  j.prefs.widget = 'sample1'
  j.entries[0].hidden = true
  const data = pack(j, (name) => Buffer.from(name))
  const files = new Map()
  const next = unpack(data, (name, bytes) => {
    files.set(name, Buffer.from(bytes).toString())
    return 'new-' + name
  })
  assert.equal(next.id, 'personal')
  assert.equal(next.prefs.widget, undefined)
  assert.equal(next.entries[0].text, j.entries[0].text)
  assert.equal(next.entries[0].hidden, true)
  for (const m of allMedia(j)) assert.equal(files.get(m.file), m.file)
  assert.ok(allMedia(next).every((m) => m.file.startsWith('new-')))
})
test('skip after save, cancel old letter trigger on reschedule, quiet hours and sample isolation', () => {
  const now = new Date('2026-12-14T07:00')
  let j = sample()
  j.prefs.alerts = true
  assert.equal(schedule(j, now).length, 0)
  j.id = 'personal'
  assert.equal(
    schedule(j, now).filter((x) => x.date.getDate() === 14 && x.date.getMonth() === 11).length,
    2,
  )
  j = save(j, fresh('2026-12-14', 'kept'), '2026-12-14')
  let next = schedule(j, now)
  assert.equal(next[0].route, 'letter/chai')
  assert.equal(next[1].date.getDate(), 15)
  j.letters[0].due = '2026-12-17T23:20'
  next = schedule(j, now)
  assert.equal(next[0].route, 'add')
  const l = next.find((x) => x.route === 'letter/chai')!
  assert.equal(l.date.getDate(), 18)
  assert.equal(l.date.getHours(), 7)
})
test('print selection uses the same inclusion list, never leaks a removed cover or sealed question', () => {
  const j = sample()
  j.entries[0].text = 'Private needle'
  j.entries[0].hidden = true
  j.designs['2026'] = { cover: j.entries[0].id, omit: ['sample1'], title: 'Book <fall>' }
  const book = layout(j, '2026', '2026-12-14'),
    html = printHtml(book, {})
  assert.equal(book.cover, undefined)
  assert.ok(!html.includes('Private needle'))
  assert.ok(!html.includes('Two cups.'))
  assert.ok(!html.includes('Did I do it?'))
  assert.ok(html.includes('&lt;fall&gt;'))
})
import { begin, reconcile, paid } from '../src/ledger.ts'
test('receipt ledger binds a single new transaction, ignores repeat callbacks and closes access on refund', () => {
  const product = 'edition',
    old = { transactionIdentifier: 'old', productIdentifier: product },
    fresh = { ...old, transactionIdentifier: 'new' }
  const journal = 'personal/2026-12/rev1',
    initial = begin({ assigned: {} }, journal, product, [old])
  assert.throws(() => begin(initial, 'unrelated', product, []))
  assert.equal(reconcile(initial, [old]), initial)
  assert.equal(
    reconcile(initial, [fresh, { ...fresh, transactionIdentifier: 'ambiguous' }]),
    initial,
  )
  const verified = reconcile(initial, [old, fresh])
  assert.ok(paid(verified, journal, [fresh], product))
  assert.ok(!paid(verified, 'other', [fresh], product))
  assert.ok(!paid(verified, journal, [], product))
  assert.deepEqual(reconcile(verified, [fresh]), verified)
})
test('independent cover survives archive import and does not count as a memory', () => {
  const j = sample(),
    key = '2026-12',
    today = key + '-15'
  const before = layout(j, key, today)
  j.designs[key] = { coverPhoto: { file: 'front.jpg', kind: 'photo' } }
  const archive = pack(j, (file) => Buffer.from(file))
  const restored = unpack(archive, (name) => 'copy-' + name)
  const book = layout(restored, key, today)
  assert.equal(book.d.coverPhoto?.file, 'copy-front.jpg')
  assert.deepEqual(book.days, before.days)
  assert.equal(book.items.length, before.items.length)
  assert.equal(layout(restored, '2026', today).d.coverPhoto, undefined)
  for (const size of ['A4', 'A5'] as const) {
    const html = printHtml(book, { upload: 'cover.jpg', meadow: 'fallback.jpg' }, size, true)
    assert.ok(html.includes('src="cover.jpg"'))
    assert.ok(!html.includes('src="fallback.jpg"'))
    assert.ok(html.includes('Print proof'))
  }
  delete restored.designs[key].coverPhoto
  assert.ok(!allMedia(restored).some((x) => x.file === 'copy-front.jpg'))
})
test('a sealed letter always notifies when it opens, even with reminders off or paused', () => {
  const now = new Date('2026-12-14T07:00')
  const j = sample()
  j.id = 'personal'
  j.prefs.alerts = false
  j.prefs.paused = '2027-06-01'
  j.letters = [{ id: 'xmas', due: '2026-12-24T09:00', question: 'Hello', written: '2026-12-14', replies: [] }]
  const list = schedule(j, now)
  assert.equal(list.length, 1)
  assert.equal(list[0].route, 'letter/xmas')
  assert.equal(list[0].date.getDate(), 24)
  assert.equal(list[0].date.getHours(), 9)
  // The words never reach the lock screen.
  assert.ok(!list[0].body?.includes('Hello'))
  // Answered letters stay quiet.
  j.letters[0].replies.push({ date: '2026-12-24', text: 'hi', media: [], created: '2026-12-24T09:05' })
  assert.equal(schedule(j, now).length, 0)
})
