import { mix, type Moment, type Phase, type Season, type Weather } from '../src/scene/moment'

/**
 * Paints the living scene as a handful of SVG layers that share one
 * coordinate space: a fixed height of 500 units and a width that follows
 * the screen, so nothing is cropped on a phone or a wide window.
 * Everything is derived from a seed, so the same moment always paints the
 * same picture; only the moving layers (clouds, mist, tree, particles) move.
 */
export const VB_H = 500
export const HORIZON = 262 // far ridge base line
const r1 = (n: number) => Math.round(n * 10) / 10

// ───────────── deterministic randomness ─────────────
export function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function noise1(seed: number, points: number) {
  const rand = rng(seed)
  const v = Array.from({ length: points + 2 }, () => rand())
  return (x: number) => {
    const p = Math.max(0, Math.min(points, x * points))
    const i = Math.floor(p)
    const f = p - i
    const s = (1 - Math.cos(f * Math.PI)) / 2
    return v[i] * (1 - s) + v[i + 1] * s
  }
}

// ───────────── colour ─────────────
const SKY: Record<Phase, string[]> = {
  dawn: ['#56679F', '#A58DBE', '#EFA9A0', '#FBDDB8'],
  day: ['#2C73C0', '#5A9DDA', '#9FCBEA', '#E2EFF1'],
  sunset: ['#283670', '#6E4C8C', '#E0735A', '#FFC271'],
  night: ['#060D22', '#101F44', '#1F3463', '#34497A'],
}
const BODY: Record<
  Phase,
  { disc: string; glow: string; x: number; y: number; r: number; glowR: number }
> = {
  dawn: { disc: '#FFF0CF', glow: '#FFC99A', x: 0.24, y: 236, r: 24, glowR: 170 },
  day: { disc: '#FFFBEA', glow: '#FFF3CF', x: 0.56, y: 64, r: 22, glowR: 140 },
  sunset: { disc: '#FFE3A0', glow: '#FF9450', x: 0.3, y: 222, r: 32, glowR: 210 },
  night: { disc: '#F4EACB', glow: '#9FB5E2', x: 0.56, y: 66, r: 19, glowR: 120 },
}
const CLOUD: Record<Phase, { lit: string; shade: string; litBelow: boolean }> = {
  dawn: { lit: '#FFE0D2', shade: '#9A8CB3', litBelow: true },
  day: { lit: '#FFFFFF', shade: '#B4C8DB', litBelow: false },
  sunset: { lit: '#FFB487', shade: '#6A5285', litBelow: true },
  night: { lit: '#5B6C93', shade: '#1C2845', litBelow: false },
}
const GREY: Record<Phase, string> = {
  dawn: '#8B86A0',
  day: '#8E99A6',
  sunset: '#5B5470',
  night: '#161D2C',
}
const RAIN_GREY: Record<Phase, string> = {
  dawn: '#6E6A84',
  day: '#6B7684',
  sunset: '#4A4560',
  night: '#111725',
}

interface Land {
  far: string
  hill: string
  hillShade: string
  meadow: string
  meadowDark: string
  leaves: [string, string, string]
  trunk: string
  bare: boolean
}
const LAND: Record<Season, Land> = {
  spring: {
    far: '#8FB3C9',
    hill: '#8CC26C',
    hillShade: '#5F9A4F',
    meadow: '#7FBB5D',
    meadowDark: '#4C8742',
    leaves: ['#FAD3DE', '#F0A8BF', '#D47E9D'],
    trunk: '#5B4636',
    bare: false,
  },
  summer: {
    far: '#7FA7C4',
    hill: '#62A953',
    hillShade: '#3D7F3D',
    meadow: '#58A24A',
    meadowDark: '#2E6C36',
    leaves: ['#7DBE5A', '#4C9446', '#2D6A34'],
    trunk: '#4F3B2C',
    bare: false,
  },
  autumn: {
    far: '#9CB0C3',
    hill: '#CDAE5C',
    hillShade: '#A1803C',
    meadow: '#BCA24C',
    meadowDark: '#7C682E',
    leaves: ['#FFD866', '#F2A93B', '#CF6E27'],
    trunk: '#4A3428',
    bare: false,
  },
  winter: {
    far: '#AABDCC',
    hill: '#AAB896',
    hillShade: '#7E9272',
    meadow: '#A0B088',
    meadowDark: '#6C7F5E',
    leaves: ['#000000', '#000000', '#000000'],
    trunk: '#4B3E3A',
    bare: true,
  },
}

