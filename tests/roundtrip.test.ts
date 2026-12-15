import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { readFileSync, existsSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { service } from '../backend/server.mjs'
import { pack, unpack } from '../src/archive'
import { sample, dates } from '../src/journal'

test('A fictional journal and every photo and recording survive private server backup and restore', async (t) => {
  const app = service(':memory:', true).listen(0, '127.0.0.1')
  await once(app, 'listening')
  t.after(() => app.close())
  const request = async (route: string, data: object = {}, key = '') => {
    const response = await fetch('http://127.0.0.1:' + app.address().port + '/' + route, {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + key },
      body: JSON.stringify(data),
    })
    assert.equal(response.status, 200, route)
    return response.json()
  }
  const { token } = await request('register', { name: 'meadow', password: randomUUID() })
  const input = sample()
  input.children = [{ id: 'c1', alias: 'Birdie', birth: '2024-02-29', entries: ['sample2'] }]
  const media = (name: string) =>
    readFileSync('assets/' + (name === 'sample:9' ? 'chai.wav' : name.split(':')[1] + '.jpg'))
  const zip = pack(input, media)
  await request('backup', { archive: Buffer.from(zip).toString('base64') }, token)
  const backup = await request('restore', {}, token)
  const bytes = Buffer.from(backup.archive, 'base64')
  assert.deepEqual(bytes, Buffer.from(zip))
  let restored = 0
  const result = unpack(bytes, (file, data) => {
    assert.deepEqual(media(file), Buffer.from(data))
    restored++
    return 'import-' + restored + (file === 'sample:9' ? '.wav' : '.jpg')
  })
  assert.equal(restored, 10)
  assert.equal(result.id, 'personal')
  assert.notEqual(result.identity, input.identity)
  assert.equal(dates(result.entries, '2026-12').length, 9)
  assert.deepEqual(result.children, input.children)
  if (existsSync('test-output/2026-12.pdf')) {
    const pdf = readFileSync('test-output/2026-12.pdf', 'base64')
    const order = {
      destination: 'Fictional test city',
      format: 'A5',
      pages: 10,
      reference: 'december-review',
    }
    const cost = await request('estimate', order, token)
    const receipt = await request(
      'trialPrint',
      { ...order, pdf, cents: cost.total, accepted: true },
      token,
    )
    assert.equal(receipt.orders[0].status, 'proof accepted')
    t.diagnostic('Local order fixture also accepted the real rendered PDF')
  }
})
