/**
 * Tulip field: a dark purple field moving in the wind. Kept days light tulips
 * orange, slowly at first and faster near the month's end (all of them when
 * every day was kept). After a save the view glides to the new tulip, the wind
 * goes quiet and it turns orange from the base up. Tap a lit tulip to open its
 * day. On the last day a warm wave runs through the field.
 *
 * Drawn with Skia: every tulip head is one sprite of a single texture (an
 * "atlas"), so hundreds of them move each frame on the UI thread.
 */
import { useMemo, useState } from 'react'
import { Pressable, View, type GestureResponderEvent } from 'react-native'
import {
  Atlas,
  Canvas,
  ClipOp,
  Group,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Skia,
  TileMode,
  BlendMode,
  PaintStyle,
  useClock,
  useRSXformBuffer,
  useRectBuffer,
  vec,
  type SkCanvas,
  type SkImage,
} from '@shopify/react-native-skia'
import { useDerivedValue } from 'react-native-reanimated'
import { T } from '../ui'
import { countDays, pad, pretty } from '../journal'
import { useDesign } from '../design/base'
import { AFTER_PRESS_MS } from './timing'
/** Seconds the last-day wave waits for the book moment to finish. */
const F0 = AFTER_PRESS_MS / 1000

const H = 500,
  STEPS = 24,
  SW = 120,
  SH = 150,
  K = 2,
  COLS = 8,
  MOTES = 36

/* ---------- colours: deep aubergine to orange, through magenta and red ---------- */
type Tone = [number, number, number]
const P: Record<string, Tone> = { deep: [288, 60, 2.5], base: [286, 55, 8], mid: [283, 46, 16], hi: [272, 38, 36] }
const O: Record<string, Tone> = { deep: [12, 95, 22], base: [19, 98, 43], mid: [27, 100, 53], hi: [37, 100, 64] }
function rgba(h: number, s: number, l: number) {
  s /= 100
  l /= 100
  const k = (n: number) => (n + h / 30) % 12,
    a = s * Math.min(l, 1 - l),
    f = (n: number) => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))))
  return `rgba(${f(0)},${f(8)},${f(4)},1)`
}
function mix(t: number, v = 1) {
  const o: Record<string, string> = {}
  for (const key in P) {
    const a = P[key],
      b = O[key],
      h = (a[0] + t * (b[0] + 360 - a[0])) % 360
    o[key] = rgba(h, a[1] + (b[1] - a[1]) * t, a[2] * v + (b[2] - a[2] * v) * t)
  }
  return o
}

