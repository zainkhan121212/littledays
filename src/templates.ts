/**
 * Book templates: one resolved design and one page model shared by the cover,
 * the reader, the studio preview and the PDF (see printHtml in layout.ts).
 *
 * Everything here is pure (no React Native imports) so it runs in tests.
 * Coordinates are in "units": an A5 page is 148 × 210 units (1 unit = 1 mm).
 * A4 uses the same layout scaled up, so page breaks are identical for A4 and A5.
 */
import { type Design, type CoverCrop, type DesignOverrides, pretty, quantity } from './journal'
import { needs } from './access'

export const PAGE = { w: 148, h: 210 }

// ─── Fonts ────────────────────────────────────────────────────────────────────
export type FontKey =
  | 'Fraunces'
  | 'FrauncesItalic'
  | 'FrauncesBlack'
  | 'Body'
  | 'Bold'
  | 'NunitoBlack'
  | 'Kalam'
  | 'KalamBold'
  | 'Mono'
const SERIF =
  '"Noto Serif","Noto Naskh Arabic","Noto Nastaliq Urdu","Noto Serif Devanagari","Noto Sans Devanagari","Noto Color Emoji",serif'
const SANS =
  '"Roboto","Noto Sans","Noto Naskh Arabic","Noto Nastaliq Urdu","Noto Sans Devanagari","Noto Color Emoji",sans-serif'
const HAND = '"Noto Sans Devanagari","Noto Naskh Arabic","Noto Nastaliq Urdu","Noto Color Emoji",cursive'
/**
 * `native` is the React Native fontFamily (loaded with expo-font, see src/fonts.ts).
 * `css` is the PDF family; `embed` names the @font-face that printHtml can embed.
 * `cw` is the average character width as a fraction of the font size (for paging).
 */
export const fontFaces: Record<
  FontKey,
  { label: string; native: string; css: string; embed?: string; cw: number }
> = {
  Fraunces: { label: 'Fraunces', native: 'Fraunces', css: '"LD Fraunces",' + SERIF, embed: 'LD Fraunces', cw: 0.48 },
  FrauncesItalic: { label: 'Fraunces Italic', native: 'FrauncesItalic', css: '"LD Fraunces Italic",' + SERIF, embed: 'LD Fraunces Italic', cw: 0.47 },
  FrauncesBlack: { label: 'Fraunces Display', native: 'FrauncesBlack', css: '"LD Fraunces Black",' + SERIF, embed: 'LD Fraunces Black', cw: 0.58 },
  Body: { label: 'Nunito', native: 'Body', css: '"LD Nunito",' + SANS, embed: 'LD Nunito', cw: 0.48 },
  Bold: { label: 'Nunito Bold', native: 'Bold', css: '"LD Nunito Bold",' + SANS, embed: 'LD Nunito Bold', cw: 0.53 },
  NunitoBlack: { label: 'Nunito Heavy', native: 'NunitoBlack', css: '"LD Nunito Heavy",' + SANS, embed: 'LD Nunito Heavy', cw: 0.56 },
  Kalam: { label: 'Kalam', native: 'Kalam', css: '"LD Kalam",' + HAND, embed: 'LD Kalam', cw: 0.5 },
  KalamBold: { label: 'Kalam Bold', native: 'KalamBold', css: '"LD Kalam Bold",' + HAND, embed: 'LD Kalam Bold', cw: 0.52 },
  // System monospace: available offline on Android and in its print WebView.
  Mono: { label: 'Typewriter', native: 'monospace', css: '"Droid Sans Mono","Cutive Mono","Noto Sans Mono",monospace', cw: 0.61 },
}
export const fontKeys = Object.keys(fontFaces) as FontKey[]
const asFont = (v?: string): FontKey | undefined =>
  v && v in fontFaces ? (v as FontKey) : undefined

// ─── Templates ────────────────────────────────────────────────────────────────
export type TemplateId =
  | 'classic'
  | 'meadow'
  | 'margin'
  | 'magazine'
  | 'roll'
  | 'pressed'
  | 'postcards'
  | 'scrapbook'
  | 'dark'
  | 'field'
  | 'chapters'
export type Align = 'left' | 'center' | 'right' | 'justify'
export type Template = {
  id: TemplateId
  name: string
  blurb: string
  cover: string
  coverInk: string
  paper: string
  ink: string
  accent: string
  title: FontKey
  body: FontKey
  label: FontKey
  titleSize: number
  bodySize: number
  lh: number
  align: Align
  /** Most entries that can share one page. */
  perPage: number
  /** With no cover chosen, lead with the book's first photo instead of the garden. */
  photoCover: boolean
}
const T = (t: Template) => t
export const templates: Template[] = [
  T({ id: 'classic', name: 'Original', blurb: 'The LittleDays book you know, in its seven original colourways.', cover: '#174637', coverInk: '#fffbed', paper: '#f6f4e7', ink: '#173e34', accent: '#dd9953', title: 'Fraunces', body: 'Fraunces', label: 'Body', titleSize: 11.6, bodySize: 4.9, lh: 1.6, align: 'left', perPage: 1, photoCover: false }),
  T({ id: 'meadow', name: 'Meadow Journal', blurb: 'A painted garden grown from your dates. One generous photo and a quiet caption.', cover: '#f2ecd6', coverInk: '#1f4a3a', paper: '#fbf7ea', ink: '#1f4a3a', accent: '#c4623a', title: 'FrauncesItalic', body: 'Body', label: 'Bold', titleSize: 12, bodySize: 4.3, lh: 1.55, align: 'center', perPage: 1, photoCover: false }),
  T({ id: 'margin', name: 'Quiet Margin', blurb: 'A small portrait in ivory space, a narrow reading column and generous white.', cover: '#fbf8f1', coverInk: '#2b2b28', paper: '#fbf8f1', ink: '#2b2b28', accent: '#8a7a5a', title: 'Fraunces', body: 'Fraunces', label: 'Body', titleSize: 6, bodySize: 4.1, lh: 1.65, align: 'left', perPage: 1, photoCover: true }),
  T({ id: 'magazine', name: 'Sunday Magazine', blurb: 'Edge-to-edge cover, an oversized masthead, feature spreads and pull quotes.', cover: '#ffffff', coverInk: '#111111', paper: '#fffdf8', ink: '#141414', accent: '#c0392b', title: 'FrauncesBlack', body: 'Body', label: 'Bold', titleSize: 17, bodySize: 4.1, lh: 1.5, align: 'left', perPage: 1, photoCover: true }),
  T({ id: 'roll', name: 'Vintage Roll', blurb: 'A warm contact sheet. Film strips, date stamps and frame numbers inside.', cover: '#2b211c', coverInk: '#f3e7cf', paper: '#efe6d4', ink: '#2a211b', accent: '#e8742a', title: 'Mono', body: 'Body', label: 'Mono', titleSize: 6.4, bodySize: 3.8, lh: 1.45, align: 'left', perPage: 3, photoCover: true }),
  T({ id: 'pressed', name: 'Pressed Flowers', blurb: 'A fine botanical frame and a cut-paper oval. Caption cards and leaf dividers.', cover: '#efe7d6', coverInk: '#3b3a2e', paper: '#f7f1e6', ink: '#3b3a2e', accent: '#6f7d4f', title: 'FrauncesItalic', body: 'Fraunces', label: 'FrauncesItalic', titleSize: 10, bodySize: 4, lh: 1.55, align: 'center', perPage: 2, photoCover: true }),
  T({ id: 'postcards', name: 'Postcards Home', blurb: 'An offset print with a stamp. Inside, picture fronts paired with postcard backs.', cover: '#e9e3d6', coverInk: '#2c3e50', paper: '#f3efe6', ink: '#2c3e50', accent: '#b5523b', title: 'Fraunces', body: 'Kalam', label: 'Mono', titleSize: 10, bodySize: 4.2, lh: 1.45, align: 'left', perPage: 1, photoCover: true }),
  T({ id: 'scrapbook', name: 'Scrapbook', blurb: 'Layered paper, tape and angled prints. Two or three photos with handwritten notes.', cover: '#e3d2b6', coverInk: '#3a2f25', paper: '#e9dcc4', ink: '#3a2f25', accent: '#d26b4f', title: 'KalamBold', body: 'Kalam', label: 'Kalam', titleSize: 9.5, bodySize: 3.9, lh: 1.4, align: 'left', perPage: 3, photoCover: true }),
  T({ id: 'dark', name: 'After Dark', blurb: 'A wide cinematic still on deep ink. Letterboxed photos and chapter titles.', cover: '#0b0c0e', coverInk: '#f1ece2', paper: '#121316', ink: '#efe9de', accent: '#d9b26f', title: 'Fraunces', body: 'Body', label: 'Mono', titleSize: 7, bodySize: 4.1, lh: 1.55, align: 'center', perPage: 1, photoCover: true }),
  T({ id: 'field', name: 'Field Notes', blurb: 'Cloth binding and a label plate. Ruled notes with dates in the margin.', cover: '#5d6b4a', coverInk: '#2f3a2f', paper: '#f4f1e8', ink: '#2f3a2f', accent: '#a0522d', title: 'Mono', body: 'Mono', label: 'Mono', titleSize: 6, bodySize: 3.7, lh: 1.89, align: 'left', perPage: 2, photoCover: false }),
  T({ id: 'chapters', name: 'Chapters', blurb: 'A split cover with a large numbered month. Section openers and alternating layouts.', cover: '#1d1d1b', coverInk: '#fdfbf7', paper: '#fdfbf7', ink: '#1d1d1b', accent: '#2f5d8a', title: 'Fraunces', body: 'Fraunces', label: 'Bold', titleSize: 9, bodySize: 4.1, lh: 1.55, align: 'left', perPage: 1, photoCover: true }),
]
export const templateById = Object.fromEntries(templates.map((t) => [t.id, t])) as Record<
  TemplateId,
  Template
