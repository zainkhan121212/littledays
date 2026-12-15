import { test } from 'node:test'
import assert from 'node:assert/strict'
import { streakOf } from '../src/journal.ts'
import { declined, trialStep } from '../src/ledger.ts'

test('streak survives boundaries and counts a date once even at UTC+14 and UTC-12', () => {
  const old = process.env.TZ
  try {
    for (const zone of [
      'Asia/Karachi',
      'Pacific/Kiritimati',
      'Pacific/Auckland',
      'Etc/GMT+12',
      'America/New_York',
    ]) {
      process.env.TZ = zone
      const entries = ['2024-02-28', '2024-02-29', '2024-03-01', '2024-03-01'].map((date) => ({
        date,
      }))
      assert.equal(streakOf(entries, '2024-03-02'), 3)
      assert.equal(streakOf(entries, '2024-03-01'), 3)
      assert.equal(streakOf(entries, '2024-03-03'), 0)
      assert.equal(streakOf([{ date: '2025-12-31' }, { date: '2026-01-01' }], '2026-01-01'), 2)
    }
  } finally {
    if (old) process.env.TZ = old
    else delete process.env.TZ
  }
})
test('only definite checkout failures allow retry and local trials cannot lose approval', () => {
  for (const code of ['1', '3', '4', '5', '42']) assert.equal(declined({ code }), true)
  for (const code of ['0', '2', '6', '10', '20']) assert.equal(declined({ code }), false)
  assert.equal(trialStep('', 'restore'), 'idle')
  assert.equal(trialStep('pending', 'cancel'), 'idle')
  assert.equal(trialStep('pending', 'decline'), 'idle')
  assert.equal(trialStep(trialStep('', 'delay'), 'restore'), 'pending')
  assert.equal(trialStep(trialStep('pending', 'approve'), 'restore'), 'approved')
  assert.equal(trialStep('approved', 'cancel'), 'approved')
})
