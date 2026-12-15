import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { PAINT_SKSL, STYLE_INDEX } from '../src/month/paintShader'
import { seedsFor, pieceAt, reachOf } from '../src/month/pieces'
import { STYLES } from '../src/month/look'

test('every paint style has a place in the shader', () => {
  assert.deepEqual([...STYLE_INDEX], STYLES.map((s) => s.id))
})

test('pieces: one per day, inside the picture, the same every time', () => {
  for (const n of [28, 30, 31]) {
    const a = seedsFor('2026-12', 400, 500, n)
    assert.equal(a.length, 31)
    assert.deepEqual(a, seedsFor('2026-12', 400, 500, n))
    a.slice(0, n).forEach(([x, y]) => assert.ok(x >= 10 && x <= 390 && y >= 10 && y <= 490))
    a.slice(n).forEach(([x]) => assert.ok(x < -1000))
    // A tap anywhere lands on a real piece of this month.
    for (let x = 5; x < 400; x += 37) for (let y = 5; y < 500; y += 41) assert.ok(pieceAt(x, y, a) < n)
  }
  assert.notDeepEqual(seedsFor('2026-12', 400, 500, 31), seedsFor('2027-01', 400, 500, 31))
  assert.ok(reachOf(400, 500, 31) > 40)
})

test('the paint shader compiles in Skia (CanvasKit)', async () => {
  const require = createRequire(import.meta.url)
  const init = require('canvaskit-wasm/bin/canvaskit.js')
  const dir = require.resolve('canvaskit-wasm/bin/canvaskit.js').replace(/canvaskit\.js$/, '')
  const CK = await init({ locateFile: (f: string) => dir + f })
  let error = ''
  const effect = CK.RuntimeEffect.Make(PAINT_SKSL, (e: string) => (error = e))
  assert.ok(effect, error)
  const names = Array.from({ length: effect.getUniformCount() }, (_, i) => effect.getUniformName(i))
  assert.deepEqual(names, ['size', 'style', 'seeds', 'painted', 'fresh', 'prog', 'reach', 'sheen', 'hidden'])
})