/* ---------- the texture: 6 purple shades, then STEPS+1 steps to orange ---------- */
function petal(cx: number, by: number, w: number, h: number, lean: number) {
  return Skia.PathBuilder.Make()
    .moveTo(cx, by)
    .cubicTo(cx - w * 0.62, by - h * 0.12, cx - w * 0.58 + lean, by - h * 0.84, cx + lean * 0.7, by - h)
    .cubicTo(cx + w * 0.58 + lean, by - h * 0.84, cx + w * 0.62, by - h * 0.12, cx, by)
    .detach()
}
function head(g: SkCanvas, c: Record<string, string>) {
  const cx = 60,
    by = 140,
    fill = (path: ReturnType<typeof petal>, stops: string[]) => {
      const pt = Skia.Paint()
      pt.setAntiAlias(true)
      pt.setShader(
        Skia.Shader.MakeLinearGradient(
          vec(cx - 42, by - 104),
          vec(cx + 40, by),
          stops.map((x) => Skia.Color(x)),
          stops.map((_, i) => i / (stops.length - 1)),
          TileMode.Clamp,
        ),
      )
      g.drawPath(path, pt)
    }
  fill(petal(cx, by - 8, 64, 106, 0), [c.mid, c.base, c.deep])
  const L = petal(cx - 14, by, 50, 96, -5),
    R = petal(cx + 14, by, 50, 96, 5),
    F = petal(cx + 1, by + 2, 56, 99, 0)
  fill(L, [c.hi, c.mid, c.base, c.deep])
  fill(R, [c.mid, c.base, c.deep, c.deep])
  fill(F, [c.hi, c.mid, c.base, c.deep])
  g.save()
  g.clipPath(F, ClipOp.Intersect, true)
  const sp = Skia.Paint()
  sp.setShader(
    Skia.Shader.MakeRadialGradient(vec(cx - 11, by - 66), 32, [Skia.Color('rgba(255,255,255,0.24)'), Skia.Color('rgba(255,255,255,0)')], null, TileMode.Clamp),
  )
  g.drawRect(Skia.XYWHRect(0, 0, SW, SH), sp)
  g.restore()
  const st = Skia.Paint()
  st.setAntiAlias(true)
  st.setStyle(PaintStyle.Stroke)
  st.setStrokeWidth(1.1)
  st.setColor(Skia.Color(c.hi))
  st.setAlphaf(0.38)
  g.drawPath(F, st)
  st.setAlphaf(0.22)
  g.drawPath(L, st)
  const shade = (a: [number, number], b: [number, number], stops: string[], pos: number[]) => {
    const pt = Skia.Paint()
    pt.setBlendMode(BlendMode.SrcATop)
    pt.setShader(Skia.Shader.MakeLinearGradient(vec(...a), vec(...b), stops.map((x) => Skia.Color(x)), pos, TileMode.Clamp))
    g.drawRect(Skia.XYWHRect(0, 0, SW, SH), pt)
  }
  shade([0, by - 100], [0, by], ['rgba(0,0,0,0)', 'rgba(0,0,0,0.06)', 'rgba(0,0,0,0.6)'], [0, 0.55, 1])
  shade([cx - 44, 0], [cx + 44, 0], ['rgba(0,0,0,0)', 'rgba(0,0,0,0.12)', 'rgba(0,0,0,0.5)'], [0, 0.6, 1])
}
let made: { heads: SkImage; glow: SkImage } | null = null
function textures() {
  if (made) return made
  const tones = [0.72, 0.85, 1, 1.12, 1.25, 1.4].map((v) => mix(0, v)),
    steps = Array.from({ length: STEPS + 1 }, (_, i) => mix(i / STEPS)),
    all = [...tones, ...steps],
    rows = Math.ceil(all.length / COLS),
    surface = Skia.Surface.Make(COLS * SW * K, rows * SH * K)!,
    g = surface.getCanvas()
  all.forEach((c, i) => {
    g.save()
    g.translate((i % COLS) * SW * K, Math.floor(i / COLS) * SH * K)
    g.scale(K, K)
    g.clipRect(Skia.XYWHRect(0, 0, SW, SH), ClipOp.Intersect, false)
    // Each sprite gets its own layer so the shading only darkens its own petals.
    g.saveLayer()
    head(g, c)
    g.restore()
    g.restore()
  })
  const glowS = Skia.Surface.Make(64, 64)!,
    gp = Skia.Paint()
  gp.setShader(
    Skia.Shader.MakeRadialGradient(
      vec(32, 32),
      32,
      [Skia.Color('rgba(255,175,70,0.95)'), Skia.Color('rgba(255,130,40,0.38)'), Skia.Color('rgba(255,110,30,0)')],
      [0, 0.3, 1],
      TileMode.Clamp,
    ),
  )
  glowS.getCanvas().drawRect(Skia.XYWHRect(0, 0, 64, 64), gp)
  made = { heads: surface.makeImageSnapshot(), glow: glowS.makeImageSnapshot() }
  return made
}