function tint(c: string, phase: Phase): string {
  switch (phase) {
    case 'dawn':
      return mix(mix(c, '#F2B6BE', 0.16), '#46477A', 0.24)
    case 'sunset':
      return mix(mix(c, '#FF9A5A', 0.2), '#35264F', 0.4)
    case 'night':
      return mix(c, '#0B1730', 0.74)
    default:
      return c
  }
}

function weatherSky(stops: string[], m: Moment): string[] {
  const w = m.weather
  if (w === 'clear') return stops
  const target =
    w === 'rain'
      ? RAIN_GREY[m.phase]
      : w === 'mist'
        ? mix('#DCE2E4', stops[3], 0.3)
        : w === 'snow'
          ? mix('#C9D0D8', GREY[m.phase], m.phase === 'day' ? 0 : 0.6)
          : GREY[m.phase]
  const amt =
    w === 'rain'
      ? [0.68, 0.62, 0.5, 0.28]
      : w === 'mist'
        ? [0.3, 0.38, 0.48, 0.55]
        : [0.5, 0.45, 0.35, 0.18]
  return stops.map((c, i) => mix(c, target, amt[i]))
}

function weatherLand(c: string, w: Weather): string {
  if (w === 'rain') return mix(c, '#2E3742', 0.22)
  if (w === 'cloudy') return mix(c, '#56606B', 0.1)
  if (w === 'mist') return mix(c, '#C8D0D4', 0.18)
  return c
}

export interface ScenePaint {
  W: number
  sky: string
  glow: { svg: string; cx: number; cy: number; r: number; opacity: number }
  rays: { svg: string; cx: number; cy: number; size: number } | null
  clouds: { svg: string; x: number; y: number; w: number; h: number; speed: number; opacity: number }[]
  back: string
  tree: { svg: string; x: number; y: number; w: number; h: number }
  mist: string | null
  front: string
  particles: {
    kind: 'petal' | 'leaf' | 'mote' | 'firefly' | 'frost' | 'snow' | 'none'
    colors: string[]
  }
  rain: boolean
  stars: boolean
  base: string // colour behind everything, matches the meadow
  skyTop: string
}

export interface PaintInput {
  moment: Moment
  width: number // view box width for the screen's aspect
}

