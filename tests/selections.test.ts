import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sample, fresh } from '../src/journal'
import { selectFrames, musicClips } from '../src/selections'

test('a reordered book cannot repeat a date or shift the last week of a film', () => {
  const j = sample(),
    today = '2026-12-14'
  const second = fresh('2026-12-01', 'Evening')
  j.entries.push(second)
  j.covers[second.date] = second.id
  j.designs['2026-12'] = { order: ['sample8', 'sample0', 'sample2', second.id], omit: ['sample6'] }
  const frames = selectFrames(j, '2026-12', today, 'One second a day')
  assert.equal(frames.length, 8)
  assert.equal(frames[0].id, second.id)
  assert.deepEqual(
    selectFrames(j, '2026-12', today, 'Week').map((e) => e.date.slice(-2)),
    ['07', '08', '11', '13'],
  )
  const scored = musicClips(frames, 'music.mp3', 3)
  assert.equal(scored[1].media.at(-1)?.from, 3)
  assert.equal(scored[1].media.at(-1)?.to, 6)
  assert.equal(frames[0].media.length, 0)
})
