// Pure helpers for the composer: date labels, dictation text and language routing.
// No React Native imports, so tests can run them in Node.
import { at, plus, valid } from './journal'

/** "Today · Tue, 15 Dec", "Yesterday · Mon, 14 Dec", "Fri, 3 Jan 2025". */
export function dayLabel(date: string, today: string) {
  if (!valid(date)) return 'Choose a day'
  const d = at(date),
    weekday = d.toLocaleDateString('en-GB', { weekday: 'short' }),
    rest = d.toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: date.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric',
    })
  const prefix = date === today ? 'Today · ' : date === plus(today, -1) ? 'Yesterday · ' : ''
  return prefix + weekday + ', ' + rest
}
/** Spoken form for screen readers: "Tuesday 15 December 2026, today". */
export function daySpoken(date: string, today: string) {
  if (!valid(date)) return 'not chosen'
  const text = at(date).toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
  return text + (date === today ? ', today' : date === plus(today, -1) ? ', yesterday' : '')
}

export type Selection = { start: number; end: number }
export type Spoken = { text: string; cursor: number; before: string; after: string }
/**
 * Put dictated words at the cursor without replacing anything the person wrote.
 * A selection is kept: the words go after it. Spacing is added where needed.
 */
export function insertSpoken(text: string, sel: Selection | undefined, spoken: string): Spoken {
  const words = spoken.replace(/\s+/g, ' ').trim()
  const where = Math.max(0, Math.min(text.length, sel ? Math.max(sel.start, sel.end) : text.length))
  if (!words) return { text, cursor: where, before: text, after: text }
  const head = text.slice(0, where),
    tail = text.slice(where)
  const lead = head && !/\s$/.test(head) ? ' ' : ''
  const trail = tail && !/^[\s.,!?;:)\]}،۔।]/.test(tail) ? ' ' : ''
  const opening = !head.trim() || /[.!?۔।]\s*$/.test(head)
  const piece = opening ? words[0].toUpperCase() + words.slice(1) : words
  const next = head + lead + piece + trail + tail
  return { text: next, cursor: head.length + lead.length + piece.length, before: text, after: next }
}
/** Undo only when the text still is exactly what dictation produced. */
export const undoSpoken = (current: string, last?: Spoken) =>
  last && current === last.after ? last.before : undefined

export const LANGUAGES = [
  { tag: 'en-GB', name: 'English (UK)' },
  { tag: 'en-US', name: 'English (US)' },
  { tag: 'ur-PK', name: 'Urdu' },
  { tag: 'hi-IN', name: 'Hindi' },
] as const
export type Lang = (typeof LANGUAGES)[number]['tag']
export const langName = (tag: string) => LANGUAGES.find((l) => l.tag === tag)?.name ?? tag
/** Device language decides the first choice; anything else falls back to English. */
export function defaultLang(device = ''): Lang {
  const [lang, region = ''] = device.replace('_', '-').split('-')
  const l = lang.toLowerCase()
  if (l === 'ur') return 'ur-PK'
  if (l === 'hi') return 'hi-IN'
  if (l === 'en' && region.toUpperCase() === 'US') return 'en-US'
  return 'en-GB'
}

/** What Android reported for a language. Lists are absent before Android 13. */
export type Support = {
  known?: boolean
  deviceInstalled?: string[]
  deviceSupported?: string[]
  deviceOnline?: string[]
  defaultInstalled?: string[]
  defaultOnline?: string[]
}
const norm = (t: string) => t.replace('_', '-').toLowerCase()
function listed(list: string[] | undefined, tag: string) {
  const want = norm(tag),
    lang = want.split('-')[0]
  return !!list?.some((x) => norm(x) === want || norm(x) === lang)
}
/**
 * device  - on this phone; start without asking.
 * try     - on-device engine exists but Android cannot list languages; try it, fall back with consent.
 * online  - only the phone's online speech service can do it; ask first.
 * none    - not offered on this phone.
 */
export type Route = 'device' | 'try' | 'online' | 'none'
export function route(tag: string, onDevice: boolean, s?: Support): Route {
  const lists = [s?.deviceInstalled, s?.deviceOnline, s?.defaultInstalled, s?.defaultOnline]
  const known = !!s?.known && lists.some((x) => x?.length)
  if (!known) return onDevice ? 'try' : 'online'
  if (onDevice && (listed(s?.deviceInstalled, tag) || listed(s?.defaultInstalled, tag)))
    return 'device'
  if (listed(s?.defaultOnline, tag) || listed(s?.deviceOnline, tag)) return 'online'
  return 'none'
}

// android.speech.SpeechRecognizer error codes
export function dictationProblem(code: number | undefined, lang: string) {
  switch (code) {
    case 9:
      return 'Microphone access is off. Your writing is unchanged.'
    case 6:
    case 7:
      return 'Didn’t catch any words. Your writing is unchanged.'
    case 1:
    case 2:
    case 4:
    case 10:
    case 11:
      return 'The speech service couldn’t be reached. Try again or use the mic on your keyboard.'
    case 3:
      return 'The microphone is busy. Stop other recordings and try again.'
    case 8:
      return 'Speech recognition is busy. Try again in a moment.'
    case 12:
    case 13:
      return langName(lang) + ' isn’t ready on this phone.'
    default:
      return 'Dictation stopped. Your writing is unchanged.'
  }
}
/** Language errors from the on-device engine can be retried online, with consent. */
export const languageMissing = (code?: number) => code === 12 || code === 13

/** One-line summary for the collapsed weather and song section. */
export function extrasSummary(e: {
  weather?: string
  weatherSource?: string
  tempC?: number
  songTitle?: string
  song?: string
  songArtist?: string
}, auto = false) {
  const title = (e.songTitle || e.song || '').trim()
  const weather = e.weather
    ? e.weather + (e.weatherSource === 'auto' && e.tempC !== undefined ? ' ' + e.tempC + ' °C' : '')
    : auto
      ? 'Weather added automatically'
      : 'Weather optional'
  const song = title ? '♪ ' + [title, e.songArtist?.trim()].filter(Boolean).join(' · ') : 'No song'
  return weather + ' · ' + song
}
