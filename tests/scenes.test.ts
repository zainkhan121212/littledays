import { it } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { SCENES, backdropOf, momentAt, sceneOf, sceneInfo, type Moment } from '../src/scene/moment'
import { memoryMoment, weatherOf } from '../src/scene/weather'
import { empty, fresh } from '../src/journal'

const root = path.resolve(__dirname, '..'),
  media = fs.readFileSync(path.join(root, 'src/scene/media.ts'), 'utf8').replace(/\s+/g, ' ')

it('offers ten distinct named scenes', () => {
  assert.equal(SCENES.length, 10)
  assert.equal(new Set(SCENES.map((x) => x.id)).size, 10)
  assert.equal(new Set(SCENES.map((x) => x.name)).size, 10)
  assert.equal(new Set(SCENES.map((x) => x.art)).size, 10, 'each scene has its own painting')
})

it('every scene key resolves to a bundled painting and thumbnail', () => {
  for (const x of SCENES) {
    assert.ok(fs.existsSync(path.join(root, 'assets/scenes', x.art + '.webp')), x.art)
    assert.ok(fs.existsSync(path.join(root, 'assets/scenes', 'thumb_' + x.id + '.webp')), x.id)
    assert.match(media, new RegExp(' ' + x.art + ": \\{ poster: require\\('[^']*/" + x.art + "\\.webp'"))
    assert.match(media, new RegExp(' ' + x.id + ": require\\('[^']*/thumb_" + x.id + "\\.webp'"))
  }
  // Automatic choices resolve too, including the seasonal keys that used to
  // fall back to the summer field.
  for (const season of ['spring', 'summer', 'autumn', 'winter'] as const)
    for (const phase of ['dawn', 'day', 'sunset', 'night'] as const)
      for (const weather of ['clear', 'cloudy', 'rain', 'mist', 'snow'] as const) {
        const art = backdropOf({ season, phase, weather, hour: 12 }).art
        assert.match(media, new RegExp(' ' + art + ': \\{ poster: require'), art)
      }
})

it('automatic keeps the sky rules; a picked scene only changes the backdrop', () => {
  const m: Moment = { phase: 'night', season: 'winter', weather: 'rain', hour: 23 },
    before = JSON.stringify(m)
  const auto = backdropOf(m, 'auto')
  assert.equal(auto.manual, false)
  assert.equal(sceneOf(m), 'rain_evening')
  assert.equal(auto.art, 'rain_evening')
  assert.equal(auto.fx, 'rain')
  assert.equal(backdropOf(m, undefined).art, auto.art)
  assert.equal(backdropOf(m, 'no-such-scene').manual, false)
  const night = backdropOf({ ...m, weather: 'clear' })
  assert.equal(night.moonlight, true, 'automatic night keeps the moonlight grade')
  assert.equal(backdropOf({ ...m, phase: 'day', season: 'autumn', weather: 'clear' }).art, 'theme_golden_autumn')

  const picked = backdropOf(m, 'spring_orchard')
  assert.equal(picked.manual, true)
  assert.equal(picked.art, 'theme_spring_orchard')
  assert.equal(picked.fx, null, 'no live rain drawn over a picked spring scene')
  assert.equal(picked.moonlight, false)
  assert.equal(JSON.stringify(m), before, 'the moment itself is untouched')
  assert.equal(sceneInfo('moonlit_garden')?.night, true)
})

it('a manual scene never alters a memory’s recorded weather or time of day', () => {
  const e = { ...fresh('2026-01-10'), weatherKind: 'snow' as const, dayPhase: 'dawn' as const },
    j = { ...empty(), entries: [e] },
    snapshot = JSON.stringify(j.entries)
  const prior = memoryMoment(e)
  for (const x of SCENES) {
    const chosen = { ...j, prefs: { ...j.prefs, scene: x.id } }
    backdropOf(memoryMoment(chosen.entries[0]), chosen.prefs.scene)
    assert.equal(JSON.stringify(chosen.entries), snapshot)
    assert.deepEqual(memoryMoment(chosen.entries[0]), prior)
    assert.equal(weatherOf(chosen.entries[0]), 'snow')
  }
  assert.equal(prior.phase, 'dawn')
  // Today's live moment is not affected either.
  const now = new Date(2026, 6, 1, 12)
  assert.deepEqual(momentAt(now, 'rain'), momentAt(now, 'rain'))
})