>
export const isTemplate = (v?: string): v is TemplateId => !!v && v in templateById
/** Free or Pro, read from the data-driven access table in access.ts. */
export const templateTier = (id: TemplateId) => (needs('template:' + id) ? 'pro' : 'free')

/** The seven original styles are colourways of the Original template. */
export const paints: Record<string, [string, string, string]> = {
  Botanical: ['#174637', '#fffbed', '#f6f4e7'],
  Editorial: ['#f8ecd8', '#9e3927', '#fffaf0'],
  Minimal: ['#ffffff', '#20231e', '#ffffff'],
  'Vintage film': ['#412d27', '#ffdc99', '#f3e3c6'],
  Handwritten: ['#f6e4e2', '#613533', '#fffafa'],
  Scrapbook: ['#e9ceb3', '#3e3429', '#f9eddf'],
  Cinematic: ['#131721', '#ffefd9', '#252730'],
}
export const papers = ['#fffdf8', '#fbf7ea', '#f4ede0', '#e9dcc4', '#eef1ec', '#121316']
export const accents = ['#c4623a', '#c0392b', '#2f5d8a', '#6f7d4f', '#8a5a9e', '#d9b26f']

// ─── Resolved design ─────────────────────────────────────────────────────────
export type Resolved = {
  tpl: Template
  style: string
  cover: string
  coverInk: string
  paper: string
  ink: string
  accent: string
  title: FontKey
  body: FontKey
  label: FontKey
  titleSize: number
  bodySize: number
  lh: number
  align: Align
  crop: Required<CoverCrop>
}
const clamp = (v: unknown, lo: number, hi: number, fallback: number) =>
  typeof v === 'number' && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fallback
export const cropOf = (c?: CoverCrop): Required<CoverCrop> => ({
  x: clamp(c?.x, 0, 1, 0.5),
  y: clamp(c?.y, 0, 1, 0.5),
  zoom: clamp(c?.zoom, 1, 3, 1),
  fit: c?.fit === 'fit' ? 'fit' : 'fill',
  title: c?.title === 'middle' || c?.title === 'bottom' || c?.title === 'top' ? c.title : 'auto',
})
const hex = (v?: string) => (v && /^#[0-9a-f]{6}$/i.test(v) ? v : undefined)
export function resolve(d: Design, prefStyle = 'Botanical'): Resolved {
  const tpl = templateById[isTemplate(d.template) ? d.template : 'classic'],
    o: DesignOverrides = d.overrides || {},
    style = d.style || prefStyle
  let base = { cover: tpl.cover, coverInk: tpl.coverInk, paper: tpl.paper, ink: tpl.ink, title: tpl.title, body: tpl.body }
  if (tpl.id === 'classic') {
    // Exactly the colours and type the original seven styles always used.
    const [bg, fg, paper] = paints[style] || paints.Botanical
    const font = asFont(d.font) || (style === 'Handwritten' ? 'Kalam' : 'Fraunces')
    base = { cover: bg, coverInk: fg, paper, ink: style === 'Cinematic' ? fg : '#173e34', title: font, body: font }
  }
  const spacing = o.spacing === 'tight' ? 0.85 : o.spacing === 'airy' ? 1.15 : 1
  return {
    tpl,
    style,
    ...base,
    paper: hex(o.paper) || base.paper,
    ink: hex(o.paper) ? inkOn(o.paper!, base.ink) : base.ink,
    accent: hex(o.accent) || tpl.accent,
    title: asFont(o.title) || base.title,
    body: asFont(o.body) || base.body,
    label: tpl.label,
    titleSize: tpl.titleSize * clamp(o.titleScale, 0.7, 1.4, 1),
    bodySize: tpl.bodySize * clamp(o.bodyScale, 0.8, 1.35, 1),
    lh: tpl.lh * spacing,
    align: o.align === 'left' || o.align === 'center' || o.align === 'justify' ? o.align : tpl.align,
    crop: cropOf(d.coverCrop),
  }
}
/** Keep text readable when the paper colour changes. */
function inkOn(paper: string, ink: string) {
  const l = luminance(paper)
  return Math.abs(l - luminance(ink)) > 0.45 ? ink : l > 0.5 ? '#1d1d1b' : '#f3efe6'
}
function luminance(c: string) {
  const n = parseInt(c.slice(1), 16)
  return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255
}

/**
 * Switch template while keeping the book's content: title, dedication, order,
 * exclusions, final reflection and the chosen cover all stay.
 */
export function withTemplate(d: Design, id: TemplateId, style?: string): Design {
  const next: Design = { ...d, v: 2, template: id, overrides: undefined }
  if (id === 'classic' && style) next.style = style
  return next
}

// ─── Text measuring (shared by paging and rendering) ─────────────────────────
const ARABIC = /[؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿]/
const DEVANAGARI = /[ऀ-ॿ]/
/** Line height factor for a text, taller for Urdu/Arabic and Devanagari. */
export const lineFor = (text: string, lh: number) =>
  ARABIC.test(text) ? lh * 1.3 : DEVANAGARI.test(text) ? lh * 1.15 : lh
function weight(p: string) {
  let n = 0
  for (const ch of p) {
    const c = ch.codePointAt(0)!
    n += c > 0x1f000 || (c >= 0x2e80 && c <= 0xffdc) ? 2 : c >= 0x0900 && c <= 0x097f ? 1.1 : 1
  }
  return n * 1.02
}
export function linesNeeded(text: string, w: number, size: number, font: FontKey) {
  const per = Math.max(4, Math.floor(w / (size * fontFaces[font].cw)))
  return text
    .split('\n')
    .reduce((n, p) => n + Math.max(1, Math.ceil(weight(p) / per)), 0)
}
export function linesFit(h: number, size: number, lh: number) {
  return Math.max(0, Math.floor(h / (size * lh) + 0.05))
}
/** Splits text into the part that fits a box and the rest. Never drops characters. */
export function splitText(text: string, w: number, h: number, size: number, font: FontKey, lh: number) {
  const max = linesFit(h, size, lineFor(text, lh))
  if (linesNeeded(text, w, size, font) <= max) return [text, ''] as const
  if (max < 1) return ['', text] as const
  const words = text.split(/(?<=\s)/)
  let lo = 0,
    hi = words.length
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2)
    if (linesNeeded(words.slice(0, mid).join('').trimEnd(), w, size, font) <= max) lo = mid
    else hi = mid - 1
  }
  if (lo === 0) {
    // One very long token: split by characters.
    const chars = Array.from(text)
    let n = chars.length
    while (n > 1 && linesNeeded(chars.slice(0, n).join(''), w, size, font) > max) n = Math.floor(n * 0.85)
    return [chars.slice(0, n).join(''), chars.slice(n).join('')] as const
  }
  return [words.slice(0, lo).join('').trimEnd(), words.slice(lo).join('').trimStart()] as const
}

