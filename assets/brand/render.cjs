// LittleDays launcher artwork: an open pocket journal whose two pages are leaves,
// a small amber sun in the gutter and one coral bookmark, on deep forest green.
// Original artwork, drawn here as SVG. Rasterised with sharp.
//
// Run (PowerShell):
//   $env:NODE_PATH='C:\Users\GNG\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\node_modules'
//   node assets/brand/render.cjs [previewDir]
const fs = require('fs')
const path = require('path')
const sharp = require('sharp')

const here = __dirname
const assets = path.join(here, '..')
const previews = process.argv[2] || path.join(here, '..', '..', '..', 'work', 'brand-previews')

const C = {
  bgTop: '#2A5E3F',
  bgBottom: '#123423',
  splash: '#0F1912',
  cream: '#F6EEDC',
  creamShade: '#E9DcBf',
  stack: '#C9B48A',
  line: '#D6C49E',
  sunCore: '#FFD877',
  sun: '#F4AE3A',
  coral: '#EF6F55',
  coralShade: '#C9503F',
  shadow: '#06140C',
  cover: '#9C7E52',
}

// Local mark geometry, centred on (0,0). Right page; the left page is its mirror.
const PAGE = 'M0 52 L0 178 C78 182 236 150 288 -116 C214 -104 96 -60 0 52 Z'
const STACK = 'M0 178 C78 182 236 150 288 -116 L302 -98 C254 172 86 206 0 202 Z'
const COVER = 'M0 196 C86 200 248 168 302 -98 L316 -80 C266 190 92 228 0 226 Z'
const VEIN = 'M14 150 C90 140 190 90 246 -70'
const BOOKMARK = 'M-26 160 L26 160 L26 318 L0 290 L-26 318 Z'
const SUN = { x: 0, y: -30, r: 84 }

function mark({ mono = false } = {}) {
  if (mono) {
    // Single colour silhouette. Gaps are cut with a mask so parts stay separate.
    return `
  <defs>
    <mask id="cut" maskUnits="userSpaceOnUse" x="-400" y="-400" width="800" height="800">
      <rect x="-400" y="-400" width="800" height="800" fill="#fff"/>
      <line x1="0" y1="78" x2="0" y2="176" stroke="#000" stroke-width="14" stroke-linecap="round"/>
    </mask>
    <mask id="sunCut" maskUnits="userSpaceOnUse" x="-400" y="-400" width="800" height="800">
      <rect x="-400" y="-400" width="800" height="800" fill="#fff"/>
      <g fill="#000" stroke="#000" stroke-width="30" stroke-linejoin="round">
        <path d="${PAGE}"/><path d="${PAGE}" transform="scale(-1 1)"/>
      </g>
    </mask>
  </defs>
  <circle cx="${SUN.x}" cy="${SUN.y}" r="${SUN.r}" fill="#fff" mask="url(#sunCut)"/>
  <g mask="url(#cut)" fill="#fff">
    <path d="${COVER}"/><path d="${COVER}" transform="scale(-1 1)"/>
    <path d="${STACK}"/><path d="${STACK}" transform="scale(-1 1)"/>
    <path d="${PAGE}"/><path d="${PAGE}" transform="scale(-1 1)"/>
  </g>
  <path d="${BOOKMARK}" fill="#fff"/>`
  }
  return `
  <defs>
    <radialGradient id="sunG" cx="0.42" cy="0.38" r="0.7">
      <stop offset="0" stop-color="${C.sunCore}"/>
      <stop offset="1" stop-color="${C.sun}"/>
    </radialGradient>
    <linearGradient id="pageR" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="${C.creamShade}"/>
      <stop offset="0.35" stop-color="${C.cream}"/>
    </linearGradient>
    <linearGradient id="pageL" x1="1" y1="0" x2="0" y2="0">
      <stop offset="0" stop-color="#E2D3B2"/>
      <stop offset="0.4" stop-color="#F1E7D0"/>
    </linearGradient>
    <filter id="soft" x="-50%" y="-50%" width="200%" height="200%">
      <feGaussianBlur stdDeviation="16"/>
    </filter>
  </defs>
  <g opacity="0.45" filter="url(#soft)" transform="translate(0 26)">
    <path d="${COVER}" fill="${C.shadow}"/><path d="${COVER}" transform="scale(-1 1)" fill="${C.shadow}"/>
    <path d="${BOOKMARK}" fill="${C.shadow}"/>
  </g>
  <circle cx="${SUN.x}" cy="${SUN.y}" r="${SUN.r}" fill="url(#sunG)"/>
  <path d="${BOOKMARK}" fill="${C.coral}"/>
  <path d="M-26 160 L26 160 L26 236 L-26 236 Z" fill="${C.coralShade}"/>
  <path d="${COVER}" fill="${C.cover}"/>
  <path d="${COVER}" transform="scale(-1 1)" fill="${C.cover}"/>
  <path d="${STACK}" fill="${C.stack}"/>
  <path d="${STACK}" transform="scale(-1 1)" fill="${C.stack}"/>
  <path d="${PAGE}" fill="url(#pageR)"/>
  <path d="${PAGE}" transform="scale(-1 1)" fill="url(#pageL)"/>
  <path d="${VEIN}" fill="none" stroke="${C.line}" stroke-width="7" stroke-linecap="round"/>
  <path d="${VEIN}" transform="scale(-1 1)" fill="none" stroke="${C.line}" stroke-width="7" stroke-linecap="round"/>
  <path d="M0 58 L0 176" stroke="#BFA97E" stroke-width="5" stroke-linecap="round"/>`
}

