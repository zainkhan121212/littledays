export type Media = {
  file: string
  kind: 'photo' | 'video' | 'voice'
  hash?: string
  taken?: string
  from?: number
  to?: number
}
export type Memory = {
  id: string
  date: string
  text: string
  created: string
  zone: string
  media: Media[]
  tags: string[]
  groups: string[]
  title?: string
  mood?: string
  person?: string
  place?: string
  lat?: number
  lng?: number
  songTitle?: string
  songArtist?: string
  dayPhase?: import('./scene/moment').Phase
  weatherKind?: import('./scene/moment').Weather
  weatherSource?: 'user' | 'auto'
  tempC?: number
  isDay?: boolean
  needsWeather?: boolean
  weatherPlace?: string
  song?: string
  weather?: string
  hidden?: boolean
  fav?: boolean
  snooze?: string
  parent?: string
  sticker?: string
}
export type Letter = {
  id: string
  source?: string
  question: string
  written: string
  due: string
  hidden?: boolean
  replies: { date: string; text: string; media: Media[]; created: string }[]
}
export type Design = {
  title?: string
  note?: string
  end?: string
  style?: string
  font?: string
  cover?: string
  coverPhoto?: Media
  order?: string[]
  omit?: string[]
  /** Design version. 2 = template designs from the book studio. Absent = original. */
  v?: number
  /** A template id from src/templates.ts. Absent = Original with `style`. */
  template?: string
  /** Template tweaks: type, sizes, spacing, alignment, paper and accent. */
  overrides?: DesignOverrides
  /** Crop for the cover photo (upload or from this book) and title position. */
  coverCrop?: CoverCrop
  /** Which photo of the cover entry (index among its photos). */
  coverIndex?: number
  /** The person chose the garden explicitly (templates that lead with a photo). */
  garden?: boolean
}
export type CoverCrop = {
  /** Focal point, 0..1 from the left / top. */
  x?: number
  y?: number
  /** 1..3 */
  zoom?: number
  fit?: 'fill' | 'fit'
  title?: 'auto' | 'top' | 'middle' | 'bottom'
}
export type DesignOverrides = {
  title?: string
  body?: string
  titleScale?: number
  bodyScale?: number
  spacing?: 'tight' | 'normal' | 'airy'
  align?: 'left' | 'center' | 'justify'
  paper?: string
  accent?: string
}
export type Prefs = {
  vibration?: boolean
  sounds?: boolean
  ambience?: boolean
  reduce?: boolean
  localWeather?: boolean
  weatherAsked?: boolean
  theme: string
  accent: string
  font: string
  labels: boolean
  palette: string
  paper: string
  style: string
  name: string
  alerts: boolean
  time: string
  weekdays: number[]
  quietFrom: string
  quietTo: string
  skip: boolean
  paused: string
  events: string[]
  birthday: string
  anniversary: string
  widget?: string
  /** Painted backdrop: 'auto' (follows the sky) or a scene id from src/scene/moment.ts. */
  scene?: string
}
export type Child = { id: string; alias: string; birth: string; entries: string[] }
export type Journal = {
  children?: Child[]
  id: string
  identity: string
  entries: Memory[]
  drafts: Memory[]
  letters: Letter[]
  covers: Record<string, string>
  groups: string[]
  sensitive: string[]
  designs: Record<string, Design>
  prefs: Prefs
  /** How each month grows (YYYY-MM): a theme or a painted picture. Absent = flower garden. */
  looks?: Record<string, import('./month/look').Look>
}
export const moods = ['Happy', 'Calm', 'Excited', 'Neutral', 'Sad', 'Angry', 'Anxious']
export const colors = ['#FFC850', '#8ac4ac', '#F59C71', '#BAADA1', '#8badde', '#D97670', '#BE9DCE']
export const themes = [
  'Botanical',
  'Editorial',
  'Minimal',
  'Vintage film',
  'Handwritten',
  'Scrapbook',
  'Cinematic',
]
export const pad = (n: number) => String(n).padStart(2, '0')
export const iso = (d = new Date()) =>
  [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join('-')
export const at = (s: string) => new Date(s + 'T12:00:00')
export const valid = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && iso(at(s)) === s
export const validTime = (s: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s)
export function plus(s: string, days = 0, months = 0) {
  const d = at(s),
    day = d.getDate()
  d.setDate(1)
  d.setMonth(d.getMonth() + months)
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
  d.setDate(Math.min(day, last) + days)
  return iso(d)
}
export const month = (s: string, n = 0) => plus(s.slice(0, 7) + '-01', 0, n).slice(0, 7)
export const countDays = (m: string) => +plus(month(m, 1) + '-01', -1).slice(-2)
export const pretty = (s: string, short = false) =>
  s.length === 4
    ? s
    : s
      ? at(s.length === 7 ? s + '-01' : s).toLocaleDateString('en-GB', {
          day: s.length === 10 ? 'numeric' : undefined,
          month: short ? 'short' : 'long',
          year: short ? undefined : 'numeric',
        })
      : 'Undated'
export const id = () => Date.now().toString(36) + '-' + Math.random().toString(36).slice(2)
export const fresh = (date: string, text = ''): Memory => ({
  date,
  text,
  id: id(),
  media: [],
  tags: [],
  groups: [],
  created: new Date().toISOString(),
  zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
})
export const empty = (key = 'personal'): Journal => ({
  id: key,
  identity: key === 'sample' ? 'demo' : id(),
  entries: [],
  drafts: [],
  letters: [],
  covers: {},
  groups: ['Family', 'Travel', 'Study', 'Work', 'Achievements', 'Small rituals'],
  sensitive: [],
  designs: {},
  prefs: {
    theme: 'System',
    accent: '#186248',
    font: 'Fraunces',
    labels: true,
    palette: 'Meadow',
    style: 'Botanical',
    paper: 'Ivory',
    name: '',
    alerts: false,
    time: '20:00',
    weekdays: [0, 1, 2, 3, 4, 5, 6],
    quietFrom: '22:00',
    quietTo: '07:00',
    skip: true,
    paused: '',
    events: ['Daily', 'Letters'],
    birthday: '',
    anniversary: '',
  },
})
export function sample() {
  const j = empty('sample')
  const dates = [1, 2, 4, 5, 7, 8, 10, 11, 13]
    .map((n) => '2026-12-' + pad(n))
    .concat(['2026-11-14', '2026-11-22', '2025-12-14'])
  j.entries = dates.map((date, i) => {
    const texts = [
      'The mountains came out just as we were leaving.',
      'Two cups. Three hours. No phones.',
      'A sail the size of my thumbnail.',
      'Ammi left a bag of kinnows by the door.',
      'The whole street smelled like rain.',
      'The last flowers from the balcony.',
      'We took the wrong turn and found this door.',
      'He slept through the doorbell. Twice.',
      'We stayed until the last bit of orange disappeared.',
      'Over chai, Subhan made me promise to apply for that job.',
      'A long walk before breakfast.',
      'آج کی چائے  •  Tea with my sister.',
    ]
    const e = fresh(date, texts[i])
    if ([0, 1, 4, 8].includes(i)) {
      e.weatherKind = i === 4 ? 'rain' : i === 1 ? 'cloudy' : 'clear'
      e.weather = i === 4 ? 'Rainy' : i === 1 ? 'Cloudy' : 'Sunny'
      e.weatherSource = 'user'
      e.dayPhase = i === 8 ? 'sunset' : i === 4 ? 'night' : 'day'
      if (i === 1 || i === 4) e.song = e.songTitle = i === 1 ? 'Chai at the window' : 'بارش'
    }
    e.id = 'sample' + i
    e.created = date + 'T08:00:00Z'
    e.media = [{ file: 'sample:' + [0, 1, 2, 3, 4, 5, 6, 7, 8, 1, 0, 1][i], kind: 'photo' }]
    if (i === 1) e.media.push({ file: 'sample:9', kind: 'voice' })
    e.person = [1, 9].includes(i) ? 'Subhan' : ''
    e.place = i === 0 ? 'Hunza' : [1, 4, 6, 9].includes(i) ? 'Lahore' : ''
    if (e.place) {
      e.lat = i ? 31.58 : 36.32
      e.lng = i ? 74.32 : 74.65
    }
    e.fav = i % 4 === 0
    e.groups = [j.groups[i % 2 ? 5 : 1]]
    e.tags = [i % 2 ? 'home' : 'outside']
    e.mood = moods[[1, 0, 1, 2, 4, 3, 2, 0, 1, 6, 1, 0][i]]
    return e
  })
  j.letters = [
    {
      id: 'chai',
      source: 'sample9',
      written: '2026-11-14',
      question: j.entries[9].text + ' Did I do it?',
      due: '2026-12-14T08:00',
      replies: [],
    },
  ]
  return j
}
export const sort = (a: Memory, b: Memory) =>
  a.date.localeCompare(b.date) || a.created.localeCompare(b.created)
export const unique = <T>(a: T[]) => Array.from(new Set(a))
export const toggle = <T>(a: T[], x: T) => (a.includes(x) ? a.filter((y) => y !== x) : [...a, x])
export const dates = (entries: Pick<Memory, 'date'>[], prefix = '') =>
  unique(entries.map((e) => e.date).filter((d) => valid(d) && d.startsWith(prefix))).sort()
export const visible = (j: Journal, today: string) =>
  j.entries
    .filter((e) => !e.hidden && !j.sensitive.includes(e.date) && (!e.snooze || e.snooze <= today))
    .sort(sort)
export const available = (j: Journal, items: Memory[]) =>
  j.letters.filter(
    (l) =>
      !l.hidden &&
      !j.sensitive.includes(l.written) &&
      (!l.source || items.some((e) => e.id === l.source)),
  )
export const cover = (j: Journal, date: string) =>
  j.entries.find((e) => e.date === date && e.id === j.covers[date]) ||
  j.entries.find((e) => e.date === date)
export function save(j: Journal, e: Memory, today: string) {
  if (!valid(e.date) || e.date > today || !(e.text.trim() || e.media.length))
    throw Error('Check the date and add words or media.')
  const entries = [...j.entries.filter((x) => x.id !== e.id), e]
  const covers = Object.fromEntries(
    Object.entries(j.covers).filter(([d, k]) => k !== e.id || d === e.date),
  )
  return { ...j, entries, covers, drafts: j.drafts.filter((x) => x.id !== e.id) }
}
export function remove(j: Journal, key: string) {
  return {
    ...j,
    entries: j.entries.filter((e) => e.id !== key),
    letters: j.letters.filter((l) => l.source !== key),
    covers: Object.fromEntries(Object.entries(j.covers).filter(([, v]) => v !== key)),
  }
}
export function ordered(items: Memory[], keys: string[] = []) {
  return [...items].sort(
    (a, b) =>
      (keys.indexOf(a.id) + 1 || Infinity) - (keys.indexOf(b.id) + 1 || Infinity) || sort(a, b),
  )
}
export function pages(j: Journal, period: string, today: string) {
  const d = j.designs[period] ?? {}
  return ordered(
    visible(j, today).filter((e) => e.date.startsWith(period) && !d.omit?.includes(e.id)),
    d.order,
  )
}
export function move<T>(a: T[], i: number, n: number) {
  const b = [...a]
  if (i + n >= 0 && i + n < a.length) b.splice(i + n, 0, ...b.splice(i, 1))
  return b
}
export function slot(day: number) {
  const k = [
    5, 11, 3, 24, 8, 28, 14, 19, 7, 1, 17, 25, 21, 15, 2, 6, 18, 9, 22, 4, 12, 26, 20, 0, 13, 23,
    27, 16, 10, 29, 30,
  ][day - 1]
  return {
    x: 5 + ((k % 11) + (k >= 22 ? 0.8 : k >= 11 ? 0.32 : 0)) * 8.7,
    y: 56 + Math.floor(k / 11) * 13 + ((k * 7) % 5),
  }
}
export function duplicate(j: Journal, e: Memory) {
  return [...j.entries, ...j.drafts].some(
    (x) => x.id !== e.id && x.media.some((m) => m.hash && m.hash === e.media[0]?.hash),
  )
}
export const tokens = (s: string) =>
  unique(
    s
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean),
  )