// ─── Page model ───────────────────────────────────────────────────────────────
export type Kind = 'photo' | 'video' | 'voice' | 'text'
export type Slot = {
  id: string
  date: string
  title?: string
  text: string
  photo: boolean
  kind: Kind
  /** A continuation of a long entry from an earlier page. */
  cont: boolean
  place?: string
}
export type Page =
  | { kind: 'cover' }
  | { kind: 'body'; slots: Slot[]; n: number; variant: number }
  | { kind: 'opener'; n: number; label: string; sub: string; number: string }
  | { kind: 'end'; n: number; text: string }
export type SourceItem = {
  id: string
  date: string
  title?: string
  text: string
  place?: string
  media: { kind: string }[]
}
export type Book = {
  r: Resolved
  period: string
  title: string
  note: string
  end?: string
  /** 'upload', 'meadow' (garden) or an entry id. */
  hero: string
  /** Other photo entries for covers that show several prints. */
  prints: string[]
  days: string[]
  place?: string
  pages: Page[]
}
export function kindOf(m: { kind: string }[]): Kind {
  return m.some((x) => x.kind === 'photo')
    ? 'photo'
    : m.some((x) => x.kind === 'video')
      ? 'video'
      : m.some((x) => x.kind === 'voice')
        ? 'voice'
        : 'text'
}
export function paginate(r: Resolved, items: SourceItem[], period: string, end?: string): Page[] {
  const out: Page[] = [{ kind: 'cover' }]
  let n = 0,
    variant = 0,
    group: Slot[] = [],
    month = ''
  const flush = () => {
    if (!group.length) return
    out.push({ kind: 'body', slots: group, n: ++n, variant: variant++ })
    group = []
  }
  const fits = (slots: Slot[]) =>
    frames(r, slots, variant).every(
      (f, i) => !slots[i].text || splitText(slots[i].text, f.textBox.w, f.textBox.h, r.bodySize, r.body, r.lh)[1] === '',
    )
  for (const e of items) {
    const m = e.date.slice(0, 7)
    if (r.tpl.id === 'chapters' && m !== month) {
      flush()
      month = m
      const count = items.filter((x) => x.date.startsWith(m)).length
      out.push({
        kind: 'opener',
        n: ++n,
        number: m.slice(5),
        label: pretty(m).split(' ')[0],
        sub: quantity(count, 'memory', 'memories'),
      })
    }
    const kind = kindOf(e.media)
    const slot: Slot = { id: e.id, date: e.date, title: e.title, text: e.text, photo: kind === 'photo', kind, cont: false, place: e.place }
    const tried = [...group, slot]
    if (tried.length <= r.tpl.perPage && fits(tried)) {
      group = tried
      continue
    }
    flush()
    if (fits([slot])) {
      group = [slot]
      continue
    }
    // A long entry: first part with the photo, the rest on continuation pages.
    let rest = slot.text,
      first = true
    while (rest) {
      const s: Slot = first ? { ...slot } : { ...slot, photo: false, title: undefined, cont: true }
      const f = frames(r, [s], variant)[0]
      const [part, more] = splitText(rest, f.textBox.w, f.textBox.h, r.bodySize, r.body, r.lh)
      if (!part && !first) {
        // Nothing fits even on an empty page: avoid looping forever.
        out.push({ kind: 'body', slots: [{ ...s, text: rest }], n: ++n, variant: variant++ })
        break
      }
      out.push({ kind: 'body', slots: [{ ...s, text: part }], n: ++n, variant: variant++ })
      rest = more
      first = false
    }
  }
  flush()
  if (end) {
    const f = endFrame(r)
    let rest = end
    while (rest) {
      const [part, more] = splitText(rest, f.w, f.h, r.bodySize, r.body, r.lh)
      out.push({ kind: 'end', n: ++n, text: part || rest })
      if (!part) break
      rest = more
    }
  }
  void period
  return out
}

// ─── Boxes: what the renderers draw ──────────────────────────────────────────
export type Rect = { x: number; y: number; w: number; h: number }
type Common = Rect & { rot?: number; op?: number }
export type Box =
  | (Common & { t: 'rect'; fill?: string; stroke?: string; sw?: number; dash?: boolean; r?: number | 'oval'; shadow?: boolean })
  | (Common & {
      t: 'img'
      src: string
      fit: 'cover' | 'contain'
      fx?: number
      fy?: number
      zoom?: number
      r?: number | 'oval' | 'arch'
      bg?: string
      /** Shown when the photo is missing. */
      alt: string
    })
  | (Common & { t: 'garden'; r?: number | 'oval' | 'arch' })
  | (Common & {
      t: 'text'
      text: string
      font: FontKey
      size: number
      lh: number
      color: string
      align: Align
      upper?: boolean
      ls?: number
      valign?: 'top' | 'middle' | 'bottom'
    })
  | (Common & { t: 'rules'; gap: number; color: string; vertical?: boolean })

