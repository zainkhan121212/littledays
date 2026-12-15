import { it } from 'node:test'
import assert from 'node:assert/strict'
import { auto, choose, endpoint, fromCode, rounded, spotify, weatherOf } from '../src/scene/weather'
import { fresh } from '../src/journal'
it('maps WMO categories', () => {
  for (const [kind, codes] of Object.entries({
    clear: [0],
    cloudy: [1, 2, 3],
    mist: [45, 48],
    snow: [71, 77, 85, 86],
    rain: [51, 65, 67, 80, 82, 95, 99],
  }))
    for (const code of codes) assert.equal(fromCode(code), kind)
})
it('rounds before sending and uses the 92 day boundary', () => {
  const p = { lat: 31.5556, lon: -74.3421 },
    url = (d: string) => endpoint(d, '2026-12-14', p)!
  assert.deepEqual(rounded(p), { lat: 31.56, lon: -74.34 })
  assert.match(url('2026-12-14'), /latitude=31.56&longitude=-74.34&current=/)
  assert.match(url('2026-09-13'), /forecast.*daily=/)
  assert.match(url('2026-09-12'), /archive-api.*daily=/)
  assert.equal(url('1939-12-13'), undefined)
})
it('retains old text and gives user edits priority over delayed weather', () => {
  const e = fresh('2026-12-14'),
    rain = { weatherKind: 'rain' as const, tempC: 12 }
  for (const s of ['cloudy', 'fog', 'snow', 'rain', 'sun', 'High of 27'])
    assert.equal(
      weatherOf(auto({ ...e, weather: s }, rain)),
      ({ fog: 'mist', sun: 'clear', 'High of 27': 'clear' } as any)[s] || s,
    )
  assert.equal(auto(e), e)
  assert.equal(auto(e, rain).weatherSource, 'auto')
  const edited = { ...auto(e, rain), ...choose('clear') }
  assert.equal(auto(edited, rain), edited)
  assert.equal(edited.tempC, undefined)
})
it('encodes multilingual Spotify searches', () => {
  const q = spotify('  شام & #1 / ?', 'علی +')
  assert.equal(q.app, 'spotify:search:' + encodeURIComponent('شام & #1 / ? علی +'))
  assert.equal(q.web, 'https://open.spotify.com/search/' + q.app.slice(15))
})
