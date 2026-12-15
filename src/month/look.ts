import type { Journal, Media } from '../journal'
import { countDays, dates } from '../journal'

/** How a month grows. Stored per month in Journal.looks; absent = the flower garden. */
export type ThemeId = 'garden' | 'vine' | 'tulips' | 'fireflies'
export type StyleId =
  | 'watercolor'
  | 'storybook'
  | 'oil'
  | 'gouache'
  | 'pencil'
  | 'ink'
  | 'pastel'
  | 'crayon'
  | 'dots'
  | 'papercut'
  | 'glass'
  | 'mosaic'
  | 'stitch'
  | 'lowpoly'
  | 'linocut'
  | 'riso'
  | 'poster'
  | 'popart'
  | 'glow'
export type Look =
  | { kind: 'theme'; theme: ThemeId }
  | {
      kind: 'picture'
      /** builtin = one of the app's seasonal paintings; photo = their own; surprise = picked at month end. */
      source: 'builtin' | 'photo' | 'surprise'
      style: StyleId
      photo?: Media
      /** Built-in painting id when source is builtin. */
      art?: string
    }

export const THEMES: { id: ThemeId; title: string; line: string }[] = [
  { id: 'garden', title: 'Flower garden', line: 'A flower blooms in its pot for every day you keep.' },
  { id: 'vine', title: 'Climbing vine', line: 'A vine climbs one step a day. Your streak glows gold.' },
  { id: 'tulips', title: 'Tulip field', line: 'A dark purple field. Each memory lights tulips orange.' },
  { id: 'fireflies', title: 'Fireflies', line: 'One more firefly every day, until the night is full.' },
]
export const STYLES: { id: StyleId; title: string }[] = [
  { id: 'watercolor', title: 'Watercolour' },
  { id: 'storybook', title: 'Storybook anime' },
  { id: 'oil', title: 'Oil brush' },
  { id: 'gouache', title: 'Gouache' },
  { id: 'pencil', title: 'Coloured pencil' },
  { id: 'ink', title: 'Ink drawing' },
  { id: 'pastel', title: 'Chalk pastel' },
  { id: 'crayon', title: 'Crayon' },
  { id: 'dots', title: 'Dots' },
  { id: 'papercut', title: 'Paper cut-out' },
  { id: 'glass', title: 'Stained glass' },
  { id: 'mosaic', title: 'Mosaic tiles' },
  { id: 'stitch', title: 'Cross-stitch' },
  { id: 'lowpoly', title: 'Low-poly' },
  { id: 'linocut', title: 'Linocut print' },
  { id: 'riso', title: 'Risograph' },
  { id: 'poster', title: 'Vintage poster' },
  { id: 'popart', title: 'Pop art' },
  { id: 'glow', title: 'Night glow' },
]
export const GARDEN: Look = { kind: 'theme', theme: 'garden' }

export const lookOf = (j: Journal, m: string): Look => j.looks?.[m] ?? GARDEN
export const chosen = (j: Journal, m: string) => !!j.looks?.[m]
export const setLook = (j: Journal, m: string, look: Look): Journal => ({
  ...j,
  looks: { ...(j.looks || {}), [m]: look },
})
/** Kept days of a month, as day numbers 1..31. */
export const keptDays = (j: Journal, m: string) => new Set(dates(j.entries, m).map((d) => +d.slice(-2)))

/** Longest run of kept days ending on `d` (0 if d not kept). */
export function runTo(kept: Set<number>, d: number) {
  let n = 0
  while (kept.has(d - n)) n++
  return n
}

/** Which pieces of a month picture are painted: one piece per kept day, in a fixed shuffled order. */
export function pieceOrder(m: string) {
  const n = countDays(m)
  let seed = [...m].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) >>> 0
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296)
  const order = Array.from({ length: n }, (_, i) => i)
  for (let i = n - 1; i > 0; i--) {
    const k = Math.floor(rnd() * (i + 1))
    ;[order[i], order[k]] = [order[k], order[i]]
  }
  return order
}
