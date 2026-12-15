import test from 'node:test'
import assert from 'node:assert/strict'
import { sample, fresh, removeDay, restoreDay, dayImpact, pages } from '../src/journal'
import { layout, printHtml, PLACEHOLDER } from '../src/layout'

test('delete one date removes only that day, keeps letters and replies, undo restores', () => {
  const j = sample()
  const date = '2026-11-14'
  const other = fresh('2026-12-15', 'A reply dated elsewhere')
  other.parent = 'sample9'
  j.entries.push(other)
  j.letters[0].replies.push({ date: '2026-12-14', text: 'Yes, I did.', media: [], created: 'x' })
  j.covers[date] = 'sample9'
  j.designs['2026-11'] = { order: ['sample10', 'sample9'], cover: 'sample9' }
  j.prefs.widget = 'sample9'
  const impact = dayImpact(j, date)
  assert.deepEqual(impact.ids, ['sample9'])
  assert.equal(impact.letters, 1)
  assert.equal(impact.replies, 1)
  assert.equal(impact.children, 1)
  const before = j.entries.length
  const { next, undo } = removeDay(j, date, impact.ids)
  assert.equal(next.entries.length, before - 1)
  assert.ok(!next.entries.some((e) => e.date === date))
  // the letter and its reply survive, unlinked
  assert.equal(next.letters.length, 1)
  assert.equal(next.letters[0].source, undefined)
  assert.equal(next.letters[0].replies.length, 1)
  assert.equal(next.entries.find((e) => e.id === other.id)?.parent, undefined)
  assert.equal(next.covers[date], undefined)
  assert.equal(next.designs['2026-11'].cover, undefined)
  assert.deepEqual(next.designs['2026-11'].order, ['sample10'])
  assert.equal(next.prefs.widget, undefined)
  // unrelated dates and drafts untouched
  assert.deepEqual(
    next.entries.filter((e) => e.date !== date).map((e) => e.id).sort(),
    j.entries.filter((e) => e.date !== date).map((e) => e.id).sort(),
  )
  // a newer edit after deletion survives undo
  const edited = { ...next, entries: next.entries.map((e) => (e.id === 'sample0' ? { ...e, text: 'newer' } : e)) }
  const back = restoreDay(edited, undo)
  assert.equal(back.entries.find((e) => e.id === 'sample0')?.text, 'newer')
  assert.ok(back.entries.some((e) => e.id === 'sample9'))
  assert.equal(back.letters[0].source, 'sample9')
  assert.equal(back.entries.find((e) => e.id === other.id)?.parent, 'sample9')
  assert.equal(back.covers[date], 'sample9')
  assert.equal(back.designs['2026-11'].cover, 'sample9')
  assert.deepEqual(back.designs['2026-11'].order, ['sample10', 'sample9'])
  assert.equal(back.prefs.widget, 'sample9')
})

test('delete refuses when the day changed after confirmation or for another journal', () => {
  const j = sample()
  assert.throws(() => removeDay(j, '2026-12-01', []), /changed/)
  assert.throws(() => removeDay(j, '2026-12-01', ['sample0', 'ghost']), /changed/)
  assert.throws(() => removeDay(j, '2030-01-01', []), /changed/)
  const { undo } = removeDay(j, '2026-12-01', ['sample0'])
  const otherJournal = { ...sample(), identity: 'someone-else' }
  assert.throws(() => restoreDay(otherJournal, undo))
})

test('deleting the last day in a book leaves an empty, readable issue', () => {
  const j = sample()
  j.entries = j.entries.filter((e) => e.date === '2025-12-14')
  const { next } = removeDay(j, '2025-12-14', [j.entries[0].id])
  assert.equal(pages(next, '2025-12', '2026-12-15').length, 0)
  assert.equal(layout(next, '2025-12', '2026-12-15').items.length, 0)
})

test('a missing photo in a proof is a labelled frame, never silently empty', () => {
  const j = sample()
  const book = layout(j, '2026-12', '2026-12-15')
  const html = printHtml(book, { [book.items[0].id]: PLACEHOLDER, meadow: 'm.jpg' }, 'A5', true)
  assert.ok(html.includes('Photo unavailable'))
  assert.ok(!html.includes('src="' + PLACEHOLDER))
})
