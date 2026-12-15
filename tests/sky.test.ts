import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  describeMoment,
  mix,
  parseMomentOverride,
  phaseAt,
  seasonAt,
  sunTimes,
} from '../src/scene/moment'

// These tests run in whatever time zone the machine uses, so build dates
// from local parts and compare against local clock minutes.
const LAHORE = { lat: 31.55, lon: 74.34 }

describe('sky', () => {
  it('puts Lahore sunrise and sunset within 3 minutes of timeanddate.com', () => {
    // timeanddate.com, Lahore local time (UTC+5):
    // 14 Dec 2026 sunrise 06:53, sunset 17:00; 21 Jun 2026 sunrise 04:58, sunset 19:10.
    const cases: [Date, number, number][] = [
      [new Date(Date.UTC(2026, 11, 14, 7, 0)), 6 * 60 + 53, 17 * 60],
      [new Date(Date.UTC(2026, 5, 21, 7, 0)), 4 * 60 + 58, 19 * 60 + 10],
    ]
    for (const [d, rise, set] of cases) {
      const { sunrise, sunset } = sunTimes(d, LAHORE)
      const tzShift = -d.getTimezoneOffset() - 300 // this machine's zone minus Lahore's
      assert.ok(Math.abs(sunrise - (rise + tzShift)) < 3)
      assert.ok(Math.abs(sunset - (set + tzShift)) < 3)
    }
  })

  it('names the phase of the day', () => {
    const at = (h: number, m = 0) => {
      const d = new Date(2026, 11, 14, h, m)
      const { sunrise, sunset } = sunTimes(d, LAHORE)
      return { d, sunrise, sunset }
    }
    const { sunrise, sunset } = at(12)
    const local = (min: number) => new Date(2026, 11, 14, Math.floor(min / 60), Math.round(min % 60))
    assert.equal(phaseAt(local(sunrise + 10), LAHORE), 'dawn')
    assert.equal(phaseAt(local(sunrise + 180), LAHORE), 'day')
    assert.equal(phaseAt(local(sunset - 20), LAHORE), 'sunset')
    assert.equal(phaseAt(local(sunset + 120), LAHORE), 'night')
  })

  it('flips seasons south of the equator', () => {
    assert.equal(seasonAt(new Date(2026, 11, 14), 31), 'winter')
    assert.equal(seasonAt(new Date(2026, 11, 14), -33), 'summer')
    assert.equal(seasonAt(new Date(2026, 3, 2), 31), 'spring')
    assert.equal(seasonAt(new Date(2026, 9, 2), 31), 'autumn')
  })

  it('reads a preview override and describes it plainly', () => {
    const m = parseMomentOverride('autumn,sunset,rain', {
      phase: 'day',
      season: 'winter',
      weather: 'clear',
      hour: 18,
    })
    assert.deepEqual(m, { phase: 'sunset', season: 'autumn', weather: 'rain', hour: 18 })
    assert.equal(describeMoment(m), 'A rainy sunset')
  })

  it('mixes colours', () => {
    assert.equal(mix('#000000', '#ffffff', 0.5), '#808080')
  })
})
import { sceneOf, type Moment } from '../src/scene/moment'
it('maps six scenes in priority order', () => {
  const m: Moment = { phase: 'day', weather: 'clear', hour: 12, season: 'spring' }
  for (const [s, k] of [
    [{}, 'hero_day_summer'],
    [{ phase: 'night', weather: 'rain' }, 'rain_evening'],
    [{ phase: 'night', weather: 'snow' }, 'night_stars'],
    [{ season: 'winter', phase: 'sunset' }, 'sunset_summer'],
    [{ phase: 'dawn' }, 'sunset_summer'],
    [{ season: 'autumn', weather: 'mist' }, 'autumn_golden'],
    [{ weather: 'snow' }, 'winter_misty'],
    [{ season: 'winter' }, 'winter_misty'],
  ] as const)
    assert.equal(sceneOf({ ...m, ...s }), k)
})
