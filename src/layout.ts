import {
  type Memory,
  type Design,
  type Journal,
  pages,
  pretty,
  dates,
  slot,
  available,
  quantity,
} from './journal'
import {
  type Book,
  type Box,
  type FontKey,
  PAGE,
  resolve,
  paginate,
  drawPage,
  fontFaces,
  fontsUsed,
} from './templates'

const isPhoto = (e: { media: { kind: string }[] }) => e.media.some((m) => m.kind === 'photo')

/**
 * One resolved book: design, content and pages. The cover, reader, studio
 * preview and PDF all draw from `book` (see src/templates.ts).
 */
export function layout(j: Journal, period: string, today: string) {
  const d: Design = j.designs[period] || {},
    items = pages(j, period, today),
    r = resolve(d, j.prefs.style),
    style = r.style
  const title = d.title || pretty(period),
    chosen = items.find((e) => e.id === d.cover && isPhoto(e))
  const letters = available(j, items).filter(
    (l) =>
      l.source &&
      l.replies.length &&
      l.due.slice(0, 10) <= today &&
      l.replies.every((r) => !j.sensitive.includes(r.date)),
  )
  const inside = items.map((e) => {
    let media = e.media
    // A chosen photo within the cover entry leads that entry everywhere.
    if (chosen && e.id === chosen.id && d.coverIndex) {
      const photos = e.media.filter((m) => m.kind === 'photo'),
        pick = photos[d.coverIndex]
      if (pick) media = [pick, ...e.media.filter((m) => m !== pick)]
    }
    return {
      ...e,
      media,
      text: [
        e.text,
        ...letters
          .filter((l) => l.source === e.id)
          .map((l) =>
            [l.question, ...l.replies.map((x) => pretty(x.date) + ' · ' + x.text)].join('\n'),
          ),
      ]
        .filter(Boolean)
        .join('\n\n'),
    }
  })
  const days = dates(items)
  // Templates that lead with a photo use the book's first photo unless the
  // person chose the garden. A chosen cover that is now hidden or excluded
  // falls back to the garden, visibly (coverMissing).
  const auto =
    !d.coverPhoto && !d.cover && !d.garden && r.tpl.photoCover ? inside.find(isPhoto) : undefined
  const cover = chosen ? inside.find((e) => e.id === chosen.id) : auto
  const places = inside.map((e) => e.place).filter(Boolean) as string[]
  const place = places.sort(
    (a, b) => places.filter((x) => x === b).length - places.filter((x) => x === a).length,
  )[0]
  const book: Book = {
    r,
    period,
    title,
    note: d.note || quantity(days.length, 'day') + ' kept',
    end: d.end,
    hero: d.coverPhoto ? 'upload' : cover ? cover.id : 'meadow',
    prints: inside.filter(isPhoto).map((e) => e.id).slice(0, 6),
    days,
    place,
    pages: paginate(r, inside, period, d.end),
  }
  return {
    d,
    title,
    style,
    colors: [r.cover, r.coverInk, r.paper] as [string, string, string],
    cover,
    /** The chosen cover memory is hidden, excluded or has no photo: the garden shows. */
    coverMissing: !!d.cover && !chosen && !d.coverPhoto,
    items: inside,
    period,
    days,
    font: fontFaces[r.title].native,
    template: r.tpl.id,
    book,
    coverDays: days
      .filter((_, i) => period.length !== 4 || i < 31)
      .map((day, i) => (period.length === 4 ? '2000-01-' + String(i + 1).padStart(2, '0') : day)),
  }
}
export type Edition = ReturnType<typeof layout>
/** Marks a photo that a proof shows as an empty, labelled frame. */
export const PLACEHOLDER = 'placeholder:missing'
export const esc = (s = '') =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
export const caption = (e: Memory) =>
  e.text || e.title || (e.media.some((m) => m.kind === 'voice') ? 'A voice note' : '')

/**
 * Fonts for offline PDF output. src/fonts.ts reads the bundled font files and
 * registers them here as data URIs; until then the CSS fallback stacks apply.
 */
export const printFonts: Partial<Record<FontKey, string>> = {}
export function setPrintFont(key: FontKey, dataUri: string) {
  printFonts[key] = dataUri
}

const hue = ['#ff8960', '#fffdf4', '#ffc73a', '#f59db0', '#bfa7fc', '#ff6855']
const radius = (r: number | 'oval' | 'arch' | undefined, u: number) =>
  r === 'oval'
    ? '50%'
    : r === 'arch'
      ? 60 * u + 'mm ' + 60 * u + 'mm ' + 3 * u + 'mm ' + 3 * u + 'mm'
      : r
        ? r * u + 'mm'
        : '0'