/* ---------- the field ---------- */
function rng(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
function field(W: number, m: string) {
  const R = rng([...m].reduce((a, c) => a * 31 + c.charCodeAt(0), 11)),
    sAt = (y: number) => 0.68 + Math.pow(Math.max(0, Math.min(1.2, y / H)), 1.25) * 0.5,
    list: { x: number; y: number; s: number; v: number; tilt: number; ph: number; stem: number }[] = []
  for (let y = -30; y < H + 40; ) {
    const s = sAt(y),
      dx = 41 * s
    for (let x = -24 + R() * dx; x < W + 24; x += dx * (0.82 + R() * 0.3))
      list.push({
        x: x + (R() - 0.5) * dx * 0.35,
        y: y + (R() - 0.5) * 12 * s,
        s: s * (0.9 + R() * 0.2),
        v: (R() * 6) | 0,
        tilt: (R() - 0.5) * 0.16,
        ph: R() * 6.28,
        stem: 40 * s * (0.9 + R() * 0.3),
      })
    y += 21 * s
  }
  list.sort((a, b) => a.y - b.y)
  const N = list.length,
    near = (p: (typeof list)[0]) => Math.hypot(p.x - W * 0.5, p.y - H * 0.55),
    hero = list.reduce((b, p, i) => (near(p) < near(list[b]) ? i : b), 0),
    // Random, but the first days light tulips nearer the middle, where they are easy to see.
    far = Math.hypot(W / 2, H / 2),
    order = [
      hero,
      ...list
        .map((p, i) => [R() + (near(p) / far) * 0.9 + (p.y < 110 ? 0.6 : 0), i])
        .filter(([, i]) => i !== hero)
        .sort((a, b) => a[0] - b[0])
        .map((a) => a[1]),
    ],
    rank: number[] = []
  order.forEach((i, r) => (rank[i] = r))
  // Grass and leaves never move: one path each.
  const grass = [Skia.PathBuilder.Make(), Skia.PathBuilder.Make()],
    leaves = Skia.PathBuilder.Make(),
    G = rng(5)
  for (let i = 0; i < 900; i++) {
    const x = G() * W,
      y = G() * H,
      h = 30 * sAt(y)
    const p = grass[i % 2]
    p.moveTo(x, y)
    p.quadTo(x + (G() - 0.5) * 8, y - h / 2, x + (G() - 0.5) * 10, y - h)
  }
  for (const t of list) {
    if (R() > 0.45) continue
    const side = R() < 0.5 ? -1 : 1,
      a = (R() - 0.5) * 0.5,
      lh = 0.7 + R() * 0.6,
      bx = t.x,
      by = t.y + t.stem,
      s = t.s,
      lx = bx + side * 3 * s,
      tipx = lx + side * 16 * s + Math.sin(t.tilt * 0.8 + a) * 30 * s,
      tipy = by - 50 * s * lh
    leaves.moveTo(lx - 5 * s, by)
    leaves.quadTo(lx - side * 9 * s, by - 30 * s * lh, tipx, tipy)
    leaves.quadTo(lx + side * 12 * s, by - 22 * s * lh, lx + 6 * s, by)
    leaves.close()
  }
  return {
    N,
    X: list.map((t) => t.x),
    Y: list.map((t) => t.y),
    S: list.map((t) => t.s),
    V: list.map((t) => t.v),
    TILT: list.map((t) => t.tilt),
    PH: list.map((t) => t.ph),
    STEM: list.map((t) => t.stem),
    rank,
    grass: grass.map((b) => b.detach()),
    leaves: leaves.detach(),
  }
}
/** How many tulips are lit after k of n days. */
const lit = (k: number, n: number, N: number) =>
  k <= 0 ? 0 : Math.min(N, Math.max(k, Math.round(N * Math.pow(Math.min(k, n) / n, 2.6))))

export function Tulips({
  m,
  today,
  kept,
  grow,
  finale,
  open,
}: {
  m: string
  today: string
  kept: Set<number>
  grow?: string
  finale?: boolean
  open: (date: string, ev: GestureResponderEvent) => void
}) {
  const [W, setW] = useState(0),
    { reduced } = useDesign(),
    n = countDays(m),
    k = kept.size,
    done = today >= m + '-' + pad(n),
    fresh = !!grow?.startsWith(m) && kept.has(+grow.slice(-2)) && !reduced,
    tex = useMemo(textures, []),
    f = useMemo(() => (W ? field(W, m) : null), [W, m]),
    // Only plain numbers go to the UI thread.
    D = useMemo(() => (f ? { N: f.N, X: f.X, Y: f.Y, S: f.S, V: f.V, TILT: f.TILT, PH: f.PH, STEM: f.STEM } : null), [f])

  // Per-tulip timing, decided once: when (in seconds after opening) it starts to turn orange.
  const plan = useMemo(() => {
    if (!f) return null
    const before = lit(fresh ? k - 1 : k, n, f.N),
      now = lit(k, n, f.N),
      start: number[] = [],
      dur: number[] = []
    let heroI = -1,
      bestD = 1e9
    for (let i = 0; i < f.N; i++) {
      const r = f.rank[i]
      if (r >= before && r < now) {
        const d = Math.hypot(f.X[i] - W / 2, f.Y[i] - H * 0.55)
        if (d < bestD) {
          bestD = d
          heroI = i
        }
      }
    }
    let extra = 0
    for (let i = 0; i < f.N; i++) {
      const r = f.rank[i]
      if (r < before) start[i] = -10
      else if (r < now) start[i] = i === heroI ? 1.9 : 4.8 + extra++ * 0.13
      else start[i] = 1e9
      dur[i] = i === heroI ? 2.1 : 1
    }
    return { start, dur, heroI, now }
  }, [f, k, n, fresh, W])

  const clock = useClock()
  const geo = useDerivedValue(() => {
    const N = D ? D.N : 0,
      T = reduced ? 30 : clock.value / 1000,
      hx: number[] = [],
      hy: number[] = [],
      ang: number[] = [],
      tt: number[] = [],
      bump: number[] = []
    if (!D || !plan) return { hx, hy, ang, tt, bump, z: 1, cx: 0, cy: 0, T, wave: 0 }
    const sm = (v: number) => {
      const x = Math.max(0, Math.min(1, v))
      return x * x * (3 - 2 * x)
    }
    const amp = reduced ? 0 : fresh ? 1 - 0.8 * sm((T - 1.4) / 0.6) * (1 - sm((T - 4.4) / 1)) : 1
    for (let i = 0; i < N; i++) {
      const x = D.X[i],
        y = D.Y[i],
        gust = Math.pow(Math.max(0, Math.sin(T * 0.42 - x * 0.009 - y * 0.0025)), 4)
      let a = D.TILT[i] + amp * (0.045 * Math.sin(T * 1.15 + x * 0.013 + y * 0.006 + D.PH[i] * 0.3) + 0.11 * gust + 0.015 * Math.sin(T * 3.1 + D.PH[i]))
      let b = 1
      const st = plan.start[i],
        du = plan.dur[i]
      let t = T < st ? 0 : T > st + du ? 1 : 1 - Math.pow(1 - (T - st) / du, 3)
      if (st < -1) t = 1
      if (T > st && T < st + du) b = 1 + 0.14 * Math.sin((Math.PI * (T - st)) / du)
      if (finale && !reduced) {
        const w = 0.6 + (Math.hypot(x - D.X[plan.heroI < 0 ? 0 : plan.heroI], y - H * 0.55) / 420) * 1.6,
          u = T - F0 - w
        if (u > 0 && u < 1.6) {
          b *= 1 + 0.12 * Math.sin((Math.PI * u) / 1.6)
          a += 0.2 * Math.sin(u * 9) * Math.exp(-u * 2.4)
        }
      }
      const stem = D.STEM[i],
        by = y + stem
      hx[i] = x + Math.sin(a) * stem
      hy[i] = by - Math.cos(a) * stem
      ang[i] = a * 1.15
      tt[i] = t
      bump[i] = b
    }
    // Camera: glide in to the new tulip, then back out.
    let z = 1,
      cx = 0,
      cy = 0
    if (fresh && plan.heroI >= 0) {
      const z1 = 2.1,
        q = sm((T - 0.3) / 1.5) * (1 - sm((T - 4.4) / 1.7)),
        h = plan.heroI,
        tx = Math.max(W / (2 * z1), Math.min(W - W / (2 * z1), D.X[h])),
        ty = Math.max(H / (2 * z1), Math.min(H - H / (2 * z1), D.Y[h] + D.STEM[h] * 0.4))
      z = 1 + (z1 - 1) * q
      cx = (tx - W / 2) * q
      cy = (ty - H / 2) * q
    }
    const wave = finale && !reduced ? sm((T - F0 - 0.5) / 0.8) * (1 - sm((T - F0 - 2.6) / 1.4)) : 0
    return { hx, hy, ang, tt, bump, z, cx, cy, T, wave }
  })

  const N = D?.N ?? 0
  const heads = useRSXformBuffer(N, (v, i) => {
    'worklet'
    const g = geo.value
    if (g.hx[i] === undefined || !D) return
    const sc = (0.44 * D.S[i] * g.bump[i]) / K,
      c = Math.cos(g.ang[i]) * sc,
      s = Math.sin(g.ang[i]) * sc,
      ax = 60 * K,
      ay = 140 * K
    v.set(c, s, g.hx[i] - (c * ax - s * ay), g.hy[i] - (s * ax + c * ay))
  })
  const sprites = useRectBuffer(N, (r, i) => {
    'worklet'
    const g = geo.value
    if (g.tt[i] === undefined || !D) return
    const idx = g.tt[i] > 0 ? 6 + Math.round(g.tt[i] * STEPS) : D.V[i]
    r.setXYWH((idx % COLS) * SW * K, Math.floor(idx / COLS) * SH * K, SW * K, SH * K)
  })
  const glows = useRSXformBuffer(N + MOTES, (v, i) => {
    'worklet'
    const g = geo.value
    if (!D || !plan) return
    if (i < N) {
      const t = g.tt[i]
      if (t === undefined || t <= 0.02) return v.set(0, 0, -99, -99)
      const many = Math.max(0, 1 - plan.now / 30),
        size = 78 * D.S[i] * g.bump[i] * Math.sqrt(t) * (0.55 + 0.6 * many) * (g.bump[i] > 1 ? 1.5 : 1),
        sc = size / 64
      v.set(sc, 0, g.hx[i] - 32 * sc, g.hy[i] - 20 * D.S[i] - 32 * sc)
      return
    }
    // Light drifting up from the newly lit tulip.
    const j = i - N,
      h = plan.heroI,
      age = g.T - 3.0 - j * 0.045
    if (!fresh || h < 0 || age < 0 || age > 2.4) return v.set(0, 0, -99, -99)
    const s = D.S[h],
      px = g.hx[h] + Math.sin(j * 12.9) * 16 * s + Math.sin(age * 2 + j) * 7 * s,
      py = g.hy[h] - 22 * s - age * (26 + (j % 5) * 10) * s,
      sc = ((8 + (j % 3) * 4) * s * Math.sin((Math.PI * age) / 2.4)) / 64
    v.set(sc, 0, px - 32 * sc, py - 32 * sc)
  })
  const glowRects = useMemo(() => Array.from({ length: N + MOTES }, () => Skia.XYWHRect(0, 0, 64, 64)), [N])
  const stems = useDerivedValue(() => {
    const p = Skia.PathBuilder.Make(),
      g = geo.value
    if (!D) return p.detach()
    for (let i = 0; i < D.N; i++) {
      if (g.hx[i] === undefined) continue
      const bx = D.X[i],
        by = D.Y[i] + D.STEM[i]
      p.moveTo(bx, by)
      p.quadTo(bx, by - D.STEM[i] * 0.5, g.hx[i], g.hy[i])
    }
    return p.detach()
  })
  const camera = useDerivedValue(() => {
    const g = geo.value
    return [{ translateX: W / 2 - (W / 2 + g.cx) * g.z }, { translateY: H / 2 - (H / 2 + g.cy) * g.z }, { scale: g.z }]
  })
  const warm = useDerivedValue(() => geo.value.wave * 0.55)

  // Tapping: nearest lit tulip (at rest) opens its day.
  const days = useMemo(() => [...kept].sort((a, b) => a - b), [kept])
  function tap(ev: GestureResponderEvent) {
    if (!f || !plan) return
    const { locationX: x, locationY: y } = ev.nativeEvent
    let best = -1,
      bd = 1e9
    for (let i = 0; i < f.N; i++) {
      if (f.rank[i] >= plan.now) continue
      const hx = f.X[i] + Math.sin(f.TILT[i]) * f.STEM[i],
        hy = f.Y[i] + f.STEM[i] - Math.cos(f.TILT[i]) * f.STEM[i] - 24 * f.S[i],
        d = Math.hypot(hx - x, hy - y)
      if (d < bd) {
        bd = d
        best = i
      }
    }
    if (best < 0 || bd > 34 * f.S[best]) return
    const r = f.rank[best]
    let j = 1
    while (j < days.length && lit(j, n, f.N) <= r) j++
    open(m + '-' + pad(days[j - 1]), ev)
  }

  return (
    <View
      onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))}
      style={{ height: H, borderRadius: 28, overflow: 'hidden', backgroundColor: '#07100b' }}
      accessibilityLabel={`Tulip field, ${k} of ${n} days lit. Tap an orange tulip to open its day.`}
    >
      {f && plan && (
        <Pressable onPress={tap} style={{ flex: 1 }} accessible={false}>
          <Canvas style={{ width: W, height: H }}>
            <Rect x={0} y={0} width={W} height={H}>
              <LinearGradient start={vec(0, 0)} end={vec(0, H)} colors={['#050608', '#07100b', '#0a160e']} positions={[0, 0.5, 1]} />
            </Rect>
            <Group transform={camera}>
              <Path path={f.grass[0]} style="stroke" strokeWidth={1.4} color="rgba(48,110,58,0.28)" strokeCap="round" />
              <Path path={f.grass[1]} style="stroke" strokeWidth={1.1} color="rgba(40,90,52,0.22)" strokeCap="round" />
              <Path path={f.leaves} color="#16422a" />
              <Path path={stems} style="stroke" strokeWidth={2.4} color="#1f5a33" strokeCap="round" />
              <Atlas image={tex.glow} sprites={glowRects} transforms={glows} blendMode="plus" />
              <Atlas image={tex.heads} sprites={sprites} transforms={heads} />
              {/* A second, softer pass on top so lit tulips glow through their neighbours. */}
              <Atlas image={tex.glow} sprites={glowRects} transforms={glows} blendMode="plus" opacity={0.4} />
            </Group>
            <Rect x={0} y={0} width={W} height={H}>
              <RadialGradient c={vec(W * 0.5, H * 0.52)} r={H * 0.72} colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.75)']} positions={[0.25, 1]} />
            </Rect>
            <Rect x={0} y={0} width={W} height={120}>
              <LinearGradient start={vec(0, 0)} end={vec(0, 120)} colors={['rgba(4,3,8,0.85)', 'rgba(4,3,8,0)']} />
            </Rect>
            <Rect x={0} y={0} width={W} height={H} opacity={warm} blendMode="plus">
              <RadialGradient c={vec(W * 0.5, H * 0.6)} r={H * 0.7} colors={['rgba(255,150,60,0.55)', 'rgba(255,120,40,0)']} />
            </Rect>
          </Canvas>
        </Pressable>
      )}
      <View pointerEvents="none" style={{ position: 'absolute', left: 20, top: 16 }}>
        <T serif size={24} color="#fff1dc">
          {pretty(m).split(' ')[0]}
        </T>
        <T bold size={13} color="#ffecd2c7">
          {done ? (k === n ? 'Every day lit · complete' : `${k} of ${n} days lit · complete`) : `${k} of ${n} days lit`}
        </T>
      </View>
    </View>
  )
}
