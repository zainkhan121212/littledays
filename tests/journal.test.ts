import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  sample,
  dates,
  save,
  fresh,
  remove,
  plus,
  countDays,
  valid,
  visible,
  pages,
  slot,
  cover,
  matches,
  empty,
  available,
  duplicate,
  month,
} from '../src/journal.ts'
const today = '2026-12-14'
test('one bloom per local date, remove last, undo and rollover', () => {
  let j = sample()
  const count = () => dates(j.entries, '2026-12').length
  assert.equal(count(), 9)
  j = save(j, fresh(today, 'one'), today)
  assert.equal(count(), 10)
  j = save(j, fresh(today, 'two'), today)
  assert.equal(count(), 10)
  const third = fresh('2026-12-03', 'backfill')
  j = save(j, third, today)
  assert.equal(count(), 11)
  const prior = j
  j = remove(j, third.id)
  assert.equal(count(), 10)
  j = prior
  assert.equal(count(), 11)
  const next = plus('2026-12-31', 1)
  assert.equal(next, '2027-01-01')
  assert.deepEqual(dates(j.entries, month(next)), [])
  assert.equal(count(), 11)
  assert.equal(new Set(Array.from({ length: 31 }, (_, i) => JSON.stringify(slot(i + 1)))).size, 31)
})
test('reject future, blank and invalid dates, clamp month intervals', () => {
  for (const d of ['2026-12-15', '', '2026-02-29'])
    assert.throws(() => save(empty(), fresh(d, 'hi'), today))
  assert.throws(() => save(empty(), fresh(today, '   '), today))
  assert.equal(plus('2024-01-31', 0, 1), '2024-02-29')
  assert.equal(countDays('2026-02'), 28)
  assert.equal(countDays('2024-02'), 29)
  assert.ok(valid('2024-02-29'))
})
test('sample isolation, private date, letter and yearbook', () => {
  const j = sample()
  assert.equal(empty().entries.length, 0)
  assert.equal(pages(j, '2025', today).length, 1)
  j.sensitive = ['2026-11-14']
  assert.equal(available(j, visible(j, today)).length, 0)
  assert.ok(dates(j.entries).includes(j.sensitive[0]))
  assert.ok(!pages(j, '2026', today).find((x) => x.date === j.sensitive[0]))
  const e = visible(j, today).find((e) =>
    matches(e, { person: 'subhan', place: 'lahore', mood: 'Happy', media: 'voice' }),
  )!
  assert.equal(e.date, '2026-12-02')
})
test('move selected cover, exclude page, duplicate media and offline data roundtrip', () => {
  let j = sample()
  const e = fresh('2026-12-02', 'ہیلو')
  e.media = [{ file: 'x.jpg', kind: 'photo', hash: 'same' }]
  j = save(j, e, today)
  j.covers[e.date] = e.id
  assert.equal(cover(j, e.date)?.id, e.id)
  assert.ok(duplicate(j, { ...e, id: 'copy' }))
  j = save(j, { ...e, date: '2026-11-11' }, today)
  assert.notEqual(cover(j, e.date)?.id, e.id)
  assert.equal(pages(j, '2026-11', today).length, 3)
  j.designs['2026-11'] = { omit: [e.id] }
  assert.equal(pages(j, '2026-11', today).length, 2)
  assert.deepEqual(JSON.parse(JSON.stringify(j)), j)
})