export function paintScene(o: PaintInput): ScenePaint {
  const { moment: m } = o
  const W = Math.max(300, Math.round(o.width))
  const P = m.phase
  const land = LAND[m.season]
  const L = (c: string) => weatherLand(tint(c, P), m.weather)
  const sky = weatherSky(SKY[P], m)
  const horizon = sky[3]
  const body = BODY[P]
  const seed = (m.season.length * 131 + P.length * 17 + W) | 0

  // ── sky: gradient, stars, sun or moon disc, cloud deck for bad weather
  const rand = rng(seed + 7)
  const starsOn = P === 'night' && m.weather !== 'rain' && m.weather !== 'mist'
  const stars = starsOn
    ? Array.from({ length: m.weather === 'cloudy' ? 30 : 80 }, () => {
        const x = r1(rand() * W)
        const y = r1(rand() * 200)
        return `<circle cx="${x}" cy="${y}" r="${r1(0.4 + rand() * 0.9)}" fill="#FFF8E7" opacity="${r1(0.35 + rand() * 0.6)}"/>`
      }).join('')
    : ''
  const hideDisc =
    m.weather === 'rain' || (m.weather === 'cloudy' && P === 'day') || m.weather === 'snow'
  const bx = r1(body.x * W)
  const disc = hideDisc
    ? ''
    : P === 'night'
      ? `<circle cx="${bx}" cy="${body.y}" r="${body.r}" fill="${body.disc}"/><circle cx="${bx - 6}" cy="${body.y - 4}" r="4" fill="#D9CFAE" opacity=".55"/><circle cx="${bx + 5}" cy="${body.y + 6}" r="3" fill="#D9CFAE" opacity=".45"/><circle cx="${bx + 7}" cy="${body.y - 7}" r="2" fill="#D9CFAE" opacity=".4"/>`
      : `<circle cx="${bx}" cy="${body.y}" r="${body.r}" fill="${body.disc}"/>`
  const deck =
    m.weather === 'rain' || m.weather === 'cloudy' || m.weather === 'snow' ? cloudDeck(W, seed, m) : ''
  const skySvg = svgWrap(
    W,
    `
    <defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${sky[0]}"/><stop offset=".38" stop-color="${sky[1]}"/><stop offset=".72" stop-color="${sky[2]}"/><stop offset="1" stop-color="${horizon}"/>
    </linearGradient></defs>
    <rect width="${W}" height="${HORIZON + 40}" fill="url(#s)"/>
    <rect y="${HORIZON + 39}" width="${W}" height="${VB_H - HORIZON - 39}" fill="${horizon}"/>
    ${stars}${disc}${deck}`,
  )

  // ── glow (breathes) and light rays (slowly turn)
  const glowOpacity =
    m.weather === 'rain'
      ? P === 'sunset' || P === 'dawn'
        ? 0.75
        : 0.3
      : m.weather === 'cloudy'
        ? 0.6
        : 1
  const glowSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1 -1 2 2" width="100%" height="100%"><defs><radialGradient id="g"><stop offset="0" stop-color="${body.glow}" stop-opacity=".85"/><stop offset=".35" stop-color="${body.glow}" stop-opacity=".35"/><stop offset="1" stop-color="${body.glow}" stop-opacity="0"/></radialGradient></defs><circle r="1" fill="url(#g)"/></svg>`
  const raysOn =
    P === 'dawn' || P === 'sunset'
      ? m.weather !== 'mist'
      : P === 'day' && (m.weather === 'cloudy' || m.weather === 'rain')
  const rays = raysOn ? { svg: raysSvg(body.glow, seed), cx: bx, cy: body.y, size: 1100 } : null

  // ── drifting clouds
  const cl = CLOUD[P]
  const greyed = m.weather === 'rain' ? 0.5 : m.weather === 'cloudy' || m.weather === 'snow' ? 0.3 : 0
  const lit = mix(cl.lit, GREY[P], greyed * 0.8)
  const shade = mix(cl.shade, m.weather === 'rain' ? RAIN_GREY[P] : GREY[P], greyed)
  const nClouds = m.weather === 'clear' ? 3 : m.weather === 'mist' ? 2 : 5
  const crand = rng(seed + 31)
  const clouds = Array.from({ length: nClouds }, (_, i) => {
    const near = i % 2 === 0
    const w = (near ? 150 : 100) + crand() * (near ? 110 : 60)
    const h = w * 0.46
    return {
      svg: cloudSvg(seed + i * 97, lit, shade, cl.litBelow),
      x: crand(),
      y: r1(14 + crand() * (HORIZON - 120)),
      w: r1(w),
      h: r1(h),
      speed: near ? 1 : 0.55,
      opacity: near ? 0.96 : 0.78,
    }
  })

  // ── back land: two far ridges, haze, two hills, a small cottage
  const farC = L(land.far)
  const far2 = mix(farC, horizon, 0.55)
  const far1 = mix(farC, horizon, 0.25)
  const ridge2 = ridgePath(seed + 3, W, HORIZON - 10, 52, 5, 0.9)
  const ridge1 = ridgePath(seed + 5, W, HORIZON, 78, 4, 1.25)
  const snowy = m.season === 'winter' || m.weather === 'snow'
  const snowCap = snowy
    ? `<clipPath id="r1"><path d="${ridge1}"/></clipPath><rect y="0" width="${W}" height="${HORIZON - 46}" fill="${mix('#F4F7FA', far1, P === 'night' ? 0.6 : 0.2)}" opacity=".9" clip-path="url(#r1)"/>`
    : ''
  const hill = L(land.hill)
  const hillShade = L(land.hillShade)
  const hillA = (x: number) => 306 - 22 * smoothNoise(seed + 9, x / W)
  const hillB = (x: number) => 330 - 14 * smoothNoise(seed + 13, x / W + 0.3)
  const hillAPath = curvePath(W, hillA)
  const hillBPath = curvePath(W, hillB)
  const rim =
    P === 'sunset' ? '#FFC58A' : P === 'dawn' ? '#FFD9C8' : P === 'night' ? '#B9C8EE' : '#FFFFFF'
  const rimOp = P === 'sunset' ? 0.6 : P === 'dawn' ? 0.45 : P === 'night' ? 0.18 : 0.28
  const cx = W * 0.17
  const cottageY = hillA(cx)
  const lightsOn =
    P === 'night' || P === 'sunset' || (P === 'dawn' && m.weather !== 'clear') || m.weather === 'rain'
  const cottage = cottageSvg(cx, cottageY, L('#F3E7D0'), L('#B65A3C'), lightsOn)
  const haze = m.weather === 'mist' ? 0.6 : 0.3
  const back = svgWrap(
    W,
    `
    <defs>
      <linearGradient id="hz" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${horizon}" stop-opacity="0"/><stop offset="1" stop-color="${horizon}" stop-opacity="${haze}"/></linearGradient>
      <linearGradient id="ha" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${hill}"/><stop offset="1" stop-color="${hillShade}"/></linearGradient>
      <linearGradient id="hb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${mix(hill, hillShade, 0.35)}"/><stop offset="1" stop-color="${hillShade}"/></linearGradient>
    </defs>
    <path d="${ridge2}" fill="${far2}"/>
    <path d="${ridge1}" fill="${far1}"/>${snowCap}
    <rect y="${HORIZON - 40}" width="${W}" height="80" fill="url(#hz)"/>
    <path d="${hillAPath}" fill="url(#ha)"/>
    <path d="${strokePath(W, hillA)}" stroke="${rim}" stroke-width="2.2" fill="none" opacity="${rimOp}" stroke-linecap="round"/>
    ${brushes(seed + 17, W, hillA, mix(hill, rim, 0.35), 18, 0.16)}
    ${cottage}
    <path d="${hillBPath}" fill="url(#hb)"/>
    <path d="${strokePath(W, hillB)}" stroke="${rim}" stroke-width="1.8" fill="none" opacity="${rimOp * 0.8}" stroke-linecap="round"/>
    ${brushes(seed + 19, W, hillB, mix(hill, rim, 0.25), 16, 0.13)}`,
  )

  // ── the tree, standing on the near hill
  const tx = W * 0.74
  const tScale = Math.min(1, 0.72 + W / 3000)
  const treeW = 240 * tScale
  const treeH = 260 * tScale
  const baseY = hillB(tx) + 6
  const tree = {
    svg: land.bare
      ? bareTreeSvg(seed + 23, L(land.trunk))
      : leafyTreeSvg(
          seed + 23,
          land.leaves.map((c) => L(c)) as [string, string, string],
          L(land.trunk),
          m.season,
        ),
    x: r1(tx - treeW / 2),
    y: r1(baseY - treeH),
    w: r1(treeW),
    h: r1(treeH),
  }

  // ── mist bands (drift)
  const mistOn = m.weather === 'mist' || P === 'dawn' || (m.season === 'winter' && P !== 'night')
  const mistC = mix('#F4F1EC', horizon, 0.35)
  const mist = mistOn
    ? svgWrap(
        W * 2,
        `${Array.from({ length: 8 }, (_, i) => {
          const x = (i / 8) * W * 2 + 60
          const y = (i % 2 ? HORIZON + 20 : HORIZON + 52) + (i % 3) * 6
          return `<ellipse cx="${r1(x)}" cy="${y}" rx="${r1(W * 0.32)}" ry="${12 + (i % 3) * 5}" fill="${mistC}" opacity="${m.weather === 'mist' ? 0.5 : 0.28}"/>`
        }).join('')}`,
        W * 2,
      )
    : null

  // ── meadow, flowers, foreground grass
  const meadow = L(land.meadow)
  const meadowDark = L(land.meadowDark)
  const meadowTop = (x: number) => 352 - 10 * smoothNoise(seed + 29, x / W + 0.7)
  const flowers = ''
  const frand = rng(seed + 37)
  const tuftC = [mix(meadowDark, meadow, 0.2), mix(meadow, rim, 0.18), meadowDark]
  const tufts = Array.from({ length: Math.round(W / 4.2) }, (_, i) => {
    const x = r1(frand() * W)
    const y = r1(364 + frand() * 132)
    const h = 4 + (y - 360) / 18 + frand() * 3
    return `<path d="M${x} ${y} l${r1(1.5 + frand())} -${r1(h)} l1.4 ${r1(h)} l${r1(1.6 + frand())} -${r1(h * 1.2)} l1.5 ${r1(h * 1.2)}" stroke="${tuftC[i % 3]}" stroke-width="1.2" fill="none" stroke-linecap="round" opacity=".6"/>`
  }).join('')
  const patches = Array.from({ length: Math.round(W / 34) }, () => {
    return `<ellipse cx="${r1(frand() * W)}" cy="${r1(370 + frand() * 110)}" rx="${r1(20 + frand() * 50)}" ry="${r1(3 + frand() * 6)}" fill="${mix(meadow, rim, 0.3)}" opacity=".16"/>`
  }).join('')
  const blades = foregroundBlades(seed + 41, W, mix(meadowDark, '#0E1A14', P === 'night' ? 0.2 : 0.35))
  const front = svgWrap(
    W,
    `
    <defs><linearGradient id="m" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${mix(meadow, rim, 0.12)}"/><stop offset=".5" stop-color="${meadow}"/><stop offset="1" stop-color="${meadowDark}"/></linearGradient></defs>
    <path d="${curvePath(W, meadowTop)}" fill="url(#m)"/>
    <path d="${strokePath(W, meadowTop)}" stroke="${rim}" stroke-width="1.6" fill="none" opacity="${rimOp * 0.7}"/>
    ${patches}${tufts}${flowers}${blades}`,
  )

  // ── particles by season and weather
  const particles: ScenePaint['particles'] =
    m.weather === 'rain'
      ? { kind: 'none', colors: [] }
      : m.weather === 'snow'
        ? { kind: 'snow', colors: ['#FFFFFF'] }
        : m.season === 'spring'
          ? { kind: 'petal', colors: [L('#F7C3D2'), L('#FBE3EA'), L('#EFA3BB')] }
          : m.season === 'autumn'
            ? { kind: 'leaf', colors: land.leaves.map((c) => L(c)) }
            : m.season === 'summer'
              ? P === 'night'
                ? { kind: 'firefly', colors: ['#FFE98A'] }
                : { kind: 'mote', colors: ['#FFF6DA'] }
              : { kind: 'frost', colors: [P === 'night' ? '#DCE6FF' : '#FFFFFF'] }

  return {
    W,
    sky: skySvg,
    glow: { svg: glowSvg, cx: bx, cy: body.y, r: body.glowR, opacity: glowOpacity },
    rays,
    clouds,
    back,
    tree,
    mist,
    front,
    particles,
    rain: m.weather === 'rain',
    stars: starsOn,
    base: meadowDark,
    skyTop: sky[0],
  }
}

// ───────────── shape helpers ─────────────
function svgWrap(W: number, body: string, w = W): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${r1(w)} ${VB_H}" width="100%" height="100%" preserveAspectRatio="none">${body}</svg>`
}

