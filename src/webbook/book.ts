/**
 * The web book: one page per kept day, in a single HTML file that opens in
 * any browser. This file is pure (no device APIs) so it can be tested: it
 * decides which days and media go in, and fills the template. make.ts reads
 * the files on the phone and turns them into data URIs.
 */
import { type Journal, type Memory, type Media, pages, pretty } from '../journal'
import template from './template.gen'

export type Wx = 'sunny' | 'cloudy' | 'rain' | 'mist' | 'night' | 'snow' | 'sunset'
/** The painted scene each weather uses (ids from src/scene/media.ts). */
export const SCENE_OF: Record<Wx, string> = {
  sunny: 'hero_day_summer',
  cloudy: 'rain_evening',
  rain: 'rain_evening',
  mist: 'winter_misty',
  night: 'theme_moonlit_garden',
  snow: 'theme_winter_morning',
  sunset: 'sunset_summer',
}
export const DESIGNS = ['Living window', 'Storybook', 'Cinematic scroll', 'Scrapbook', 'Postcard', 'Magazine'] as const

export type WebDay = {
  date: string
  wx: Wx
  temp?: number
  place?: string
  mood?: string
  title?: string
  text: string
  photos: { src: string; cap: string }[]
  voices: string[]
  videos: { src: string; poster?: string }[]
  song?: { title: string; artist?: string; link: string }
}
export type WebBook = {
  title: string
  byline: string
  note?: string
  design: number
  days: WebDay[]
  /** key → data URI. Filled on the device. */
  media: Record<string, string>
}
/** What the device must read: a key in WebBook.media and where it comes from. */
export type Need =
  | { key: string; kind: 'scene' }
  | { key: string; kind: 'photo' | 'voice' | 'video' | 'poster'; file: string }

/** The weather a saved memory had, as a page look. */
export function wxOf(e: Pick<Memory, 'weatherKind' | 'dayPhase' | 'weather'>): Wx | undefined {
  const k = e.weatherKind
  if (k === 'rain' || k === 'snow' || k === 'mist') return k
  if (e.dayPhase === 'night') return 'night'
  if (e.dayPhase === 'sunset') return 'sunset'
  if (k === 'cloudy') return 'cloudy'
  if (k === 'clear') return 'sunny'
  const w = (e.weather || '').toLowerCase()
  if (!w) return
  if (/storm|rain|drizzle|shower|monsoon/.test(w)) return 'rain'
  if (/snow|sleet|frost/.test(w)) return 'snow'
  if (/fog|mist|haze/.test(w)) return 'mist'
  if (/night|moon|star/.test(w)) return 'night'
  if (/sunset|dusk|evening/.test(w)) return 'sunset'
  if (/cloud|overcast|grey|gray/.test(w)) return 'cloudy'
  if (/sun|clear|bright|hot|warm/.test(w)) return 'sunny'
}

const songOf = (e: Memory) => {
  const title = (e.songTitle || e.song || '').trim()
  if (!title) return
  const artist = e.songArtist?.trim() || undefined
  return {
    title,
    artist,
    // A search link only: the song itself is never copied into the book.
    link: 'https://music.youtube.com/search?q=' + encodeURIComponent([title, artist].filter(Boolean).join(' ')),
  }
}

/**
 * Which days of a month go in, with their text and media keys. Hidden,
 * sensitive and snoozed memories are left out, exactly like everywhere else.
 */
export function bookData(
  j: Journal,
  m: string,
  today: string,
  opts: { design?: number; videos?: boolean; title?: string; byline?: string } = {},
): { book: WebBook; needs: Need[] } {
  // The same pages as the PDF: hidden, sensitive, snoozed and left-out memories stay out.
  const items = pages(j, m, today)
  const byDay = new Map<string, Memory[]>()
  for (const e of [...items].sort((a, b) => a.date.localeCompare(b.date) || a.created.localeCompare(b.created)))
    byDay.set(e.date, [...(byDay.get(e.date) || []), e])
  const needs = new Map<string, Need>()
  const need = (n: Need) => (needs.set(n.key, n), n.key)
  const mediaKey = (x: Media) => 'm:' + x.file
  const days: WebDay[] = []
  for (const [date, list] of byDay) {
    const first = <K extends keyof Memory>(k: K) => list.map((e) => e[k]).find((v) => v !== undefined && v !== '')
    const media = list.flatMap((e) => e.media)
    const wx = list.map(wxOf).find(Boolean) ?? 'sunny'
    need({ key: SCENE_OF[wx], kind: 'scene' })
    days.push({
      date,
      wx,
      temp: first('tempC') as number | undefined,
      place: first('place') as string | undefined,
      mood: first('mood') as string | undefined,
      title: first('title') as string | undefined,
      text: list.map((e) => e.text.trim()).filter(Boolean).join('\n\n'),
      photos: media.filter((x) => x.kind === 'photo').map((x) => ({ src: need({ key: mediaKey(x), kind: 'photo', file: x.file }), cap: '' })),
      voices: media.filter((x) => x.kind === 'voice').map((x) => need({ key: mediaKey(x), kind: 'voice', file: x.file })),
      videos:
        opts.videos === false
          ? []
          : media
              .filter((x) => x.kind === 'video')
              // A still from the clip as its cover: some browsers (Android's in-app ones) otherwise
              // show a grey box with a play sign until it is tapped.
              .map((x) => ({
                src: need({ key: mediaKey(x), kind: 'video', file: x.file }),
                poster: need({ key: 'p:' + x.file, kind: 'poster', file: x.file }),
              })),
      song: list.map(songOf).find(Boolean),
    })
  }
  const name = pretty(m)
  return {
    book: {
      title: opts.title || j.designs[m]?.title || name,
      byline: opts.byline || 'Little Days',
      design: Math.min(6, Math.max(1, opts.design || 1)),
      days,
      media: {},
    },
    needs: [...needs.values()],
  }
}

/** The finished page. Data goes in a JSON script block, so it can never break out of it. */
export function page(book: WebBook, fonts = '') {
  const json = JSON.stringify(book).replace(/</g, '\\u003c')
  const title = book.title.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)
  return template
    .replace('/*TITLE*/', () => title)
    .replace('/*FONTS*/', () => fonts)
    .replace('/*BOOK*/', () => json)
}

/** Rough size of the finished file, for the "about 40 MB" line before making it. */
export function estimate(needs: Need[], sizeOf: (n: Need) => number) {
  return needs.reduce((s, n) => s + sizeOf(n) * 1.34, 60_000)
}
