// In-app digests are deliberate, revocable snapshots. Service time gates the inbox.
export function deliveries(action, d, me, now, { id, get, run, all, ensure, field, transaction }) {
  const resolve = () => {
    const name = field(d.recipient, 50).toLowerCase()
    ensure(name !== me && !get('SELECT 1 FROM declines WHERE sender=? AND recipient=?', me, name))
    return name
  }
  if (action === 'digest') {
    const name = resolve()
    ensure(Number.isSafeInteger(d.opens) && d.opens > 0)
    run('INSERT INTO deliveries VALUES(?,?,?,?,?)', id(), me, name, d.opens, field(d.body, 10000))
  }
  if (action === 'redirect')
    run(
      'UPDATE deliveries SET recipient=? WHERE id=? AND sender=? AND opens>?',
      resolve(),
      d.id,
      me,
      now,
    )
  if (action === 'cancelDigest') run('DELETE FROM deliveries WHERE id=? AND sender=?', d.id, me)
  if (action === 'unsubscribe')
    transaction(() => {
      const { sender } = get(
        'SELECT sender FROM deliveries WHERE id=? AND recipient=? AND opens<=?',
        d.id,
        me,
        now,
      )
      run('INSERT OR IGNORE INTO declines VALUES(?,?)', sender, me)
      run('DELETE FROM deliveries WHERE sender=? AND recipient=?', sender, me)
    })
  return {
    outbox: all('SELECT * FROM deliveries WHERE sender=? ORDER BY opens DESC', me),
    inbox: all('SELECT * FROM deliveries WHERE recipient=? AND opens<=? ORDER BY opens DESC', me, now),
  }
}

// Only enabled on an explicitly started local test server. No payment or fulfilment APIs.
// A test receipt only exercises the workflow. It never unlocks a real edition.
export function trials(action, d, me, now, { id, get, run, all, ensure, field, enabled }) {
  ensure(enabled)
  const dollar = 100,
    day = 86400000
  if (action === 'estimate' || action === 'trialPrint') {
    ensure(
      ['A4', 'A5'].includes(d.format) && Number.isInteger(d.pages) && d.pages >= 2 && d.pages <= 600,
    )
    const destination = field(d.destination, 80)
    const paper = d.pages * (d.format === 'A5' ? 12 : 20) + 6 * dollar,
      shipping = 5 * dollar
    const quote = { paper, shipping, total: paper + shipping, eta: now + 10 * day }
    if (action === 'estimate') return quote
    ensure(d.cents === quote.total && d.pdf?.startsWith('JVBER') && d.accepted === true)
    // The fixture discards the PDF after validating the request.
    run(
      "INSERT INTO trials VALUES(?,?,NULL,'print',?,?,?,'proof accepted',NULL,?) ON CONFLICT(buyer,reference) DO NOTHING",
      id(),
      me,
      quote.eta,
      d.format + ' · ' + d.pages + ' pages · ' + destination,
      d.cents,
      field(d.reference),
    )
  }
  if (action === 'trialGift') {
    const recipient = field(d.recipient, 50).toLowerCase()
    ensure(
      recipient !== me &&
        d.cents === 2999 &&
        d.accepted === true &&
        Number.isSafeInteger(d.due) &&
        d.due > 0,
    )
    run(
      "INSERT INTO trials VALUES(?,?,?,'gift',?,?,?,'reserved',NULL,?) ON CONFLICT(buyer,reference) DO NOTHING",
      id(),
      me,
      recipient,
      d.due,
      field(d.note || 'A year of LittleDays', 500),
      2999,
      field(d.reference),
    )
  }
  if (action === 'trialCancel')
    run(
      "UPDATE trials SET status='cancelled' WHERE buyer=? AND id=? AND status IN ('reserved','proof accepted')",
      me,
      d.id,
    )
  if (action === 'trialRedeem') {
    ensure(
      run(
        "UPDATE trials SET status='redeemed',expires=? WHERE recipient=? AND id=? AND status='reserved' AND due<=?",
        now + 365 * day,
        me,
        d.id,
        now,
      ).changes === 1,
    )
  }
  return {
    orders: all(
      "SELECT * FROM trials WHERE buyer=? OR (recipient=? AND due<=? AND status!='cancelled') ORDER BY rowid DESC",
      me,
      me,
      now,
    ),
  }
}