function smoothNoise(seed: number, x: number): number {
  const a = noise1(seed, 3)
  const b = noise1(seed + 1, 7)
  const t = ((x % 1) + 1) % 1
  return a(t) * 0.75 + b(t) * 0.25
}

function curvePath(W: number, y: (x: number) => number): string {
  const step = 8
  let d = `M0 ${VB_H} L0 ${r1(y(0))}`
  for (let x = step; x <= W + step; x += step) d += ` L${r1(x)} ${r1(y(x))}`
  return d + ` L${r1(W + step)} ${VB_H}Z`
}

function strokePath(W: number, y: (x: number) => number): string {
  const step = 8
  let d = `M0 ${r1(y(0) + 0.8)}`
  for (let x = step; x <= W + step; x += step) d += ` L${r1(x)} ${r1(y(x) + 0.8)}`
  return d
}

function ridgePath(
  seed: number,
  W: number,
  base: number,
  amp: number,
  freq: number,
  sharp: number,
): string {
  const n1 = noise1(seed, freq)
  const n2 = noise1(seed + 1, freq * 3)
  const n3 = noise1(seed + 2, freq * 9)
  return curvePath(W, (x) => {
    const t = x / W
    const v = Math.pow(0.62 * n1(t) + 0.28 * n2(t) + 0.1 * n3(t), sharp)
    return base - amp * v
  })
}