// Bounding box of the mark is about x -316..316, y -114..318. Centre it optically.
const CY = 92
function svg({ bg = true, scale = 1.06, mono = false, size = 1024 } = {}) {
  const s = (size / 1024) * scale
  const background = bg
    ? `<defs><radialGradient id="bg" cx="0.5" cy="0.32" r="0.85">
        <stop offset="0" stop-color="${C.bgTop}"/><stop offset="1" stop-color="${C.bgBottom}"/>
      </radialGradient></defs><rect width="${size}" height="${size}" fill="url(#bg)"/>`
    : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  ${background}
  <g transform="translate(${size / 2} ${size / 2}) scale(${s}) translate(0 ${-CY})">${mark({ mono })}
  </g>
</svg>`
}

function backgroundSvg(size = 1024) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <defs><radialGradient id="bg" cx="0.5" cy="0.32" r="0.85">
    <stop offset="0" stop-color="${C.bgTop}"/><stop offset="1" stop-color="${C.bgBottom}"/>
  </radialGradient></defs><rect width="${size}" height="${size}" fill="url(#bg)"/></svg>`
}

function squirclePath(size, n = 5) {
  const r = size / 2
  const pts = []
  for (let i = 0; i < 360; i++) {
    const t = (i / 360) * Math.PI * 2
    const c = Math.cos(t), si = Math.sin(t)
    const x = r + r * Math.sign(c) * Math.abs(c) ** (2 / n)
    const y = r + r * Math.sign(si) * Math.abs(si) ** (2 / n)
    pts.push(`${x.toFixed(2)} ${y.toFixed(2)}`)
  }
  return 'M' + pts.join(' L') + ' Z'
}
function maskSvg(size, shape) {
  const body = shape === 'circle'
    ? `<circle cx="${size / 2}" cy="${size / 2}" r="${size / 2}" fill="#fff"/>`
    : `<path d="${squirclePath(size)}" fill="#fff"/>`
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">${body}</svg>`)
}

const png = (s) => sharp(Buffer.from(s)).png()

// Android launcher look: adaptive layers are 108dp, the visible mask is the middle 72dp.
async function launcherTile(px, shape) {
  const full = Math.round(px * 1.5)
  const layered = await sharp(Buffer.from(backgroundSvg(1024)))
    .composite([{ input: await png(svg({ bg: false, scale: ADAPTIVE })).toBuffer() }])
    .png()
    .toBuffer()
  const cropped = await sharp(layered)
    .resize(full, full)
    .extract({ left: Math.round((full - px) / 2), top: Math.round((full - px) / 2), width: px, height: px })
    .png()
    .toBuffer()
  return sharp(cropped).composite([{ input: maskSvg(px, shape), blend: 'dest-in' }]).png().toBuffer()
}

const ADAPTIVE = 0.84 // keeps the mark inside the 66% safe circle

