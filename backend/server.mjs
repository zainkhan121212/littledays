import { createServer } from 'node:http'
import { DatabaseSync } from 'node:sqlite'
import { randomBytes, createHash, scryptSync, timingSafeEqual } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { mailAction, pickup, drain } from './email.mjs'
import { deliveries, trials } from './delivery.mjs'
import { transcribe } from './transcript.mjs'
import { render } from './movie.mjs'
const id = () => randomBytes(24).toString('hex')
const digest = (s) => createHash('sha256').update(s).digest('hex')
const hash = (pass, salt = id()) => salt + '.' + scryptSync(pass, salt, 64).toString('hex')
const verify = (p, h) => timingSafeEqual(Buffer.from(hash(p, h.split('.')[0])), Buffer.from(h))
function ensure(condition) {
  if (!condition) throw Error('Unavailable')
}
function field(s, max = 100) {
  ensure(typeof s === 'string' && s.trim() && s.length <= max)
  return s.trim()
}
const day = 86400000
export function service(path, enabled = false, dispatch = null) {
  const db = new DatabaseSync(path)
  db.exec(readFileSync(new URL('001.sql', import.meta.url), 'utf8'))
  db.exec(readFileSync(new URL('002.sql', import.meta.url), 'utf8'))
  db.exec(readFileSync(new URL('003.sql', import.meta.url), 'utf8'))
  const run = (sql, ...args) => db.prepare(sql).run(...args)
  const get = (sql, ...args) => db.prepare(sql).get(...args)
  const all = (sql, ...args) => db.prepare(sql).all(...args)
  function transaction(fn) {
    db.exec('BEGIN')
    try {
      const out = fn()
      db.exec('COMMIT')
      return out
    } catch (e) {
      db.exec('ROLLBACK')
      throw e
    }
  }
  function route(action, d, token, signal) {
    const now = Date.now()
    run('DELETE FROM links WHERE expires<=?', now)
    run('DELETE FROM sessions WHERE expires<=?', now)
    if (action === 'register' || action === 'login') {
      const name = field(d.name, 254).trim().toLowerCase(),
        pass = field(d.password, 256)
      ensure(
        (/^[a-z0-9_.-]{3,50}$/.test(name) || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(name)) &&
          pass.length >= 12,
      )
      if (action === 'register')
        run('INSERT INTO users(name,password) VALUES(?,?)', name, hash(pass))
      else ensure(verify(pass, get('SELECT password FROM users WHERE name=?', name).password))
      const value = id()
      run('INSERT INTO sessions VALUES(?,?,?)', digest(value), name, now + 30 * day)
      return { token: value }
    }
    const me = get('SELECT user FROM sessions WHERE token=?', digest(token))?.user
    ensure(me)
    const helpers = { id, get, run, all, ensure, field, transaction, enabled, dispatch, digest }
    if (['mailStart', 'mailStop', 'mailVerify', 'mailTimes', 'mailState'].includes(action))
      return mailAction(action, me, d, now, helpers)
    if (['digest', 'redirect', 'cancelDigest', 'unsubscribe', 'mailbox'].includes(action))
      return deliveries(action, d, me, now, helpers)
    if (
      ['trialOrders', 'estimate', 'trialPrint', 'trialGift', 'trialRedeem', 'trialCancel'].includes(
        action,
      )
    )
      return trials(action, d, me, now, helpers)
    switch (action) {
      case 'logout':
        run('DELETE FROM reminder_email WHERE owner=?', me)
        run('DELETE FROM sessions WHERE token=?', digest(token))
        return {}
      case 'delete':
        run('DELETE FROM users WHERE name=?', me)
        return {}
      case 'backup':
        ensure(typeof d.archive === 'string' && d.archive.startsWith('UEs'))
        run('UPDATE users SET archive=? WHERE name=?', d.archive, me)
        return {}
      case 'restore': {
        const b = get('SELECT archive FROM users WHERE name=?', me)
        ensure(b?.archive)
        return b
      }
      case 'transcribe':
        return transcribe(d, signal)
      case 'movie':
        return render(d, signal)
      case 'link': {
        ensure(
          [1, 7, 30].includes(d.days) &&
            d.image.startsWith('iVBOR') &&
            (!d.code || d.code.length >= 8),
        )
        const key = id()
        run(
          'INSERT INTO links VALUES(?,?,?,?,?,?)',
          key,
          me,
          field(d.recipient),
          now + d.days * day,
          d.code ? hash(field(d.code, 256)) : null,
          d.image,
        )
        return { id: key }
      }
      case 'links':
        return { links: all('SELECT id,recipient,expires FROM links WHERE owner=?', me) }
      case 'revoke':
        run('DELETE FROM links WHERE id=? AND owner=?', d.id, me)
        return {}
    }
    const s = d.space || '',
      membership = get('SELECT role FROM members WHERE name=? AND space=?', me, s)?.role
    switch (action) {
      case 'create':
        transaction(() => {
          const key = id()
          run('INSERT INTO spaces VALUES(?,?,?,?)', key, field(d.name), field(d.kind), me)
          run('INSERT INTO members VALUES(?,?,?)', key, me, 'owner')
        })
        break
      case 'invite': {
        ensure(membership === 'owner')
        const target = field(d.recipient).toLowerCase()
        ensure(!get('SELECT role FROM members WHERE space=? AND name=?', s, target))
        run('INSERT INTO invites VALUES(?,?,?,?)', id(), s, target, d.role)
        break
      }
      case 'respond':
        transaction(() => {
          const inv = get(
            'SELECT i.*,s.owner FROM invites i JOIN spaces s ON s.id=i.space WHERE i.id=?',
            d.id,
          )
          ensure(inv && (inv.recipient === me || (!d.accept && inv.owner === me)))
          if (d.accept) run('INSERT INTO members VALUES(?,?,?)', inv.space, me, inv.role)
          run('DELETE FROM invites WHERE id=?', inv.id)
        })
        break
      case 'remove':
        ensure(membership === 'owner' && d.name !== me)
        run('DELETE FROM members WHERE space=? AND name=?', s, d.name)
        break
      case 'leave':
        ensure(membership && membership !== 'owner')
        run('DELETE FROM members WHERE space=? AND name=?', s, me)
        break
      case 'post':
        ensure(
          ['owner', 'contributor'].includes(membership) &&
            /^\d{4}-\d\d-\d\d$/.test(d.date) &&
            (!d.image || d.image.startsWith('data:image/jpeg;base64,')),
        )
        run('INSERT INTO posts VALUES(?,?,?,?,?,?)', id(), s, me, d.date, d.text, d.image)
        break
      case 'unpost':
        ensure(membership)
        run(
          'DELETE FROM posts WHERE space=? AND id=? AND (author=? OR ?=1)',
          s,
          d.id,
          me,
          Number(membership === 'owner'),
        )
        break
      case 'spaces':
        break
      default:
        throw Error()
    }
    const spaces = all(
      'SELECT s.*,m.role FROM spaces s JOIN members m ON m.space=s.id WHERE m.name=?',
      me,
    ).map((x) => ({
      ...x,
      members: all('SELECT name,role FROM members WHERE space=?', x.id),
      posts: all('SELECT * FROM posts WHERE space=? ORDER BY date', x.id),
    }))
    const invites = all(
      'SELECT i.*,s.name,s.owner=? AS owner FROM invites i JOIN spaces s ON s.id=i.space WHERE i.recipient=? OR s.owner=?',
      me,
      me,
      me,
    )
    return { spaces, invites }
  }
  const server = createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    try {
      const abort = new AbortController()
      res.on('close', () => {
        if (!res.writableEnded) abort.abort()
      })
      let len = 0
      const buffers = []
      for await (const chunk of req) {
        len += chunk.length
        ensure(len < 96 * 1024 * 1024)
        buffers.push(chunk)
      }
      const body = Buffer.concat(buffers).toString()
      if (req.url.startsWith('/view/')) {
        const item = get(
          'SELECT pass,image FROM links WHERE id=? AND expires>?',
          req.url.slice(6),
          Date.now(),
        )
        ensure(item)
        if (item.pass && req.method === 'GET') {
          res.setHeader('Content-Type', 'text/html')
          res.end(
            '<title>LittleDays</title><form method="post"><label>Passphrase <input type="password" name="code"></label><button>Open card</button></form>',
          )
          return
        }
        if (item.pass) ensure(verify(field(new URLSearchParams(body).get('code'), 256), item.pass))
        res.setHeader('Content-Type', 'image/png')
        res.end(Buffer.from(item.image, 'base64'))
        return
      }
      ensure(req.method === 'POST')
      const out = await route(
        req.url.slice(1),
        JSON.parse(body),
        (req.headers.authorization || '').replace(/^Bearer /, ''),
        abort.signal,
      )
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify(out))
    } catch {
      res.writeHead(400)
      res.end('Unavailable')
    }
  })
  server.collectMail = () => drain(Date.now(), { run, all, dispatch })
  const timer = setInterval(server.collectMail, 30000)
  timer.unref()
  server.on('close', () => {
    clearInterval(timer)
    db.close()
  })
  return server
}
if (import.meta.main)
  service(
    process.env.LD_STORAGE || 'private.sqlite',
    process.env.LD_TEST_ORDERS === '1',
    pickup(process.env.LD_PICKUP_DIR, id),
  ).listen(Number(process.env.PORT || 8787), '127.0.0.1')