type Frame = {
  photo?: Rect & { r?: number | 'oval'; rot?: number; bg?: string }
  date?: Rect
  head?: Rect
  text: Rect
  /** The text box actually used for this slot (head space joins it when there is no title). */
  textBox: Rect
  align?: Align
}
const R4 = (x: number, y: number, w: number, h: number): Rect => ({ x, y, w, h })
function frame(f: Omit<Frame, 'textBox'> & { keep?: boolean }, s: Slot): Frame {
  const textBox =
    f.head && !s.title && !f.keep
      ? { ...f.text, y: f.head.y, h: f.text.y + f.text.h - f.head.y }
      : f.text
  return { ...f, textBox }
}
/** Text rectangles for the end page. */
function endFrame(r: Resolved) {
  const m = r.tpl.id === 'margin' ? 30 : r.tpl.id === 'field' ? 34 : 16
  return R4(m, 46, PAGE.w - m * 2, 150)
}

/** Where each slot's parts go on a body page. Used for paging and drawing. */
function frames(r: Resolved, slots: Slot[], variant: number): Frame[] {
  const id = r.tpl.id,
    n = slots.length
  return slots.map((s, i) => {
    const p = s.photo
    switch (id) {
      case 'meadow':
        return frame(
          p
            ? { photo: { ...R4(12, 14, 124, 104), r: 6 }, date: R4(14, 124, 120, 9), head: R4(14, 134, 120, 8), text: R4(18, 144, 112, 46) }
            : { date: R4(14, 34, 120, 10), head: R4(14, 48, 120, 9), text: R4(18, 60, 112, 130) },
          s,
        )
      case 'margin':
        return frame(
          p
            ? { photo: R4(30, 32, 88, 62), date: R4(30, 22, 88, 6), head: R4(30, 100, 88, 8), text: R4(30, 110, 88, 78) }
            : { date: R4(30, 30, 88, 6), head: R4(30, 40, 88, 9), text: R4(30, 52, 88, 136) },
          s,
        )
      case 'magazine':
        if (!p) return frame({ date: R4(12, 18, 124, 6), head: R4(12, 26, 124, 18), text: R4(12, 48, 124, 144), keep: !s.cont }, s)
        return variant % 2 === 0
          ? frame({ photo: { ...R4(0, 0, 148, 118), bg: '#ebe7df' }, head: R4(12, 124, 124, 14), date: R4(12, 142, 30, 20), text: R4(46, 142, 90, 52), keep: true }, s)
          : frame({ head: R4(12, 14, 124, 14), photo: { ...R4(12, 32, 124, 84), bg: '#ebe7df' }, date: R4(12, 120, 124, 6), text: R4(12, 130, 124, 64), keep: true }, s)
      case 'roll': {
        const h = n === 1 ? 184 : 62,
          y = 12 + i * 64
        return frame(
          p
            ? { photo: { ...R4(14, y + 4, 54, 34), bg: '#141110' }, date: R4(72, y + 4, 62, 8), head: R4(72, y + 14, 62, 20), text: R4(10, y + 43, 128, h - 45), keep: true }
            : { date: R4(14, y + 3, 120, 7), head: R4(14, y + 11, 120, 8), text: R4(14, y + 20, 120, h - 22) },
          s,
        )
      }
      case 'pressed': {
        if (n === 1)
          return frame(
            p
              ? { photo: R4(22, 16, 104, 98), date: R4(24, 124, 100, 8), head: R4(24, 133, 100, 8), text: R4(26, 142, 96, 46) }
              : { date: R4(24, 30, 100, 9), head: R4(24, 41, 100, 9), text: R4(26, 54, 96, 134) },
            s,
          )
        const y = i ? 108 : 10
        return frame(
          p
            ? { photo: R4(14, y + 4, 58, 84), date: R4(78, y + 8, 56, 7), head: R4(78, y + 16, 56, 8), text: R4(78, y + 25, 56, 64) }
            : { date: R4(24, y + 8, 100, 7), head: R4(24, y + 16, 100, 8), text: R4(26, y + 25, 96, 64) },
          s,
        )
      }
      case 'postcards':
        return frame(
          p
            ? { photo: { ...R4(17, 15, 114, 78), bg: '#ffffff' }, text: R4(18, 112, 62, 80), date: R4(88, 134, 42, 8), head: R4(18, 104, 62, 8) }
            : { text: R4(18, 40, 62, 150), date: R4(88, 62, 42, 8), head: R4(18, 30, 62, 9) },
          s,
        )
      case 'scrapbook': {
        if (n === 1)
          return frame(
            p
              ? { photo: { ...R4(24, 22, 100, 86), rot: -3 }, date: R4(20, 122, 108, 8), head: R4(20, 131, 108, 8), text: R4(20, 141, 108, 54) }
              : { date: R4(22, 34, 104, 9), head: R4(22, 44, 104, 9), text: R4(22, 56, 104, 134) },
            s,
          )
        const rows = n === 2 ? [12, 108] : [8, 74, 140],
          y = rows[i],
          h = n === 2 ? 90 : 60,
          left = i % 2 === 0
        return frame(
          p
            ? {
                photo: { ...R4(left ? 14 : 80, y + 6, 54, h - 20), rot: left ? -4 : 3 },
                date: R4(left ? 76 : 12, y + 8, 60, 7),
                head: R4(left ? 76 : 12, y + 16, 60, 8),
                text: R4(left ? 76 : 12, y + 25, 60, h - 27),
              }
            : { date: R4(20, y + 8, 108, 7), head: R4(20, y + 16, 108, 8), text: R4(20, y + 25, 108, h - 27) },
          s,
        )
      }
      case 'dark':
        return frame(
          p
            ? { photo: { ...R4(0, 40, 148, 80), bg: '#000000' }, date: R4(14, 126, 120, 6), head: R4(14, 14, 120, 18), text: R4(16, 136, 116, 58), keep: true }
            : { date: R4(14, 40, 120, 6), head: R4(14, 14, 120, 18), text: R4(18, 52, 112, 140), keep: true },
          s,
        )
      case 'field': {
        const y = n === 1 ? 14 : i ? 112 : 14,
          h = n === 1 ? 182 : 84
        return frame(
          p
            ? { photo: { ...R4(34, y + 4, 62, 42), bg: '#e6e0cf' }, date: R4(8, y + 2, 20, 16), head: R4(34, y + 49, 102, 7), text: R4(34, y + 56, 102, h - 56) }
            : { date: R4(8, y + 2, 20, 16), head: R4(34, y + 0, 102, 7), text: R4(34, y + 7, 102, h - 7) },
          s,
        )
      }
      case 'chapters':
        if (!p) return frame({ date: R4(14, 16, 120, 22), head: R4(14, 42, 120, 10), text: R4(14, 56, 120, 136) }, s)
        return variant % 2 === 0
          ? frame({ photo: { ...R4(0, 0, 72, 210), bg: '#ecebe6' }, date: R4(80, 18, 56, 18), head: R4(80, 40, 56, 14), text: R4(80, 58, 56, 136) }, s)
          : frame({ date: R4(14, 14, 120, 18), head: R4(14, 34, 120, 10), text: R4(14, 46, 120, 66), photo: { ...R4(14, 118, 120, 78), bg: '#ecebe6' } }, s)
      default:
        // Original: label, date, photo, title and words, as the first LittleDays books.
        return frame(
          p
            ? { date: R4(14, 22, 120, 9), photo: R4(14, 34, 120, 86), head: R4(14, 124, 120, 8), text: R4(14, 134, 120, 62) }
            : { date: R4(14, 22, 120, 9), head: R4(14, 34, 120, 8), text: R4(14, 44, 120, 152) },
          s,
        )
    }
  })
}