async function main() {
  fs.mkdirSync(previews, { recursive: true })
  fs.writeFileSync(path.join(here, 'icon.svg'), svg())
  await png(svg()).toFile(path.join(assets, 'icon.png'))
  await png(svg({ bg: false, scale: ADAPTIVE })).toFile(path.join(here, 'adaptive-foreground.png'))
  await png(backgroundSvg()).toFile(path.join(here, 'adaptive-background.png'))
  await png(svg({ bg: false, scale: ADAPTIVE, mono: true })).toFile(path.join(here, 'adaptive-monochrome.png'))
  // Splash: mark only on transparent, shown on the #0F1912 splash colour.
  await png(svg({ bg: false, scale: 1.05 })).toFile(path.join(here, 'splash.png'))

  // Safe-zone check on the foreground.
  const safe = await sharp(path.join(here, 'adaptive-foreground.png'))
    .composite([{
      input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024"><circle cx="512" cy="512" r="${1024 * 0.33}" fill="none" stroke="#f0f" stroke-width="4"/></svg>`),
    }])
    .flatten({ background: '#333' })
    .png()
    .toFile(path.join(previews, 'safe-zone.png'))
  void safe

  // Preview sheet: 48 and 96 px, circle and squircle, on light and dark, plus folder grids.
  const others = ['#3D7BE0', '#E8E8E8', '#D9463B']
  const sheetW = 760, sheetH = 520
  const comps = []
  for (const [row, bgc] of [[0, '#F3F1EC'], [1, '#17181A']]) {
    const y0 = row * 260
    comps.push({ input: { create: { width: sheetW, height: 260, channels: 4, background: bgc } }, left: 0, top: y0 })
    let x = 24
    for (const px of [48, 96]) {
      for (const shape of ['circle', 'squircle']) {
        comps.push({ input: await launcherTile(px, shape), left: x, top: y0 + 40 })
        x += px + 28
      }
    }
    // iOS-style full icon.png at 48 and 96
    for (const px of [48, 96]) {
      const t = await sharp(path.join(assets, 'icon.png')).resize(px, px).composite([{ input: maskSvg(px, 'squircle'), blend: 'dest-in' }]).png().toBuffer()
      comps.push({ input: t, left: x, top: y0 + 40 })
      x += px + 28
    }
    // Folder: 4 icons at 22px inside a 64px rounded box, and a monochrome themed icon at 48.
    const folder = 64, cell = 22
    comps.push({
      input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${folder}" height="${folder}"><rect width="${folder}" height="${folder}" rx="18" fill="${row ? '#3A3C40' : '#D8D5CE'}"/></svg>`),
      left: 24, top: y0 + 170,
    })
    const minis = [await launcherTile(cell, 'circle')]
    for (const c of others) minis.push(await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${cell}" height="${cell}"><circle cx="${cell / 2}" cy="${cell / 2}" r="${cell / 2}" fill="${c}"/></svg>`)).png().toBuffer())
    minis.forEach((m, i) => comps.push({ input: m, left: 24 + 8 + (i % 2) * (cell + 4), top: y0 + 170 + 8 + Math.floor(i / 2) * (cell + 4) }))
    // Monochrome themed icon (Android 13 themed icons): tint on a pale/dark disc.
    const tint = row ? '#C8E6C9' : '#1F3A2A', disc = row ? '#2E3B32' : '#D6E8D7'
    const monoFull = await sharp(path.join(here, 'adaptive-monochrome.png')).resize(72, 72).extract({ left: 12, top: 12, width: 48, height: 48 }).toBuffer()
    const tinted = await sharp({ create: { width: 48, height: 48, channels: 4, background: tint } }).composite([{ input: monoFull, blend: 'dest-in' }]).png().toBuffer()
    const themed = await sharp({ create: { width: 48, height: 48, channels: 4, background: disc } })
      .composite([{ input: tinted }, { input: maskSvg(48, 'circle'), blend: 'dest-in' }]).png().toBuffer()
    comps.push({ input: themed, left: 120, top: y0 + 178 })
    // Splash preview (small)
    const spl = await sharp(path.join(here, 'splash.png')).resize(60, 60).toBuffer()
    comps.push({ input: { create: { width: 90, height: 90, channels: 4, background: C.splash } }, left: 200, top: y0 + 156 })
    comps.push({ input: spl, left: 215, top: y0 + 171 })
  }
  const sheet = await sharp({ create: { width: sheetW, height: sheetH, channels: 4, background: '#fff' } })
    .composite(comps).png().toBuffer()
  await sharp(sheet).toFile(path.join(previews, 'sheet.png'))
  await sharp(sheet).resize(sheetW * 2, sheetH * 2, { kernel: 'nearest' }).toFile(path.join(previews, 'sheet-2x.png'))
  for (const px of [48, 96]) {
    await sharp(await launcherTile(px, 'circle')).toFile(path.join(previews, `launcher-circle-${px}.png`))
    await sharp(await launcherTile(px, 'squircle')).toFile(path.join(previews, `launcher-squircle-${px}.png`))
  }
  console.log('done', previews)
}
main().catch((e) => {
  console.error(e)
  process.exit(1)
})
