import { randomInt } from 'node:crypto'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
// An operator-controlled pickup directory. This service never sends network mail.
export function pickup(folder, id) {
  if (!folder) return null
  return ({ address, subject, message }) =>
    writeFileSync(
      join(folder, id() + '.eml'),
      [
        'To: ' + address,
        'Subject: ' + subject,
        'Content-Type: text/plain; charset=utf-8',
        '',
        '' + message,
        '',
      ].join('\r\n'),
      { mode: 0o600, flag: 'wx' },
    )
}
export function mailAction(
  action,
  me,
  d,
  now,
  { run, all, get, ensure, field, digest, transaction, dispatch },
) {
  ensure(dispatch)
  const current = () => get('SELECT * FROM reminder_email WHERE owner=?', me)
  const row = current()
  if (action === 'mailStop') run('DELETE FROM reminder_email WHERE owner=?', me)
  if (action === 'mailStart') {
    const address = field(d.address, 254).toLowerCase()
    ensure(/^[a-z0-9_.+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(address) && (!row || now - row.issued >= 60000))
    const code = String(randomInt(100000, 1000000))
    transaction(() => {
      run('INSERT OR REPLACE INTO reminder_email VALUES(?,?,?,0,?,0)', me, address, digest(code), now)
      dispatch({
        address,
        subject: 'LittleDays email confirmation',
        message:
          'Enter ' +
          code +
          ' in LittleDays within 10 minutes. If you did not request reminders, ignore this message.',
      })
    })
  }
  if (action === 'mailVerify') {
    ensure(row && !row.verified && row.issued > now - 600000 && row.attempts < 5)
    run('UPDATE reminder_email SET attempts=attempts+1 WHERE owner=?', me)
    ensure(digest(field(d.code, 6)) === row.code)
    run('UPDATE reminder_email SET verified=1,code=NULL WHERE owner=?', me)
  }
  if (action === 'mailTimes') {
    ensure(row?.verified && Array.isArray(d.times) && d.times.length <= 60)
    transaction(() => {
      run('DELETE FROM reminder_jobs WHERE owner=?', me)
      for (const t of d.times) {
        ensure(Number.isSafeInteger(t))
        if (t > now && t < now + 46 * 86400000)
          run('INSERT OR IGNORE INTO reminder_jobs VALUES(?,?)', me, t)
      }
    })
  }
  const fresh = current()
  return {
    address: fresh?.address || '',
    verified: !!fresh?.verified,
    count: get('SELECT COUNT(*) AS n FROM reminder_jobs WHERE owner=?', me).n,
  }
}
export function drain(now, { run, all, dispatch }) {
  if (!dispatch) return
  for (const job of all(
    'SELECT j.owner,j.due,e.address FROM reminder_jobs j JOIN reminder_email e ON j.owner=e.owner WHERE j.due<=? AND e.verified=1',
    now,
  )) {
    try {
      if (now - job.due < 3600000)
        dispatch({
          address: job.address,
          subject: 'LittleDays',
          message:
            'A quiet moment for you. Open LittleDays when you are ready. To unsubscribe, use Reminders in your journal.',
        })
      run('DELETE FROM reminder_jobs WHERE owner=? AND due=?', job.owner, job.due)
    } catch {
      /* Retry on next pickup tick, dropping stale reminders after an hour. */
    }
  }
}
