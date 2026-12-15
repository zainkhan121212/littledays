import { test } from 'node:test'
import assert from 'node:assert/strict'
import { pieceOrder, runTo, lookOf, setLook, keptDays, GARDEN } from '../src/month/look'
import { empty, fresh } from '../src/journal'
import { pack, unpack } from '../src/archive'

test('piece order is a fixed shuffle of every day of the month', () => {
  const a = pieceOrder('2026-12'), b = pieceOrder('2026-12')
  assert.deepEqual(a, b)
  assert.equal(a.length, 31)
  assert.deepEqual([...a].sort((x, y) => x - y), Array.from({ length: 31 }, (_, i) => i))
  assert.equal(pieceOrder('2026-02').length, 28)
  assert.notDeepEqual(pieceOrder('2026-11'), pieceOrder('2026-12').slice(0, 30))
})
test('streak run counts back from a day', () => {
  const k = new Set([1, 2, 4, 5, 6])
  assert.equal(runTo(k, 6), 3)
  assert.equal(runTo(k, 3), 0)
  assert.equal(runTo(k, 2), 2)
})
test('a month without a choice is the flower garden; choices are per month', () => {
  let j = empty()
  assert.deepEqual(lookOf(j, '2026-12'), GARDEN)
  j = setLook(j, '2026-12', { kind: 'theme', theme: 'vine' })
  assert.deepEqual(lookOf(j, '2026-12'), { kind: 'theme', theme: 'vine' })
  assert.deepEqual(lookOf(j, '2026-11'), GARDEN)
  j = { ...j, entries: [fresh('2026-12-03', 'a'), fresh('2026-12-03', 'b'), fresh('2026-11-30', 'c')] }
  assert.deepEqual([...keptDays(j, '2026-12')], [3])
})
test('month looks survive a backup, and their photo is packed', () => {
  let j = setLook(empty(), '2026-12', { kind: 'picture', source: 'photo', style: 'watercolor', photo: { file: 'ab-cd.jpg', kind: 'photo' } })
  const bytes = pack(j, () => new Uint8Array([1, 2, 3]))
  const files: string[] = []
  const back = unpack(bytes, (name) => (files.push(name), name))
  assert.deepEqual(back.looks?.['2026-12'], j.looks!['2026-12'])
  assert.ok(files.some((f) => f.includes('ab-cd')))
})
test('a broken month look is refused on restore', () => {
  const j: any = setLook(empty(), '2026-12', { kind: 'theme', theme: 'vine' })
  j.looks['bad'] = { kind: 'theme', theme: 'x' }
  assert.throws(() => unpack(pack(j, () => new Uint8Array()), (n) => n))
})
import { peek } from '../src/reminders'
test('the reminder peek follows the month look and never quotes a memory', () => {
  let j = { ...empty(), entries: [fresh('2026-12-01', 'secret words')] }
  assert.match(peek(j, '2026-12-02'), /garden/)
  j = setLook(j, '2026-12', { kind: 'theme', theme: 'tulips' })
  assert.match(peek(j, '2026-12-02'), /tulip/)
  assert.match(peek(j, '2026-12-31'), /whole field/)
  j = setLook(j, '2026-12', { kind: 'picture', source: 'builtin', style: 'watercolor' })
  assert.match(peek(j, '2026-12-02'), /painting/)
  for (const d of ['2026-12-02', '2026-12-31']) assert.ok(!peek(j, d).includes('secret'))
})