export type Filter = {
  words?: string
  person?: string
  place?: string
  tag?: string
  mood?: string
  media?: string
  group?: string
  fav?: boolean
  start?: string
  end?: string
}
export function matches(e: Memory, f: Filter) {
  const contains = (s = '', q = '') => s.toLocaleLowerCase().includes(q.trim().toLocaleLowerCase())
  return (
    contains(
      [e.text, e.title, e.person, e.place, e.song, e.songTitle, e.songArtist, ...e.tags].join(' '),
      f.words,
    ) &&
    contains(e.person, f.person) &&
    contains(e.place, f.place) &&
    contains(e.tags.join(' '), f.tag) &&
    (!f.mood || e.mood === f.mood) &&
    (!f.media || (f.media === 'text' ? !!e.text : e.media.some((m) => m.kind === f.media))) &&
    (!f.fav || e.fav) &&
    (!f.group || e.groups.includes(f.group)) &&
    (!f.start || e.date >= f.start) &&
    (!f.end || e.date <= f.end)
  )
}
export function quantity(n: number, one: string, many = one + 's') {
  return n + ' ' + (n === 1 ? one : many)
}
/** A day remains open until local midnight. Work in calendar dates across DST. */
export function streakOf(entries: { date: string }[], today: string) {
  const kept = new Set(entries.map((e) => e.date))
  let d = kept.has(today) ? today : plus(today, -1),
    n = 0
  while (kept.delete(d)) {
    n++
    d = plus(d, -1)
  }
  return n
}
/**
 * What deleting one whole date would touch. Only moments dated `date` are removed.
 * Letters written about them stay (with their replies) but lose the link.
 */