/** Short soft strokes along a hill, the "painted" texture. */
function brushes(
  seed: number,
  W: number,
  y: (x: number) => number,
  color: string,
  count: number,
  op: number,
): string {
  const rand = rng(seed)
  return Array.from({ length: Math.round((count * W) / 400) }, () => {
    const x = rand() * W
    const yy = y(x) + 6 + rand() * 18
    const len = 18 + rand() * 40
    return `<path d="M${r1(x)} ${r1(yy)} q${r1(len / 2)} -${r1(2 + rand() * 3)} ${r1(len)} 0" stroke="${color}" stroke-width="${r1(2 + rand() * 3)}" fill="none" stroke-linecap="round" opacity="${op}"/>`
  }).join('')
}

function cloudSvg(seed: number, lit: string, shade: string, litBelow: boolean): string {
  const rand = rng(seed)
  const count = 7 + Math.floor(rand() * 4)
  const puffs = Array.from({ length: count }, (_, i) => {
    const t = (i + 0.5) / count
    const r = 16 + Math.sin(t * Math.PI) * (16 + rand() * 14)
    return { x: 22 + t * 156 + (rand() - 0.5) * 10, y: 66 - r * 0.62 - Math.sin(t * Math.PI) * 6, r }
  })
  const top = litBelow ? shade : lit
  const bottom = litBelow ? lit : shade
  const body =
    puffs.map((p) => `<circle cx="${r1(p.x)}" cy="${r1(p.y)}" r="${r1(p.r)}"/>`).join('') +
    `<ellipse cx="100" cy="68" rx="86" ry="16"/>`
  const hi = puffs
    .filter((_, i) => i % 2 === 0)
    .map((p) =>
      litBelow
        ? `<ellipse cx="${r1(p.x + 4)}" cy="${r1(76)}" rx="${r1(p.r * 0.9)}" ry="4" fill="${lit}" opacity=".7"/>`
        : `<circle cx="${r1(p.x - p.r * 0.25)}" cy="${r1(p.y - p.r * 0.3)}" r="${r1(p.r * 0.55)}" fill="${lit}" opacity=".55"/>`,
    )
    .join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 92" width="100%" height="100%" preserveAspectRatio="none">
    <defs><linearGradient id="c" gradientUnits="userSpaceOnUse" x1="0" y1="8" x2="0" y2="86"><stop offset=".15" stop-color="${top}"/><stop offset=".95" stop-color="${bottom}"/></linearGradient></defs>
    <g fill="url(#c)">${body}</g>${hi}</svg>`
}

function cloudDeck(W: number, seed: number, m: Moment): string {
  const rand = rng(seed + 51)
  const heavy = m.weather === 'rain'
  const base = heavy ? RAIN_GREY[m.phase] : GREY[m.phase]
  const dark = mix(base, '#1A1F2B', heavy ? 0.35 : 0.15)
  const light = mix(base, CLOUD[m.phase].lit, m.phase === 'sunset' || m.phase === 'dawn' ? 0.5 : 0.35)
  const y0 = heavy ? 128 : 86
  const puffs = Array.from({ length: Math.round(W / 26) }, (_, i) => {
    const x = (i / (W / 26)) * W + (rand() - 0.5) * 20
    const r = 26 + rand() * 30
    return `<circle cx="${r1(x)}" cy="${r1(y0 - r * 0.3 + rand() * 18)}" r="${r1(r)}"/>`
  }).join('')
  const glint = Array.from(
    { length: Math.round(W / 60) },
    () =>
      `<ellipse cx="${r1(rand() * W)}" cy="${r1(y0 + 14 + rand() * 12)}" rx="${r1(20 + rand() * 30)}" ry="4" fill="${light}" opacity=".45"/>`,
  ).join('')
  return `<defs><linearGradient id="dk" gradientUnits="userSpaceOnUse" x1="0" y1="${y0 - 70}" x2="0" y2="${y0 + 30}"><stop offset="0" stop-color="${dark}"/><stop offset="1" stop-color="${base}"/></linearGradient></defs>
    <rect width="${W}" height="${y0 - 20}" fill="${dark}"/><g fill="url(#dk)">${puffs}</g>${glint}`
}

function raysSvg(color: string, seed: number): string {
  const rand = rng(seed + 61)
  const wedges = Array.from({ length: 9 }, (_, i) => {
    const a = -170 + i * 20 + rand() * 8 // fan downward and outward
    const spread = 2 + rand() * 3.5
    const p = (deg: number) => {
      const rad = (deg * Math.PI) / 180
      return `${r1(Math.cos(rad) * 520)} ${r1(Math.sin(rad) * 520)}`
    }
    return `<path d="M0 0 L${p(a - spread)} L${p(a + spread)}Z" opacity="${r1(0.35 + rand() * 0.5)}"/>`
  }).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-550 -550 1100 1100" width="100%" height="100%">
    <defs><radialGradient id="rf" r=".5"><stop offset="0" stop-color="${color}" stop-opacity=".32"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient></defs>
    <g fill="url(#rf)" transform="rotate(180)">${wedges}</g></svg>`
}