// ─── Drawing ─────────────────────────────────────────────────────────────────
const short = (d: string) => pretty(d, true)
const stamp = (d: string) => "'" + d.slice(2, 4) + ' ' + d.slice(5, 7) + ' ' + d.slice(8, 10)
const dots = (d: string) => d.slice(8, 10) + '.' + d.slice(5, 7) + '.' + d.slice(0, 4)
function text(
  r: Resolved,
  rect: Rect,
  value: string,
  o: Partial<Extract<Box, { t: 'text' }>> = {},
): Box[] {
  if (!value) return []
  o = Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined))
  const font = o.font || r.body,
    size = o.size || r.bodySize,
    base = o.lh ?? (font === r.body && size === r.bodySize ? r.lh : 1.25)
  return [
    { t: 'text', ...rect, color: r.ink, align: r.align, ...o, text: value, font, size, lh: lineFor(value, base) },
  ]
}
const rect = (x: number, y: number, w: number, h: number, o: Partial<Extract<Box, { t: 'rect' }>> = {}): Box => ({ t: 'rect', x, y, w, h, ...o })
function photoBox(s: Slot, f: NonNullable<Frame['photo']>, o: Partial<Extract<Box, { t: 'img' }>> = {}): Box {
  return { t: 'img', ...f, src: s.id, fit: 'contain', alt: 'Photo unavailable · ' + pretty(s.date), ...o }
}
function hero(b: Book, x: number, y: number, w: number, h: number, o: { r?: number | 'oval' | 'arch'; rot?: number } = {}): Box {
  if (b.hero === 'meadow') return { t: 'garden', x, y, w, h, ...o }
  const c = b.r.crop
  return {
    t: 'img',
    x,
    y,
    w,
    h,
    src: b.hero,
    fit: c.fit === 'fit' ? 'contain' : 'cover',
    fx: c.x,
    fy: c.y,
    zoom: c.zoom,
    bg: '#00000010',
    alt: 'Cover photo unavailable',
    ...o,
  }
}
/** Where a template's title goes when the person moves it (top / middle / bottom). */
const titleAt = (b: Book, auto: number, spots: [number, number, number]) =>
  b.r.crop.title === 'top' ? spots[0] : b.r.crop.title === 'middle' ? spots[1] : b.r.crop.title === 'bottom' ? spots[2] : auto
function range(b: Book) {
  if (b.period.length === 4) return 'The year ' + b.period
  return pretty(b.period)
}
const kept = (b: Book) => quantity(b.days.length, 'day') + ' kept'

