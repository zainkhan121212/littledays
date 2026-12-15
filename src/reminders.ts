import { type Journal, available, visible, iso, plus, validTime, pad, countDays, dates } from './journal'
import { lookOf } from './month/look'

/**
 * A small peek at what today's memory will grow, for the daily reminder.
 * Never mentions what was written: lock screens are public.
 */
export function peek(j: Journal, day: string) {
  const m = day.slice(0, 7),
    look = lookOf(j, m),
    left = countDays(m) - dates(j.entries, m).length,
    last = +day.slice(-2) === countDays(m)
  if (look.kind === 'picture')
    return last ? 'The last piece of your painting is waiting.' : 'A piece of this month’s painting is waiting for its colour.'
  switch (look.theme) {
    case 'tulips':
      return last ? 'Tonight the whole field can turn orange.' : 'A tulip is waiting to turn orange.'
    case 'fireflies':
      return 'One more firefly is waiting to light up.'
    case 'vine':
      return 'Your vine is ready to climb one more step.'
    default:
      return left > 0 ? 'A bud in your garden is ready to bloom.' : 'A quiet moment for you.'
  }
}
export const LETTER_BODY = 'A letter you sealed is ready to open.'
export function schedule(j: Journal, now: Date) {
  const p = j.prefs,
    today = iso(now),
    items = visible(j, today)
  if (j.id === 'sample') return []
  const list: { date: Date; route: string; body?: string }[] = []
  /** Moves a time out of quiet hours, to the moment they end. */
  function fit(when: string) {
    const d = new Date(when),
      time = when.slice(11),
      a = p.quietFrom,
      b = p.quietTo
    if (validTime(a) && validTime(b) && (a > b ? time >= a || time < b : time >= a && time < b)) {
      if (time >= a && a > b) d.setDate(d.getDate() + 1)
      d.setHours(+b.slice(0, 2), +b.slice(3), 0, 0)
    }
    return d
  }
  function add(when: string, route: string, body?: string) {
    const d = fit(when)
    if (d > now && iso(d) >= p.paused) list.push({ date: d, route, body })
  }
  // A sealed letter is a promise the person made to themselves: it always says when it opens,
  // even with daily reminders off or paused (quiet hours still hold). Never the words.
  for (const l of available(j, items))
    if (!l.replies.length) {
      const d = fit(l.due)
      if (d > now) list.push({ date: d, route: 'letter/' + l.id, body: LETTER_BODY })
    }
  if (!p.alerts || !validTime(p.time)) return list.sort((a, b) => +a.date - +b.date)
  for (let n = 0; n < 45; n++) {
    const day = plus(today, n),
      weekday = new Date(day + 'T12:00').getDay(),
      at = day + 'T' + p.time
    if (
      p.events.includes('Daily') &&
      p.weekdays.includes(weekday) &&
      (!p.skip || !j.entries.some((e) => e.date === day))
    )
      add(at, 'add', peek(j, day))
    if (p.events.includes('Sunday') && !weekday) add(at, 'explore')
    if (
      p.events.includes('Monthly') &&
      day.endsWith('-01') &&
      items.some((e) => e.date.startsWith(plus(day, -1).slice(0, 7)))
    )
      add(at, 'books')
    if (
      p.events.includes('On this day') &&
      items.some((e) => e.date.slice(4) === day.slice(4) && e.date < day)
    )
      add(at, 'explore')
    for (const key of ['birthday', 'anniversary'] as const)
      if (p[key] && day.slice(5) === p[key].slice(-5)) add(at, 'add')
  }
  return list.sort((a, b) => +a.date - +b.date).slice(0, 60)
}