function cottageSvg(x: number, y: number, wall: string, roof: string, lights: boolean): string {
  const win = lights ? '#FFD27A' : mix(wall, '#7FA6B8', 0.5)
  const glow = lights
    ? `<circle cx="${r1(x + 4)}" cy="${r1(y - 6)}" r="16" fill="#FFC765" opacity=".22"/>`
    : ''
  return `<g>${glow}<rect x="${r1(x - 9)}" y="${r1(y - 12)}" width="20" height="13" rx="1.5" fill="${wall}"/>
    <path d="M${r1(x - 12)} ${r1(y - 11)} L${r1(x + 1)} ${r1(y - 22)} L${r1(x + 14)} ${r1(y - 11)}Z" fill="${roof}"/>
    <rect x="${r1(x - 5)}" y="${r1(y - 8)}" width="4" height="4" rx=".8" fill="${win}"/><rect x="${r1(x + 4)}" y="${r1(y - 8)}" width="4" height="4" rx=".8" fill="${win}"/></g>`
}

function leafyTreeSvg(
  seed: number,
  leaves: [string, string, string],
  trunk: string,
  season: Season,
): string {
  const rand = rng(seed)
  const [light, mid, dark] = leaves
  const cx = 120
  const cy = 104
  const blobs = Array.from({ length: 52 }, () => {
    const a = rand() * Math.PI * 2
    const d = Math.sqrt(rand())
    return { x: cx + Math.cos(a) * d * 88, y: cy + Math.sin(a) * d * 64, r: 15 + rand() * 15 }
  }).sort((p, q) => p.y - q.y)
  const shadow = blobs
    .map((b) => `<circle cx="${r1(b.x + 5)}" cy="${r1(b.y + 8)}" r="${r1(b.r)}"/>`)
    .join('')
  const body = blobs
    .map((b) => `<circle cx="${r1(b.x)}" cy="${r1(b.y)}" r="${r1(b.r * 0.92)}"/>`)
    .join('')
  const hi = blobs
    .filter((b) => (b.x - cx) * -0.55 + (b.y - cy) * -0.85 > -8)
    .map((b) => `<circle cx="${r1(b.x - 4)}" cy="${r1(b.y - 5)}" r="${r1(b.r * 0.56)}"/>`)
    .join('')
  const specks = Array.from({ length: 26 }, () => {
    const a = rand() * Math.PI * 2
    return `<circle cx="${r1(cx + Math.cos(a) * (90 + rand() * 16))}" cy="${r1(cy + Math.sin(a) * (64 + rand() * 12))}" r="${r1(2 + rand() * 3)}" fill="${rand() > 0.5 ? mid : light}"/>`
  }).join('')
  const fallen =
    season === 'autumn' || season === 'spring'
      ? Array.from(
          { length: 14 },
          () =>
            `<ellipse cx="${r1(70 + rand() * 110)}" cy="${r1(250 + rand() * 8)}" rx="${r1(2 + rand() * 2.5)}" ry="1.4" fill="${rand() > 0.5 ? light : mid}" opacity=".9"/>`,
        ).join('')
      : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 260" width="100%" height="100%">
    <path d="M113 258 C116 220 114 190 112 150 L106 118 L112 116 L118 146 L126 112 L132 114 L126 152 C125 190 127 220 131 258Z" fill="${trunk}"/>
    <path d="M118 170 C104 150 92 138 80 128 L84 124 C96 132 108 142 120 160Z" fill="${trunk}"/>
    <path d="M124 160 C138 146 150 136 164 126 L167 130 C154 140 142 152 128 168Z" fill="${trunk}"/>
    <g fill="${dark}">${shadow}</g><g fill="${mid}">${body}</g><g fill="${light}" opacity=".9">${hi}</g>${specks}${fallen}</svg>`
}

function bareTreeSvg(seed: number, trunk: string): string {
  const rand = rng(seed)
  const out: string[] = []
  const grow = (x: number, y: number, ang: number, len: number, w: number, depth: number) => {
    const rad = (ang * Math.PI) / 180
    const x2 = x + Math.sin(rad) * len
    const y2 = y - Math.cos(rad) * len
    const bend = (rand() - 0.5) * len * 0.25
    out.push(
      `<path d="M${r1(x)} ${r1(y)} Q${r1((x + x2) / 2 + bend)} ${r1((y + y2) / 2)} ${r1(x2)} ${r1(y2)}" stroke-width="${r1(w)}"/>`,
    )
    if (depth <= 0) return
    const n = depth > 4 ? 2 : rand() > 0.3 ? 2 : 3
    for (let i = 0; i < n; i++) {
      const spread = 16 + rand() * 18
      const a = ang + (i - (n - 1) / 2) * spread * 1.4 + (rand() - 0.5) * 10
      grow(x2, y2, a, len * (0.7 + rand() * 0.12), w * 0.66, depth - 1)
    }
  }
  grow(120, 258, 0, 70, 11, 7)
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 260" width="100%" height="100%"><g stroke="${trunk}" fill="none" stroke-linecap="round">${out.join('')}</g></svg>`
}

function foregroundBlades(seed: number, W: number, color: string): string {
  const rand = rng(seed)
  const tuft = (x0: number, count: number) =>
    Array.from({ length: count }, () => {
      const x = x0 + (rand() - 0.5) * 60
      const h = 26 + rand() * 40
      const lean = (rand() - 0.5) * 26
      return `<path d="M${r1(x - 3)} 500 Q${r1(x + lean * 0.3)} ${r1(500 - h * 0.6)} ${r1(x + lean)} ${r1(500 - h)} Q${r1(x + lean * 0.2 + 2)} ${r1(500 - h * 0.5)} ${r1(x + 3)} 500Z"/>`
    }).join('')
  return `<g fill="${color}" opacity=".85">${tuft(10, 14)}${tuft(W - 14, 12)}${tuft(W * 0.46, 5)}</g>`
}