export function drawCover(b: Book): Box[] {
  const r = b.r,
    W = PAGE.w,
    H = PAGE.h,
    bg = rect(0, 0, W, H, { fill: r.cover })
  const title = (rect: Rect, o: Partial<Extract<Box, { t: 'text' }>> = {}) =>
    text(r, rect, b.title, { font: r.title, size: r.titleSize, color: r.coverInk, align: 'center', lh: 1.1, valign: 'middle', ...o })
  // Covers that already show the day count skip the default "n days kept" line.
  const counted = ['roll', 'field', 'dark'].includes(r.tpl.id) && b.note === kept(b)
  const note = (rect: Rect, o: Partial<Extract<Box, { t: 'text' }>> = {}) =>
    text(r, rect, counted ? '' : b.note, { size: 4.4, color: r.coverInk, align: 'center', lh: 1.3, font: r.tpl.id === 'classic' ? r.title : r.body, ...o })
  switch (r.tpl.id) {
    case 'meadow': {
      const ty = titleAt(b, 140, [14, 92, 140])
      return [
        bg,
        hero(b, 14, ty === 14 ? 56 : 14, 120, 120, { r: 'arch' }),
        ...title(R4(12, ty, 124, 30)),
        ...text(r, R4(14, 172, 120, 6), range(b), { font: r.label, size: 3.2, color: r.accent, align: 'center', upper: true, ls: 0.6 }),
        ...note(R4(14, 180, 120, 10)),
        ...text(r, R4(14, 192, 120, 8), '✿   ✿   ✿', { size: 4, color: r.accent, align: 'center', font: 'Body' }),
      ]
    }
    case 'margin':
      return [
        bg,
        hero(b, 49, 44, 50, 64),
        ...title(R4(20, titleAt(b, 124, [18, 124, 150]), 108, 18), { upper: true, ls: 1.2 }),
        rect(64, 148, 20, 0.3, { fill: r.accent }),
        ...text(r, R4(20, 154, 108, 6), range(b), { font: r.label, size: 3, color: r.accent, align: 'center', upper: true, ls: 0.8 }),
        ...note(R4(24, 166, 100, 14), { size: 3.6 }),
      ]
    case 'magazine': {
      const ty = titleAt(b, 6, [6, 84, 160])
      return [
        bg,
        hero(b, 0, 0, W, H),
        rect(0, ty - 6, W, 44, { fill: '#ffffff', op: 0.9 }),
        ...title(R4(6, ty, 136, 26), { align: 'center', upper: true, color: '#111111', lh: 0.95 }),
        ...text(r, R4(8, ty + 28, 66, 6), b.period.length === 4 ? 'The annual' : 'No. ' + +b.period.slice(5), { font: 'Bold', size: 3.2, color: r.accent, align: 'left', upper: true, ls: 0.5 }),
        ...text(r, R4(74, ty + 28, 66, 6), range(b), { font: 'Bold', size: 3.2, color: '#111111', align: 'right', upper: true, ls: 0.5 }),
        rect(0, 186, W, 24, { fill: '#111111', op: 0.82 }),
        ...note(R4(10, 188, 128, 20), { color: '#ffffff', size: 4.2, valign: 'middle', font: 'Bold' }),
      ]
    }
    case 'roll': {
      const frames: Box[] = []
      const srcs = [b.hero, ...b.prints.filter((p) => p !== b.hero)]
      for (let i = 0; i < 6; i++) {
        const x = i % 2 ? 77 : 17,
          y = 26 + Math.floor(i / 2) * 42
        frames.push(rect(x - 3, y - 4, 60, 40, { fill: '#0b0908' }))
        for (let k = 0; k < 7; k++) {
          frames.push(rect(x - 1 + k * 8.2, y - 3, 3, 1.6, { fill: '#5a4a3a' }))
          frames.push(rect(x - 1 + k * 8.2, y + 33.4, 3, 1.6, { fill: '#5a4a3a' }))
        }
        const src = srcs[i]
        if (src === 'meadow') frames.push({ t: 'garden', x, y, w: 54, h: 30 })
        else if (src) frames.push(i === 0 ? hero(b, x, y, 54, 30) : { t: 'img', x, y, w: 54, h: 30, src, fit: 'cover', alt: 'Photo unavailable' })
        frames.push(...text(r, R4(x, y + 36, 54, 4), i + 1 + 'A', { font: 'Mono', size: 2.4, color: r.accent, align: 'left' }))
      }
      return [
        bg,
        rect(10, 16, 128, 142, { fill: '#171311' }),
        ...frames,
        ...title(R4(14, titleAt(b, 164, [2, 164, 164]), 120, 12), { align: 'left', valign: 'top' }),
        ...text(r, R4(14, 180, 120, 5), range(b) + ' · ' + kept(b), { font: 'Mono', size: 3, color: r.accent, align: 'left', upper: true }),
        ...note(R4(14, 188, 120, 14), { align: 'left', size: 3.6 }),
      ]
    }
    case 'pressed': {
      const ty = titleAt(b, 140, [18, 140, 160])
      return [
        bg,
        rect(8, 8, 132, 194, { stroke: r.accent, sw: 0.5 }),
        rect(11, 11, 126, 188, { stroke: r.accent, sw: 0.2 }),
        ...text(r, R4(14, 16, 120, 8), '❦', { size: 6, color: r.accent, align: 'center', font: 'Fraunces' }),
        rect(31, ty === 18 ? 48 : 29, 86, 106, { fill: '#fffaf0', r: 'oval', shadow: true }),
        hero(b, 34, ty === 18 ? 51 : 32, 80, 100, { r: 'oval' }),
        ...title(R4(16, ty === 18 ? 26 : ty, 116, 22)),
        ...note(R4(18, 166, 112, 12), { size: 3.8, font: r.body }),
        ...text(r, R4(18, 182, 112, 6), range(b), { font: r.label, size: 3.4, color: r.accent, align: 'center' }),
        ...text(r, R4(14, 190, 120, 8), '❦', { size: 6, color: r.accent, align: 'center', font: 'Fraunces', rot: 180 }),
      ]
    }
    case 'postcards':
      return [
        bg,
        rect(16, 34, 108, 84, { fill: '#ffffff', rot: -4, shadow: true }),
        hero(b, 20, 38, 100, 76, { rot: -4 }),
        rect(104, 14, 28, 34, { fill: '#fbf3e4', stroke: r.accent, sw: 0.6, dash: true, rot: 6 }),
        ...text(r, R4(106, 20, 24, 22), String(b.days.length) + '\n' + (b.days.length === 1 ? 'day' : 'days'), { font: 'Mono', size: 4, color: r.accent, align: 'center', rot: 6, lh: 1.2, valign: 'middle' }),
        rect(86, 24, 26, 26, { stroke: r.ink, sw: 0.3, r: 'oval', op: 0.5 }),
        ...(b.place ? text(r, R4(20, 124, 108, 12), 'from ' + b.place, { font: 'Kalam', size: 6, color: r.accent, align: 'left', rot: -2 }) : []),
        ...title(R4(16, titleAt(b, 142, [142, 142, 160]), 116, 22), { align: 'left' }),
        ...text(r, R4(18, 168, 112, 6), range(b), { font: 'Mono', size: 3, color: r.ink, align: 'left', upper: true }),
        ...note(R4(18, 176, 112, 18), { align: 'left', font: 'Kalam', color: r.ink, size: 4.4 }),
      ]
    case 'scrapbook': {
      const others = b.prints.filter((p) => p !== b.hero)
      const print = (src: string, x: number, y: number, w: number, h: number, rot: number): Box[] => [
        rect(x - 3, y - 3, w + 6, h + 12, { fill: '#fffdf7', rot, shadow: true }),
        src === 'meadow' ? { t: 'garden', x, y, w, h, rot } : { t: 'img', x, y, w, h, src, fit: 'cover', rot, alt: 'Photo unavailable' },
      ]
      const tape = (x: number, y: number, rot: number) => rect(x, y, 22, 6, { fill: '#f3e9a6', op: 0.75, rot })
      return [
        bg,
        rect(8, 12, 132, 112, { fill: '#f2e6cf', rot: -3 }),
        rect(16, 18, 118, 104, { fill: '#d8c4a2', rot: 2 }),
        ...(others[0] ? print(others[0], 74, 62, 54, 44, 6) : []),
        rect(19, 21, 70, 70, { fill: '#fffdf7', rot: -5, shadow: true }),
        hero(b, 22, 24, 64, 56, { rot: -5 }),
        ...(others[1] ? print(others[1], 30, 96, 40, 30, -3) : []),
        tape(14, 18, -28),
        tape(74, 16, 24),
        tape(108, 58, 30),
        rect(22, 138, 104, 26, { fill: '#fffdf7', rot: -2, shadow: true }),
        ...title(R4(24, 139, 100, 24), { rot: -2, color: r.ink }),
        ...note(R4(18, 170, 112, 12), { font: 'Kalam', color: r.ink, size: 4.6 }),
        ...text(r, R4(18, 186, 112, 8), range(b), { font: 'Kalam', size: 3.8, color: r.accent, align: 'center' }),
      ]
    }
    case 'dark': {
      const ty = titleAt(b, 134, [24, 134, 150])
      return [
        bg,
        hero(b, 0, 62, W, 62),
        ...title(R4(12, ty, 124, 14), { upper: true, ls: 2 }),
        ...note(R4(16, ty + 16, 116, 10), { size: 3.6, font: 'FrauncesItalic', color: r.accent }),
        rect(54, 176, 40, 0.25, { fill: r.accent }),
        ...text(r, R4(10, 180, 128, 14), 'A LittleDays picture\n' + range(b) + ' · ' + kept(b), { font: 'Mono', size: 2.6, color: '#9c968c', align: 'center', upper: true, ls: 0.8, lh: 1.6 }),
      ]
    }
    case 'field': {
      const first = b.days[0],
        last = b.days[b.days.length - 1]
      const plate = b.hero === 'meadow' && !first ? [] : [rect(49, 124, 50, 40, { fill: '#efe9d8' }), hero(b, 51, 126, 46, 36)]
      return [
        bg,
        { t: 'rules', x: 0, y: 0, w: W, h: H, gap: 1.4, color: '#ffffff12' },
        { t: 'rules', x: 0, y: 0, w: W, h: H, gap: 1.8, color: '#00000010', vertical: true },
        rect(0, 0, 14, H, { fill: '#4a5739' }),
        rect(14, 0, 0.6, H, { fill: '#00000030' }),
        rect(34, 50, 80, 56, { fill: '#efe9d8', stroke: '#2f3a2f', sw: 0.4, r: 2, shadow: true }),
        rect(37, 53, 74, 50, { stroke: '#2f3a2f', sw: 0.2, r: 1 }),
        ...title(R4(40, 56, 68, 26), { color: '#2f3a2f', upper: true, ls: 0.4 }),
        ...text(r, R4(40, 84, 68, 6), first ? dots(first) + (last !== first ? ' – ' + dots(last) : '') : range(b), { font: 'Mono', size: 2.8, color: '#2f3a2f', align: 'center' }),
        ...text(r, R4(40, 92, 68, 6), kept(b), { font: 'Mono', size: 2.8, color: '#6a5a3a', align: 'center', upper: true }),
        ...plate,
        ...note(R4(30, 172, 88, 14), { color: '#efe9d8', font: 'Mono', size: 3.2 }),
      ]
    }
    case 'chapters': {
      const number = b.period.length === 4 ? b.period : b.period.slice(5)
      return [
        bg,
        hero(b, 0, 0, 74, H),
        ...text(r, R4(80, 22, 62, 60), number, { font: 'FrauncesBlack', size: b.period.length === 4 ? 18 : 40, color: r.coverInk, align: 'left', lh: 1 }),
        rect(80, 86, 24, 0.5, { fill: r.coverInk }),
        ...title(R4(80, titleAt(b, 94, [94, 120, 150]), 62, 40), { align: 'left', valign: 'top' }),
        ...note(R4(80, 160, 62, 20), { align: 'left', size: 3.6 }),
        ...text(r, R4(80, 188, 62, 6), range(b), { font: 'Bold', size: 3, color: r.coverInk, align: 'left', upper: true, ls: 0.6 }),
      ]
    }
    default: {
      // Original: the cover every existing book already has.
      const ty = titleAt(b, 40, [40, 120, 150])
      return [
        bg,
        ...text(r, R4(14, 28, 120, 6), 'LittleDays  /  ' + b.period, { font: 'Body', size: 3.5, color: r.coverInk, align: 'center', ls: 0.7 }),
        ...title(R4(14, ty, 120, 32)),
        hero(b, 14, ty > 40 ? 34 : 78, 120, 84, { r: r.style === 'Botanical' ? 8 : 1 }),
        ...note(R4(14, 172, 120, 20), { size: 4.9 }),
      ]
    }
  }
}