function boxHtml(b: Box, images: Record<string, string>, book: Edition, u: number) {
  const mm = (n: number) => +(n * u).toFixed(3) + 'mm'
  let css =
    'left:' + mm(b.x) + ';top:' + mm(b.y) + ';width:' + mm(b.w) + ';height:' + mm(b.h) + ';'
  if (b.rot) css += 'transform:rotate(' + b.rot + 'deg);'
  if (b.op != null) css += 'opacity:' + b.op + ';'
  switch (b.t) {
    case 'rect':
      return (
        '<div style="' +
        css +
        (b.fill ? 'background:' + b.fill + ';' : '') +
        (b.stroke ? 'border:' + mm(b.sw || 0.3) + ' ' + (b.dash ? 'dashed' : 'solid') + ' ' + b.stroke + ';' : '') +
        'border-radius:' + radius(b.r, u) + ';' +
        (b.shadow ? 'box-shadow:0 ' + mm(0.6) + ' ' + mm(1.8) + ' rgba(0,0,0,.28);' : '') +
        '"></div>'
      )
    case 'rules': {
      const line = b.color,
        dir = b.vertical ? 'to right' : 'to bottom'
      return (
        '<div style="' + css + 'background:repeating-linear-gradient(' + dir + ',transparent 0,transparent ' +
        mm(b.gap - 0.25) + ',' + line + ' ' + mm(b.gap - 0.25) + ',' + line + ' ' + mm(b.gap) + ')"></div>'
      )
    }
    case 'garden': {
      const size = Math.min(b.w * 0.096, b.h * 0.212) * 1.2
      return (
        '<div class="meadow" style="' + css + 'border-radius:' + radius(b.r, u) + '">' +
        (images.meadow ? '<img src="' + images.meadow + '">' : '') +
        book.coverDays
          .map((d) => {
            const day = +d.slice(-2),
              { x, y } = slot(day)
            return '<b style="left:' + x + '%;top:' + y + '%;font-size:' + mm(size) + ';color:' + hue[(day - 1) % 6] + '">✿</b>'
          })
          .join('') +
        '</div>'
      )
    }
    case 'img': {
      const src = images[b.src]
      if (src === PLACEHOLDER)
        return '<div class="missing" style="' + css + '">' + esc(b.alt) + '</div>'
      if (!src) return ''
      const fx = (b.fx ?? 0.5) * 100 + '% ',
        fy = (b.fy ?? 0.5) * 100 + '%'
      return (
        '<div class="ph" style="' + css + 'border-radius:' + radius(b.r, u) + ';' + (b.bg ? 'background:' + b.bg : '') + '">' +
        '<img src="' + src + '" style="object-fit:' + b.fit + ';object-position:' + fx + fy +
        (b.zoom && b.zoom !== 1 ? ';transform:scale(' + b.zoom + ');transform-origin:' + fx + fy : '') +
        '"></div>'
      )
    }
    case 'text': {
      const f = fontFaces[b.font]
      return (
        '<div class="tx" style="' + css +
        'font-family:' + f.css.replace(/"/g, "'") + ';font-size:' + mm(b.size) + ';line-height:' + b.lh.toFixed(3) +
        ';color:' + b.color + ';text-align:' + b.align + ';justify-content:' +
        (b.valign === 'middle' ? 'center' : b.valign === 'bottom' ? 'flex-end' : 'flex-start') +
        (b.upper ? ';text-transform:uppercase' : '') +
        (b.ls ? ';letter-spacing:' + mm(b.ls) : '') +
        '"><div dir="auto">' + esc(b.text) + '</div></div>'
      )
    }
  }
}

export function printHtml(
  book: Edition,
  images: Record<string, string>,
  size: 'A5' | 'A4' = 'A5',
  proof = false,
) {
  // A4 is the same page scaled up, so page breaks match the A5 preview.
  const u = (size === 'A5' ? 209.4 : 296.4) / PAGE.h
  const drawn = book.book.pages.map((p) => drawPage(book.book, p))
  const faces = fontsUsed(drawn.flat())
    .filter((k) => printFonts[k] && fontFaces[k].embed)
    .map(
      (k) =>
        '@font-face{font-family:"' + fontFaces[k].embed + '";src:url(' + printFonts[k] + ') format("truetype")}',
    )
    .join('')
  const body = drawn
    .map((boxes) => '<div class="pg">' + boxes.map((b) => boxHtml(b, images, book, u)).join('') + '</div>')
    .join('')
  return (
    '<!doctype html><html><head><meta charset="utf-8"><style>' +
    faces +
    '@page{size:' + size + ';margin:0}*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}' +
    'body{margin:0;background:' + book.book.r.paper + '}' +
    '.pg{position:relative;width:' + (PAGE.w * u).toFixed(2) + 'mm;height:' + (PAGE.h * u).toFixed(2) +
    'mm;margin:0 auto;overflow:hidden;break-after:page;page-break-after:always}.pg:last-of-type{break-after:auto;page-break-after:auto}' +
    '.pg>div{position:absolute}.tx{display:flex;flex-direction:column;overflow:hidden;white-space:pre-wrap;overflow-wrap:anywhere}' +
    '.ph{overflow:hidden}.ph img{width:100%;height:100%;display:block}' +
    '.meadow{overflow:hidden}.meadow img{position:absolute;left:0;top:0;width:100%;height:100%;object-fit:fill}' +
    '.meadow b{position:absolute;transform:translate(-50%,-50%);line-height:1}' +
    'div.missing{border:1.5pt dashed #8a8a8a;color:#555;background:#f4f4f0;display:flex;align-items:center;justify-content:center;font:9pt sans-serif;text-align:center;padding:2mm}' +
    'aside{position:fixed;bottom:4mm;right:6mm;font:10pt sans-serif;background:white;color:#333;padding:2mm}' +
    '</style></head><body>' +
    body +
    (proof ? '<aside>LittleDays · Print proof</aside>' : '') +
    '</body></html>'
  )
}
