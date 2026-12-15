import { test } from 'node:test'
import assert from 'node:assert/strict'
import { service } from './server.mjs'
import { readFileSync, writeFileSync, unlinkSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import ffprobe from '@ffprobe-installer/ffprobe'
import { once } from 'node:events'
import { randomUUID } from 'node:crypto'
test('two consenting fictional accounts, archive, invite, viewer, contributor, leave, expiry, revocation and delete', async (t) => {
  const mail = []
  const server = service(':memory:', true, (item) => mail.push(item)).listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  const base = 'http://127.0.0.1:' + server.address().port + '/'
  async function api(token, path, body = {}, status = 200) {
    const r = await fetch(base + path, {
      method: 'POST',
      headers: { authorization: 'Bearer ' + token },
      body: JSON.stringify(body),
    })
    assert.equal(r.status, status, path)
    if (status === 200) return r.json()
  }
  const register = async (name) =>
    (await api('', 'register', { name, password: randomUUID() })).token
  const email = { name: 'Fern+qa@example.org', password: randomUUID() }
  const created = await api('', 'register', email)
  await api(created.token, 'logout')
  const returned = await api('', 'login', { ...email, name: email.name.toLowerCase() })
  assert.ok(returned.token)
  await api(returned.token, 'delete')
  const a = await register('robin'),
    b = await register('wren')
  await api(a, 'mailStart', { address: 'wren@example.invalid' })
  const code = mail.pop().message.match(/\d{6}/)[0]
  await api(a, 'mailVerify', { code })
  const at = Date.now() + 5000
  assert.equal((await api(a, 'mailTimes', { times: [at, at] })).count, 1)
  assert.equal((await api(a, 'mailTimes', { times: [] })).count, 0)
  await api(a, 'mailTimes', { times: [at] })
  const oldClock = Date.now
  try {
    Date.now = () => at + 500
    server.collectMail()
    server.collectMail()
  } finally {
    Date.now = oldClock
  }
  assert.equal(mail.length, 1)
  assert.ok(mail[0].message.startsWith('A quiet moment'))
  await api(a, 'mailStop')
  await api(a, 'backup', { archive: 'UEsDBA==' })
  assert.equal((await api(a, 'restore')).archive, 'UEsDBA==')
  await api(b, 'restore', {}, 400)
  const space = (await api(a, 'create', { name: 'Shared walks', kind: 'Family' })).spaces[0].id
  const post = { space, text: 'In the park', date: '2026-12-01', image: '' }
  await api(a, 'post', post)
  for (const role of ['viewer', 'contributor']) {
    await api(a, 'invite', { space, recipient: 'wren', role })
    const q = await api(b, 'spaces')
    assert.equal(q.spaces.length, 0)
    const view = await api(b, 'respond', { id: q.invites[0].id, accept: true })
    assert.equal(view.spaces[0].posts[0].text, post.text)
    await api(b, 'post', post, role === 'viewer' ? 400 : 200)
    if (role === 'viewer') await api(a, 'remove', { space, name: 'wren' })
    else await api(b, 'leave', { space })
    assert.equal((await api(b, 'spaces')).spaces.length, 0)
  }
  const image = readFileSync(new URL('../assets/icon.png', import.meta.url), 'base64')
  const { id } = await api(a, 'link', { recipient: 'wren', image, days: 1, code: 'dandelions' })
  const view = () => fetch(base + 'view/' + id, { method: 'POST', body: 'code=dandelions' })
  assert.equal((await view()).headers.get('Content-Type'), 'image/png')
  assert.equal((await api(b, 'links')).links.length, 0)
  await api(a, 'revoke', { id })
  assert.equal((await view()).status, 400)
  const short = await api(a, 'link', { recipient: 'wren', image, days: 1 })
  const clock = Date.now
  try {
    Date.now = () => clock() + 90000000
    assert.equal((await fetch(base + 'view/' + short.id)).status, 400)
  } finally {
    Date.now = clock
  }

  const delivery = {
    recipient: 'wren',
    opens: Date.now() + 60000,
    body: 'Tea together in December.',
  }
  const scheduled = await api(a, 'digest', delivery)
  assert.equal((await api(b, 'mailbox')).inbox.length, 0)
  await api(a, 'cancelDigest', { id: scheduled.outbox[0].id })
  await api(a, 'digest', { ...delivery, opens: Date.now() })
  const inbox = (await api(b, 'mailbox')).inbox
  assert.equal(inbox[0].body, delivery.body)
  await api(b, 'unsubscribe', { id: inbox[0].id })
  await api(a, 'digest', delivery, 400)
  const print = { destination: 'Lahore', format: 'A5', pages: 10, reference: 'december' }
  const quote = await api(a, 'estimate', print)
  assert.equal(quote.total, 1220)
  const proof = { ...print, cents: quote.total, pdf: 'JVBERi0xLjQK', accepted: true }
  await api(a, 'trialPrint', { ...proof, accepted: false }, 400)
  await api(a, 'trialPrint', proof)
  const result = await api(a, 'trialPrint', proof)
  assert.equal(result.orders.length, 1)
  assert.equal((await api(b, 'trialOrders')).orders.length, 0)
  await api(a, 'trialCancel', { id: result.orders[0].id })
  const gift = {
    recipient: 'wren',
    due: Date.now(),
    accepted: true,
    cents: 2999,
    reference: 'year-1',
  }
  await api(a, 'trialGift', { ...gift, cents: 0 }, 400)
  await api(a, 'trialGift', gift)
  const received = (await api(b, 'trialOrders')).orders[0]
  assert.equal(received.status, 'reserved')
  const redeemer = await api(b, 'trialRedeem', { id: received.id })
  assert.ok(redeemer.orders[0].expires > Date.now())
  await api(b, 'trialRedeem', { id: received.id }, 400)
  await api(b, 'restore', {}, 400)
  await api(a, 'delete')
  await api(a, 'spaces', {}, 400)
  const slides = [0, 1].map((i) => ({
    photo:
      'data:image/jpeg;base64,' +
      readFileSync(new URL('../assets/' + i + '.jpg', import.meta.url), 'base64'),
    date: 'December 2026',
    text: i ? 'Two cups of chai.' : 'A walk in the hills.',
    audio: i ? readFileSync(new URL('../assets/chai.wav', import.meta.url), 'base64') : undefined,
  }))
  if (process.env.LD_DICTATION === '1') {
    const transcription = await api(b, 'transcribe', { audio: slides[1].audio })
    assert.ok(transcription.text.length > 0)
  }
  const film = await api(b, 'movie', { slides, seconds: 3, tint: 'Night' })
  const out = process.env.LD_MOVIE || 'test-film.mp4'
  writeFileSync(out, Buffer.from(film.file, 'base64'))
  const meta = JSON.parse(
    execFileSync(
      ffprobe.path,
      [
        '-v',
        'error',
        '-show_entries',
        'stream=codec_name,width,height,duration',
        '-of',
        'json',
        out,
      ],
      { windowsHide: true },
    ),
  )
  assert.deepEqual(
    meta.streams.map((s) => s.codec_name),
    ['h264', 'aac'],
  )
  assert.equal(meta.streams[0].width, 720)
  assert.ok(+meta.streams[0].duration >= 5.9)
  console.log(meta.streams)
  if (!process.env.LD_MOVIE) unlinkSync(out)
})