export function dayImpact(j: Journal, date: string) {
  const ids = j.entries.filter((e) => e.date === date).map((e) => e.id)
  const letters = j.letters.filter((l) => l.source && ids.includes(l.source))
  return {
    ids,
    letters: letters.length,
    replies: letters.reduce((n, l) => n + l.replies.length, 0),
    children: j.entries.filter((e) => e.parent && ids.includes(e.parent) && e.date !== date).length,
  }
}
export type DayRemoval = {
  identity: string
  date: string
  removed: Memory[]
  /** Letter id → source moment id it pointed at. */
  letters: Record<string, string>
  /** Moment id on another date → parent moment id it pointed at. */
  parents: Record<string, string>
  cover?: string
  widget?: string
  designs: Record<string, { order?: string[]; omit?: string[]; cover?: string }>
}
/** Removes every moment on `date` in one step, returning what Undo needs. */
export function removeDay(j: Journal, date: string, expected: string[]) {
  const ids = j.entries.filter((e) => e.date === date).map((e) => e.id)
  // The day changed since the person confirmed: never delete something they did not see.
  if (!ids.length || ids.length !== expected.length || ids.some((x) => !expected.includes(x)))
    throw Error('changed')
  const gone = new Set(ids),
    undo: DayRemoval = {
      identity: j.identity,
      date,
      removed: j.entries.filter((e) => gone.has(e.id)),
      letters: {},
      parents: {},
      cover: j.covers[date],
      widget: j.prefs.widget && gone.has(j.prefs.widget) ? j.prefs.widget : undefined,
      designs: {},
    }
  const letters = j.letters.map((l) => {
    if (!l.source || !gone.has(l.source)) return l
    undo.letters[l.id] = l.source
    const { source: _, ...rest } = l
    return rest
  })
  const entries = j.entries
    .filter((e) => !gone.has(e.id))
    .map((e) => {
      if (!e.parent || !gone.has(e.parent)) return e
      undo.parents[e.id] = e.parent
      const { parent: _, ...rest } = e
      return rest
    })
  const designs: Journal['designs'] = {}
  for (const [k, d] of Object.entries(j.designs)) {
    const touched =
      d.order?.some((x) => gone.has(x)) || d.omit?.some((x) => gone.has(x)) || gone.has(d.cover || '')
    if (!touched) {
      designs[k] = d
      continue
    }
    undo.designs[k] = { order: d.order, omit: d.omit, cover: d.cover }
    designs[k] = {
      ...d,
      order: d.order?.filter((x) => !gone.has(x)),
      omit: d.omit?.filter((x) => !gone.has(x)),
      cover: d.cover && gone.has(d.cover) ? undefined : d.cover,
    }
  }
  const covers = { ...j.covers }
  delete covers[date]
  const next: Journal = {
    ...j,
    entries,
    letters,
    designs,
    covers,
    prefs: undo.widget ? { ...j.prefs, widget: undefined } : j.prefs,
  }
  return { next, undo }
}
/** Puts a removed day back without rolling back anything edited since. */
export function restoreDay(j: Journal, undo: DayRemoval) {
  if (j.identity !== undo.identity) throw Error('Different journal')
  const present = new Set(j.entries.map((e) => e.id))
  const back = undo.removed.filter((e) => !present.has(e.id))
  const entries = [
    ...j.entries.map((e) =>
      undo.parents[e.id] && !e.parent ? { ...e, parent: undo.parents[e.id] } : e,
    ),
    ...back,
  ]
  const letters = j.letters.map((l) =>
    undo.letters[l.id] && !l.source ? { ...l, source: undo.letters[l.id] } : l,
  )
  const designs = { ...j.designs }
  for (const [k, old] of Object.entries(undo.designs)) {
    const d = designs[k]
    if (!d) continue
    designs[k] = {
      ...d,
      // Re-insert at the original positions only when the order has not been edited since.
      order: old.order && d.order && d.order.length + back.length === old.order.length ? old.order : d.order,
      omit: unique([...(d.omit || []), ...(old.omit || []).filter((x) => back.some((e) => e.id === x))]),
      cover: d.cover ?? old.cover,
    }
  }
  const covers = { ...j.covers }
  if (undo.cover && !covers[undo.date]) covers[undo.date] = undo.cover
  return {
    ...j,
    entries,
    letters,
    designs,
    covers,
    prefs: undo.widget && !j.prefs.widget ? { ...j.prefs, widget: undo.widget } : j.prefs,
  }
}