export function drawPage(b: Book, page: Page): Box[] {
  if (page.kind === 'cover') return drawCover(b)
  const r = b.r,
    W = PAGE.w,
    H = PAGE.h,
    id = r.tpl.id,
    out: Box[] = [rect(0, 0, W, H, { fill: r.paper })]
  const folio = (n: number, o: Partial<Extract<Box, { t: 'text' }>> = {}) =>
    text(r, R4(14, 198, 120, 6), String(n), { font: r.label, size: 2.8, color: r.ink, align: 'center', op: 0.6, ...o })
  if (id === 'field') {
    out.push({ t: 'rules', x: 0, y: 13.5, w: W, h: 184, gap: 7, color: '#a9c1d3' })
    out.push(rect(30, 0, 0.35, H, { fill: '#d88a7a' }))
  }
  if (id === 'pressed') out.push(rect(8, 8, 132, 194, { stroke: r.accent, sw: 0.25 }))
  if (page.kind === 'opener') {
    if (id === 'chapters')
      return [
        rect(0, 0, W, H, { fill: r.paper }),
        ...text(r, R4(14, 40, 120, 70), page.number, { font: 'FrauncesBlack', size: 44, color: r.accent, align: 'left', lh: 1 }),
        rect(14, 112, 40, 0.6, { fill: r.ink }),
        ...text(r, R4(14, 118, 120, 16), page.label, { font: r.title, size: 10, color: r.ink, align: 'left', lh: 1.1 }),
        ...text(r, R4(14, 136, 120, 8), page.sub, { font: r.label, size: 3.4, color: r.ink, align: 'left', upper: true, ls: 0.6 }),
      ]
    return out
  }
  if (page.kind === 'end') {
    const f = endFrame(r)
    out.push(...text(r, R4(f.x, 26, f.w, 14), 'One last thought', { font: r.title, size: Math.min(8, r.titleSize), align: r.align === 'justify' ? 'left' : r.align, lh: 1.15 }))
    out.push(...text(r, f, page.text, {}))
    out.push(...folio(page.n))
    return out
  }
  const fs = frames(r, page.slots, page.variant)
  page.slots.forEach((s, i) => {
    const f = fs[i],
      head = s.title ? s.title : '',
      when = s.cont ? 'continued · ' + short(s.date) : pretty(s.date),
      badge = s.kind === 'voice' ? ' · voice note' : s.kind === 'video' ? ' · video' : ''
    switch (id) {
      case 'meadow':
        if (f.photo) out.push(photoBox(s, f.photo, { r: 6, bg: '#efe9d6' }))
        out.push(...text(r, f.date!, '✿ ' + when + badge, { font: r.title, size: 5, color: r.accent, align: 'center' }))
        out.push(...text(r, f.head!, head, { font: 'Bold', size: 4.4, align: 'center' }))
        break
      case 'margin':
        if (f.photo) out.push(photoBox(s, f.photo, { bg: '#f1ede4' }))
        out.push(...text(r, f.date!, when + badge, { font: r.label, size: 2.9, color: r.accent, align: 'left', upper: true, ls: 0.7 }))
        out.push(...text(r, f.head!, head, { font: r.title, size: 5.2, align: 'left' }))
        break
      case 'magazine':
        if (f.photo) out.push(photoBox(s, f.photo, { bg: f.photo.bg }))
        out.push(...text(r, f.head!, head || (s.cont ? '' : pretty(s.date)), { font: r.title, size: 8, align: 'left', lh: 1.05, upper: !s.title }))
        out.push(...text(r, f.date!, s.title || s.cont ? when + badge : badge.slice(3), { font: 'Bold', size: 3, color: r.accent, align: 'left', upper: true, ls: 0.4 }))
        if (f.photo && page.variant % 2 === 0) out.push(rect(43, 142, 0.3, 52, { fill: r.ink, op: 0.4 }))
        break
      case 'roll': {
        const y = f.photo ? f.photo.y - 4 : f.date!.y - 3
        if (f.photo) {
          out.push(rect(8, y, 132, 42, { fill: '#1b1613' }))
          for (let k = 0; k < 16; k++) {
            out.push(rect(10 + k * 8.2, y + 1, 3, 1.5, { fill: '#5a4a3a' }))
            out.push(rect(10 + k * 8.2, y + 39.5, 3, 1.5, { fill: '#5a4a3a' }))
          }
          out.push(photoBox(s, f.photo, { bg: '#141110' }))
          out.push(...text(r, R4(f.photo.x + 2, f.photo.y + f.photo.h - 6, f.photo.w - 4, 5), stamp(s.date), { font: 'Mono', size: 3, color: '#ff9a3c', align: 'right' }))
          out.push(...text(r, f.date!, page.n + '/' + (i + 1) + 'A' + badge, { font: 'Mono', size: 2.8, color: '#e8742a', align: 'left' }))
          out.push(...text(r, f.head!, head || pretty(s.date), { font: 'Mono', size: 3.6, color: '#f3e7cf', align: 'left', lh: 1.3 }))
        } else {
          out.push(rect(10, y, 128, 0.3, { fill: r.ink, op: 0.4 }))
          out.push(...text(r, f.date!, stamp(s.date) + (s.cont ? '  continued' : '') + badge, { font: 'Mono', size: 3, color: r.accent, align: 'left' }))
          out.push(...text(r, f.head!, head, { font: 'Mono', size: 3.8, align: 'left' }))
        }
        break
      }
      case 'pressed':
        if (f.photo) {
          out.push(rect(f.photo.x - 2, f.photo.y - 2, f.photo.w + 4, f.photo.h + 4, { fill: '#fffdf6', stroke: r.accent, sw: 0.25 }))
          out.push(photoBox(s, f.photo, { bg: '#fffdf6' }))
        }
        out.push(rect(f.date!.x - 3, f.date!.y - 3, f.date!.w + 6, f.text.y + f.text.h - f.date!.y + 5, { fill: '#fffcf4', stroke: r.accent, sw: 0.2, r: 2 }))
        out.push(...text(r, f.date!, when + badge, { font: r.label, size: 3.8, color: r.accent }))
        out.push(...text(r, f.head!, head, { font: r.title, size: 4.6 }))
        if (page.slots.length > 1 && i === 0) out.push(...text(r, R4(14, 99, 120, 8), '❦  ❦  ❦', { size: 4, color: r.accent, align: 'center', font: 'Fraunces' }))
        break
      case 'postcards': {
        const back = f.photo ? R4(14, 100, 120, 96) : R4(14, 24, 120, 172)
        if (f.photo) {
          out.push(rect(14, 12, 120, 84, { fill: '#ffffff', shadow: true }))
          out.push(photoBox(s, f.photo, { bg: '#ffffff' }))
        }
        out.push(rect(back.x, back.y, back.w, back.h, { fill: '#fffdf8', stroke: '#c9c1b2', sw: 0.3, shadow: true }))
        out.push(rect(84, back.y + 8, 0.3, back.h - 16, { fill: '#c9c1b2' }))
        out.push(rect(112, back.y + 6, 18, 22, { stroke: r.accent, sw: 0.5, dash: true }))
        out.push(...text(r, R4(112, back.y + 9, 18, 16), short(s.date).replace(' ', '\n'), { font: 'Mono', size: 2.8, color: r.accent, align: 'center', lh: 1.3, valign: 'middle' }))
        out.push({ t: 'rules', x: 88, y: back.y + 40, w: 42, h: 30, gap: 9, color: '#c9c1b2' })
        out.push(...text(r, R4(88, back.y + 33, 42, 8), s.place || '', { font: 'Kalam', size: 3.8, color: r.ink, align: 'left' }))
        out.push(...text(r, f.date!.y === 134 ? R4(88, back.y + 42, 42, 8) : R4(88, back.y + 42, 42, 8), pretty(s.date) + badge, { font: 'Kalam', size: 3.4, color: r.ink, align: 'left' }))
        out.push(...text(r, f.head!, head, { font: 'KalamBold', size: 4.4, align: 'left' }))
        break
      }
      case 'scrapbook':
        if (f.photo) {
          const p = f.photo
          out.push(rect(p.x - 3, p.y - 3, p.w + 6, p.h + 11, { fill: '#fffdf7', rot: p.rot, shadow: true }))
          out.push(photoBox(s, p, { rot: p.rot, bg: '#f4efe6' }))
          out.push(rect(p.x + p.w / 2 - 10, p.y - 6, 20, 6, { fill: '#f3e9a6', op: 0.75, rot: (p.rot || 0) * -3 }))
        } else {
          out.push(rect(f.date!.x - 4, f.date!.y - 4, f.date!.w + 8, f.text.y + f.text.h - f.date!.y + 6, { fill: '#fffdf7', rot: i % 2 ? 1 : -1, shadow: true }))
        }
        out.push(...text(r, f.date!, when + badge, { font: 'Kalam', size: 3.4, color: r.accent, align: 'left' }))
        out.push(...text(r, f.head!, head, { font: 'KalamBold', size: 4.4, align: 'left' }))
        break
      case 'dark':
        out.push(...text(r, R4(14, 8, 120, 5), s.cont ? '' : 'Chapter ' + page.n, { font: 'Mono', size: 2.6, color: r.accent, align: 'center', upper: true, ls: 1 }))
        out.push(...text(r, f.head!, s.cont ? '' : head || short(s.date), { font: r.title, size: 7, align: 'center', upper: true, ls: 0.8, lh: 1.15, valign: 'middle' }))
        if (f.photo) out.push(photoBox(s, f.photo, { bg: '#000000' }))
        out.push(...text(r, f.date!, when + badge, { font: 'Mono', size: 2.8, color: r.accent, align: 'center', upper: true, ls: 0.6 }))
        break
      case 'field': {
        const d = f.date!
        out.push(...text(r, R4(d.x, d.y, d.w, 9), s.date.slice(8, 10), { font: 'Mono', size: 7, color: r.accent, align: 'center', lh: 1 }))
        out.push(...text(r, R4(d.x, d.y + 9, d.w, 5), short(s.date).split(' ')[1] || '', { font: 'Mono', size: 2.6, color: r.accent, align: 'center', upper: true }))
        if (s.cont) out.push(...text(r, R4(d.x, d.y + 14, d.w, 5), 'cont.', { font: 'Mono', size: 2.4, color: r.accent, align: 'center' }))
        if (f.photo) {
          const p = f.photo
          out.push(photoBox(s, p, { bg: p.bg }))
          for (const [cx, cy, rot] of [[p.x - 1.5, p.y - 1.5, 45], [p.x + p.w - 3.5, p.y - 1.5, 135], [p.x - 1.5, p.y + p.h - 3.5, -45], [p.x + p.w - 3.5, p.y + p.h - 3.5, -135]] as const)
            out.push(rect(cx, cy, 5, 5, { fill: '#2f3a2f', op: 0.75, rot, r: 0.4 }))
        }
        out.push(...text(r, f.head!, head + (badge && !head ? badge.slice(3) : ''), { font: 'Mono', size: 3.7, align: 'left', lh: 1.89, color: r.accent }))
        break
      }
      case 'chapters':
        if (f.photo) out.push(photoBox(s, f.photo, { bg: f.photo.bg }))
        out.push(...text(r, R4(f.date!.x, f.date!.y, f.date!.w, f.date!.h), s.date.slice(8, 10), { font: 'FrauncesBlack', size: f.date!.h * 0.8, color: r.accent, align: 'left', lh: 1 }))
        out.push(...text(r, R4(f.date!.x + 22, f.date!.y + f.date!.h - 6, f.date!.w - 22, 6), (s.cont ? 'continued · ' : '') + (pretty(s.date).split(' ').slice(1).join(' ')) + badge, { font: r.label, size: 2.8, color: r.ink, align: 'left', upper: true, ls: 0.4 }))
        out.push(...text(r, f.head!, head, { font: r.title, size: 5.6, align: 'left', lh: 1.15 }))
        break
      default:
        out.push(...text(r, R4(14, 12, 120, 5), 'LittleDays  /  ' + page.n, { font: 'Body', size: 3.5, color: r.ink, align: 'left', ls: 0.7 }))
        out.push(...text(r, f.date!, (s.cont ? 'continued · ' : '') + pretty(s.date) + badge, { font: r.title, size: 6.4, align: 'left' }))
        if (f.photo) out.push(photoBox(s, f.photo))
        out.push(...text(r, f.head!, head, { font: r.title, size: 5.2, align: 'left' }))
    }
    out.push(...text(r, f.textBox, s.text, { color: id === 'roll' && f.photo ? r.ink : undefined }))
  })
  if (id === 'magazine') out.push(...folio(page.n, { align: 'right', font: 'Bold' }))
  else if (id === 'margin')
    out.push(...text(r, R4(page.n % 2 ? 110 : 18, 196, 20, 5), String(page.n), { font: r.label, size: 2.8, color: r.accent, align: page.n % 2 ? 'right' : 'left' }))
  else if (id === 'meadow')
    out.push(...text(r, R4(14, 198, 120, 6), '— ' + page.n + ' —', { font: r.label, size: 2.8, color: r.accent, align: 'center' }))
  else if (id === 'chapters') out.push(...folio(page.n, { align: 'right', x: 80, w: 56 }))
  else out.push(...folio(page.n))
  return out
}

/** Fonts a book uses, so the PDF only embeds what it needs. */
export function fontsUsed(boxes: Box[]) {
  return Array.from(new Set(boxes.flatMap((b) => (b.t === 'text' ? [b.font] : []))))
}

// ─── Gallery ─────────────────────────────────────────────────────────────────
export type CoverChoice = 'garden' | 'entry' | 'upload'
export const coverChoice = (d: Design): CoverChoice =>
  d.coverPhoto ? 'upload' : d.cover ? 'entry' : 'garden'
export function describe(d: Design) {
  const t = templateById[isTemplate(d.template) ? d.template : 'classic']
  return t.id === 'classic' ? 'Original · ' + (d.style || 'Botanical') : t.name
}
