// Paints the theme backdrops offline (no art on the phone's render path).
// Run from the project root:
//   set NODE_PATH=<folder holding @napi-rs/canvas and sharp>
//   node assets/scenes/src/paint-themes.cjs
// Three scenes are graded from the app's own painted meadow (autumn, winter,
// moonlit); four are painted here from scratch (orchard, lake, mountains, paper).
// Summer Meadow, Apricot Dusk and Monsoon reuse the existing paintings.
const { createCanvas, loadImage } = require('@napi-rs/canvas'),
  sharp = require('sharp'),
  path = require('path')
const OUT = path.resolve(__dirname, '..'),
  W = 900,
  H = 1600

// ───────── small deterministic toolkit ─────────
let seed = 7
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
const reseed = (n) => (seed = n)
const lerp = (a, b, t) => a + (b - a) * t
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v))
function hash(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
  return s - Math.floor(s)
}
function vnoise(x, y) {
  const xi = Math.floor(x),
    yi = Math.floor(y),
    xf = x - xi,
    yf = y - yi,
    u = xf * xf * (3 - 2 * xf),
    v = yf * yf * (3 - 2 * yf)
  return lerp(
    lerp(hash(xi, yi), hash(xi + 1, yi), u),
    lerp(hash(xi, yi + 1), hash(xi + 1, yi + 1), u),
    v,
  )
}
function fbm(x, y, o = 4) {
  let a = 0.5,
    f = 1,
    s = 0
  for (let i = 0; i < o; i++) {
    s += a * vnoise(x * f, y * f)
    f *= 2.03
    a *= 0.5
  }
  return s
}
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const rgba = ([r, g, b], a = 1) => `rgba(${r | 0},${g | 0},${b | 0},${a})`
const mixc = (a, b, t) => a.map((v, i) => lerp(v, b[i], t))
const jitter = (c, n) => c.map((v) => clamp(v + (rnd() - 0.5) * n, 0, 255))
function rgb2hsl(r, g, b) {
  r /= 255
  g /= 255
  b /= 255
  const mx = Math.max(r, g, b),
    mn = Math.min(r, g, b),
    l = (mx + mn) / 2
  if (mx === mn) return [0, 0, l]
  const d = mx - mn,
    s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn)
  let h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4
  return [h * 60, s, l]
}
function hsl2rgb(h, s, l) {
  h = (((h % 360) + 360) % 360) / 360
  if (s === 0) return [l * 255, l * 255, l * 255]
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s,
    p = 2 * l - q
  const f = (t) => {
    t = t < 0 ? t + 1 : t > 1 ? t - 1 : t
    return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p
  }
  return [f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255]
}
function canvas() {
  const cv = createCanvas(W, H)
  return [cv, cv.getContext('2d')]
}
function vgrad(ctx, stops, y0 = 0, y1 = H) {
  const g = ctx.createLinearGradient(0, y0, 0, y1)
  stops.forEach(([o, c]) => g.addColorStop(o, c))
  return g
}
/** A soft painterly dab: an ellipse at an angle. */
function dab(ctx, x, y, rx, ry, rot, col, a) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rot)
  ctx.fillStyle = rgba(col, a)
  ctx.beginPath()
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}
/** A ridge silhouette from fbm, filled downwards. */
function ridge(ctx, base, amp, freq, fill, seedOff, sharp = 0) {
  ctx.beginPath()
  ctx.moveTo(0, H)
  for (let x = 0; x <= W; x += 4) {
    let n = fbm(x * freq + seedOff, seedOff, 5)
    if (sharp) n = lerp(n, 1 - Math.abs(n - 0.5) * 2, sharp)
    ctx.lineTo(x, base - n * amp)
  }
  ctx.lineTo(W, H)
  ctx.closePath()
  ctx.fillStyle = fill
  ctx.fill()
}
/** Painterly cumulus: dabs packed into a few round lobes, lit from above. */
function clouds(ctx, list) {
  for (const c of list) {
    const lobes = []
    const k = c.lobes ?? 6
    for (let i = 0; i < k; i++) {
      const t = i / (k - 1) - 0.5,
        r = c.h * (0.35 + (1 - Math.abs(t) * 1.6) * 0.45) * (0.8 + rnd() * 0.4)
      lobes.push([c.x + t * c.w, c.y - r * 0.4 + (rnd() - 0.5) * c.h * 0.2, Math.max(r, c.h * 0.2)])
    }
    for (let i = 0; i < c.n; i++) {
      const [lx, ly, lr] = lobes[(rnd() * k) | 0],
        a = rnd() * Math.PI * 2,
        d = Math.sqrt(rnd()) * lr,
        x = lx + Math.cos(a) * d,
        y = Math.min(c.y + c.h * 0.15, ly + Math.sin(a) * d * 0.8)
      const top = clamp(0.5 - Math.sin(a) * (d / lr) * 0.5 + (rnd() - 0.5) * 0.25)
      const col = mixc(c.shade, c.light, top)
      const t = rnd()
      dab(ctx, x, y, 10 + t * c.size, 8 + t * c.size * 0.7, (rnd() - 0.5) * 0.6, col, 0.1 + rnd() * 0.12)
    }
  }
}
/** Thin high cloud: long, soft horizontal strokes. */
function wisps(ctx, list) {
  for (const c of list)
    for (let i = 0; i < c.n; i++) {
      const u = rnd() - 0.5,
        x = c.x + u * c.w,
        y = c.y + (rnd() - 0.5) * c.h * (1 - Math.abs(u) * 1.4) + Math.sin(u * 5) * c.h * 0.3
      const col = mixc(c.shade, c.light, clamp(0.6 - (y - c.y) / c.h + (rnd() - 0.5) * 0.3))
      dab(ctx, x, y, 30 + rnd() * c.size * 2, 2 + rnd() * c.size * 0.18, (rnd() - 0.5) * 0.05, col, 0.06 + rnd() * 0.1)
    }
}
/** Grass strokes over a band, colours drawn from a palette, larger towards the viewer. */
function grass(ctx, y0, y1, n, pal, opts = {}) {
  ctx.lineCap = 'round'
  for (let i = 0; i < n; i++) {
    const y = lerp(y0, y1, Math.pow(rnd(), opts.bias ?? 0.8)),
      depth = (y - y0) / (y1 - y0),
      x = rnd() * W,
      len = (4 + depth * (opts.len ?? 26)) * (0.6 + rnd() * 0.8),
      lean = (rnd() - 0.45) * 0.5 + (opts.wind ?? 0.15)
    const col = jitter(pal[(rnd() * pal.length) | 0], 26)
    ctx.strokeStyle = rgba(col, 0.35 + rnd() * 0.45)
    ctx.lineWidth = 0.8 + depth * 2.4 * rnd()
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.quadraticCurveTo(x + lean * len * 0.4, y - len * 0.6, x + lean * len, y - len)
    ctx.stroke()
  }
}
function flowers(ctx, y0, y1, n, pal) {
  for (let i = 0; i < n; i++) {
    const y = lerp(y0, y1, Math.pow(rnd(), 0.7)),
      d = (y - y0) / (y1 - y0),
      x = rnd() * W,
      r = 1.2 + d * 5 * (0.6 + rnd() * 0.6),
      col = pal[(rnd() * pal.length) | 0]
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 + rnd()
      dab(ctx, x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.5, r * 0.75, r * 0.45, a, jitter(col, 20), 0.75)
    }
    dab(ctx, x, y, r * 0.35, r * 0.3, 0, [244, 205, 90], 0.9)
  }
}
/** Fine canvas grain and gentle vignette, applied to every painting. */
function finish(ctx, grain = 10) {
  const img = ctx.getImageData(0, 0, W, H),
    d = img.data
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4,
        n = (hash(x * 0.71, y * 1.37) - 0.5) * grain + (vnoise(x / 3, y / 3) - 0.5) * grain * 0.6
      d[i] = clamp(d[i] + n, 0, 255)
      d[i + 1] = clamp(d[i + 1] + n, 0, 255)
      d[i + 2] = clamp(d[i + 2] + n, 0, 255)
    }
  ctx.putImageData(img, 0, 0)
}

// ───────── graded from the painted meadow ─────────
async function meadow() {
  const img = await loadImage(
    await sharp(path.join(OUT, 'hero_day_summer.webp')).resize(W, H, { fit: 'cover' }).png().toBuffer(),
  )
  const [cv, ctx] = canvas()
  ctx.drawImage(img, 0, 0, W, H)
  return [cv, ctx]
}
/** Pixel classes in the meadow painting. Tree crown sits upper right. */
function regions(x, y, h, s, l) {
  const nx = x / W,
    ny = y / H
  const green = h > 48 && h < 175 && s > 0.12
  const tree = green && nx > 0.43 && ny < 0.6 && ny > 0.22 && Math.hypot((nx - 0.8) * 1.3, (ny - 0.42) * 1.6) < 0.48
  const upper = ny < 0.535
  const blue = upper && h > 185 && h < 260 && s > 0.25
  return { tree, grass: green && !tree && !upper, sky: upper && !tree, blue, cloud: upper && !blue && !tree }
}
function grade(ctx, fn) {
  const img = ctx.getImageData(0, 0, W, H),
    d = img.data
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4,
        [h, s, l] = rgb2hsl(d[i], d[i + 1], d[i + 2]),
        out = fn(x, y, h, s, l, regions(x, y, h, s, l), [d[i], d[i + 1], d[i + 2]])
      d[i] = clamp(out[0], 0, 255)
      d[i + 1] = clamp(out[1], 0, 255)
      d[i + 2] = clamp(out[2], 0, 255)
    }
  ctx.putImageData(img, 0, 0)
}
async function goldenAutumn() {
  const [cv, ctx] = await meadow()
  grade(ctx, (x, y, h, s, l, r, c) => {
    const n = fbm(x / 90, y / 90, 3)
    if (r.tree) return hsl2rgb(18 + n * 30 + (h - 90) * 0.12, clamp(s * 1.25 + 0.15), clamp(l * 1.02))
    if (r.grass) {
      const t = clamp((y / H - 0.55) * 2)
      return hsl2rgb(lerp(44, 34, n) + (h - 90) * 0.08, clamp(s * 0.85 + 0.08), clamp(l * (0.98 + t * 0.04)))
    }
    if (r.blue) return hsl2rgb(h - 6, s * 0.7, clamp(l * 1.04 + 0.03))
    if (r.cloud) return mixc(c, [255, 226, 188], 0.22)
    if (h < 48 || h > 330) return hsl2rgb(h, clamp(s * 1.1), l)
    return c
  })
  // Warm haze on the horizon and low autumn sun from the left.
  ctx.fillStyle = vgrad(ctx, [[0, 'rgba(255,210,150,0)'], [0.55, 'rgba(255,196,128,0.32)'], [0.66, 'rgba(255,190,120,0.18)'], [1, 'rgba(120,60,20,0.12)']])
  ctx.fillRect(0, 0, W, H)
  reseed(31)
  // Scattered leaves: on the ground, under the tree, and a few in the air.
  const leafPal = [[214, 108, 38], [232, 150, 52], [189, 70, 36], [242, 186, 82], [168, 92, 40]]
  for (let i = 0; i < 900; i++) {
    const under = rnd() < 0.45,
      y = under ? lerp(0.58, 0.66, rnd()) * H : lerp(0.62, 1, Math.pow(rnd(), 0.6)) * H,
      x = under ? lerp(0.55, 1, rnd()) * W : rnd() * W,
      d = (y / H - 0.58) / 0.42,
      sz = 2 + d * 9 * (0.5 + rnd())
    dab(ctx, x, y, sz, sz * 0.45, rnd() * Math.PI, jitter(leafPal[(rnd() * 5) | 0], 30), 0.55 + rnd() * 0.35)
  }
  for (let i = 0; i < 46; i++) {
    const x = lerp(0.3, 1, rnd()) * W,
      y = lerp(0.3, 0.75, rnd()) * H,
      sz = 4 + rnd() * 6
    dab(ctx, x, y, sz, sz * 0.42, rnd() * Math.PI, jitter(leafPal[(rnd() * 5) | 0], 30), 0.8)
  }
  finish(ctx, 6)
  return cv
}
async function winterMorning() {
  const [cv, ctx] = await meadow()
  grade(ctx, (x, y, h, s, l, r, c) => {
    const n = fbm(x / 70, y / 70, 3)
    if (r.tree) {
      // Frosted crown: dark needles in shadow, snow on every lit edge.
      if (l > 0.34 + n * 0.1) return hsl2rgb(222, 0.22, clamp(0.8 + (l - 0.34) * 0.4))
      return hsl2rgb(190, 0.18, clamp(l * 0.8))
    }
    if (r.grass) {
      const lit = clamp((l - 0.2) / 0.5)
      // Snow: warm white in light, lilac in shadow, with the meadow's brushwork kept as texture.
      return hsl2rgb(lerp(258, 40, lit), lerp(0.28, 0.35, lit) * (0.6 + n * 0.4), clamp(0.7 + lit * 0.26 + (n - 0.5) * 0.05))
    }
    if (r.blue) return hsl2rgb(lerp(215, 250, clamp(y / H / 0.55)), s * 0.38, clamp(0.68 + l * 0.22))
    if (r.cloud) return mixc(c, [236, 232, 248], 0.35)
    const [, , L] = [h, s, l]
    return hsl2rgb(h, s * 0.45, clamp(L * 0.92 + 0.06))
  })
  // Mist lying in the valley, and a cool lilac veil over everything.
  for (let i = 0; i < 260; i++) {
    const x = rnd() * W,
      y = lerp(0.53, 0.66, rnd()) * H
    dab(ctx, x, y, 80 + rnd() * 160, 12 + rnd() * 22, (rnd() - 0.5) * 0.08, [246, 244, 252], 0.06)
  }
  ctx.fillStyle = vgrad(ctx, [[0, 'rgba(206,196,236,0.16)'], [0.6, 'rgba(255,255,255,0.08)'], [1, 'rgba(160,150,210,0.18)']])
  ctx.fillRect(0, 0, W, H)
  reseed(17)
  for (let i = 0; i < 180; i++) {
    const s = 1 + rnd() * 2.6
    dab(ctx, rnd() * W, rnd() * H * 0.9, s, s, 0, [255, 255, 255], 0.5 + rnd() * 0.4)
  }
  finish(ctx, 5)
  return cv
}
async function moonlitGarden() {
  const [cv, ctx] = await meadow()
  const stars = []
  grade(ctx, (x, y, h, s, l, r, c) => {
    if (r.blue) {
      const t = clamp(y / (H * 0.58))
      return hsl2rgb(lerp(232, 222, t), 0.55, lerp(0.07, 0.2, t) + l * 0.08)
    }
    if (r.cloud) return hsl2rgb(224, 0.3, 0.12 + l * 0.34)
    if (r.tree) return hsl2rgb(lerp(h, 165, 0.5), s * 0.45, 0.04 + l * 0.22)
    if (r.grass) return hsl2rgb(lerp(h, 168, 0.55), s * 0.42, 0.05 + l * 0.24)
    return hsl2rgb(lerp(h, 228, 0.6), s * 0.35, 0.05 + l * 0.3)
  })
  // Sparse stars only where the sky is open.
  reseed(5)
  const img = ctx.getImageData(0, 0, W, H).data
  for (let i = 0; i < 400 && stars.length < 70; i++) {
    const x = rnd() * W,
      y = rnd() * H * 0.52,
      k = ((y | 0) * W + (x | 0)) * 4
    if (img[k + 2] < 110 && img[k] < 60) stars.push([x, y])
  }
  for (const [x, y] of stars) {
    const r = 0.8 + rnd() * 1.8
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 4)
    g.addColorStop(0, 'rgba(255,250,228,0.95)')
    g.addColorStop(0.3, 'rgba(255,250,228,0.35)')
    g.addColorStop(1, 'rgba(255,250,228,0)')
    ctx.fillStyle = g
    ctx.fillRect(x - r * 4, y - r * 4, r * 8, r * 8)
  }
  // A crescent: a bright disc with an offset dark bite, and its halo.
  const mx = W * 0.2,
    my = H * 0.11,
    mr = 44
  const halo = ctx.createRadialGradient(mx, my, mr, mx, my, mr * 6)
  halo.addColorStop(0, 'rgba(210,220,255,0.28)')
  halo.addColorStop(1, 'rgba(210,220,255,0)')
  ctx.fillStyle = halo
  ctx.fillRect(0, 0, W, H * 0.5)
  const [mc, m] = [createCanvas(mr * 3, mr * 3), null]
  const mctx = mc.getContext('2d')
  mctx.fillStyle = '#fff6d6'
  mctx.beginPath()
  mctx.arc(mr * 1.5, mr * 1.5, mr, 0, Math.PI * 2)
  mctx.fill()
  mctx.globalCompositeOperation = 'destination-out'
  mctx.beginPath()
  mctx.arc(mr * 1.5 + mr * 0.48, mr * 1.5 - mr * 0.22, mr * 0.9, 0, Math.PI * 2)
  mctx.fill()
  ctx.drawImage(mc, mx - mr * 1.5, my - mr * 1.5)
  // Lit cottage windows and a handful of fireflies.
  const hx = W * 0.445,
    hy = H * 0.572
  const glow = ctx.createRadialGradient(hx, hy, 1, hx, hy, 34)
  glow.addColorStop(0, 'rgba(255,200,120,0.6)')
  glow.addColorStop(1, 'rgba(255,170,80,0)')
  ctx.fillStyle = glow
  ctx.fillRect(hx - 34, hy - 34, 68, 68)
  for (let i = 0; i < 26; i++) {
    const x = rnd() * W,
      y = lerp(0.62, 0.95, rnd()) * H,
      g = ctx.createRadialGradient(x, y, 0, x, y, 9)
    g.addColorStop(0, 'rgba(232,255,170,0.85)')
    g.addColorStop(1, 'rgba(232,255,170,0)')
    ctx.fillStyle = g
    ctx.fillRect(x - 9, y - 9, 18, 18)
  }
  finish(ctx, 5)
  return cv
}

// ───────── painted from scratch ─────────
function springOrchard() {
  reseed(101)
  const [cv, ctx] = canvas(),
    hz = H * 0.5
  ctx.fillStyle = vgrad(ctx, [[0, '#8fb9de'], [0.35, '#bcd6e8'], [0.5, '#f1ead8'], [1, '#f6efe0']], 0, hz)
  ctx.fillRect(0, 0, W, hz + 4)
  clouds(ctx, [
    { x: W * 0.3, y: H * 0.14, w: 560, h: 150, n: 900, size: 44, light: [255, 253, 246], shade: [196, 206, 226] },
    { x: W * 0.82, y: H * 0.27, w: 420, h: 100, n: 600, size: 34, light: [255, 250, 244], shade: [204, 206, 224] },
  ])
  // Distant hills in three layers of hazy blue-green.
  ridge(ctx, hz - 10, 120, 0.004, '#a9bfc4', 3.1)
  ridge(ctx, hz + 10, 70, 0.006, '#93b29a', 8.4)
  ridge(ctx, hz + 34, 40, 0.009, '#8bb377', 12.2)
  ctx.fillStyle = vgrad(ctx, [[0, '#8fbd6d'], [0.4, '#7bb05c'], [1, '#4f8a3f']], hz + 30, H)
  ctx.fillRect(0, hz + 34, W, H)
  // Orchard path: curving to the vanishing point.
  const vx = W * 0.56,
    vy = hz + 46
  ctx.beginPath()
  ctx.moveTo(W * 0.24, H)
  ctx.bezierCurveTo(W * 0.42, H * 0.82, W * 0.62, H * 0.66, vx - 4, vy)
  ctx.lineTo(vx + 4, vy)
  ctx.bezierCurveTo(W * 0.7, H * 0.68, W * 0.66, H * 0.84, W * 0.78, H)
  ctx.closePath()
  ctx.fillStyle = vgrad(ctx, [[0, '#e8d5b4'], [1, '#d4b48a']], vy, H)
  ctx.fill()
  grass(ctx, hz + 34, H, 16000, [[118, 170, 84], [92, 150, 70], [150, 190, 98], [72, 126, 60]], { len: 30 })
  // Two rows of blossom trees receding along the path.
  const trees = []
  for (let k = 0; k < 7; k++) {
    // Perspective: equal steps in depth, so rows thin out towards the horizon.
    const z = 1 / (1 + k * 0.9),
      t = 1 - z
    trees.push([lerp(W * 0.0, vx - 26, t), lerp(H * 0.97, vy + 8, t), z * 1.7])
    trees.push([lerp(W * 1.0, vx + 30, t), lerp(H * 0.94, vy + 6, t), z * 1.8])
  }
  trees.sort((a, b) => a[1] - b[1])
  const blossom = [[252, 226, 232], [246, 196, 210], [255, 240, 242], [236, 170, 192], [250, 214, 222]]
  for (const [x, y, sc] of trees) {
    const th = 300 * sc,
      cr = 120 * sc
    ctx.strokeStyle = '#5b4436'
    ctx.lineCap = 'round'
    ctx.lineWidth = 16 * sc
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.quadraticCurveTo(x - 10 * sc, y - th * 0.5, x + 4 * sc, y - th)
    ctx.stroke()
    ctx.lineWidth = 6 * sc
    for (const dx of [-1, 1]) {
      ctx.beginPath()
      ctx.moveTo(x, y - th * 0.7)
      ctx.lineTo(x + dx * cr * 0.6, y - th * 1.15)
      ctx.stroke()
    }
    dab(ctx, x, y + 2, cr * 0.9, cr * 0.12, 0, [70, 110, 60], 0.35)
    const n = Math.max(120, 1400 * sc)
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2,
        rr = Math.sqrt(rnd()) * cr,
        bx = x + Math.cos(a) * rr * 1.1,
        by = y - th * 1.08 + Math.sin(a) * rr * 0.62,
        lit = clamp(0.5 - Math.sin(a) * 0.4 - Math.cos(a) * 0.15 + (rnd() - 0.5) * 0.4)
      const col = mixc([212, 148, 170], blossom[(rnd() * 5) | 0], lit)
      dab(ctx, bx, by, (4 + rnd() * 9) * sc + 1, (3 + rnd() * 6) * sc + 0.8, rnd() * 3, col, 0.5 + rnd() * 0.4)
    }
  }
  // Fallen petals on the path and grass, and a few drifting in the air.
  for (let i = 0; i < 700; i++) {
    const y = lerp(hz + 60, H, Math.pow(rnd(), 0.6)),
      s = 1 + ((y - hz) / (H - hz)) * 4
    dab(ctx, rnd() * W, y, s, s * 0.6, rnd() * 3, blossom[(rnd() * 5) | 0], 0.7)
  }
  for (let i = 0; i < 40; i++) dab(ctx, rnd() * W, lerp(0.25, 0.7, rnd()) * H, 4, 2.4, rnd() * 3, [255, 226, 234], 0.85)
  flowers(ctx, H * 0.66, H, 160, [[255, 255, 248], [250, 222, 110], [214, 190, 236]])
  ctx.fillStyle = vgrad(ctx, [[0, 'rgba(255,244,226,0)'], [0.5, 'rgba(255,240,226,0.2)'], [0.56, 'rgba(255,240,226,0)']])
  ctx.fillRect(0, 0, W, H)
  finish(ctx, 9)
  return cv
}
function lakeDawn() {
  reseed(202)
  const [cv, ctx] = canvas(),
    hz = H * 0.53
  const sky = [[0, '#6d77b4'], [0.35, '#b394c4'], [0.62, '#f1a9b4'], [0.85, '#fbcf9f'], [1, '#ffe6b8']]
  ctx.fillStyle = vgrad(ctx, sky, 0, hz)
  ctx.fillRect(0, 0, W, hz)
  // Low sun just under the far shore.
  const sx = W * 0.38,
    sy = hz - 30
  const sun = ctx.createRadialGradient(sx, sy, 10, sx, sy, 420)
  sun.addColorStop(0, 'rgba(255,246,214,0.95)')
  sun.addColorStop(0.12, 'rgba(255,220,170,0.6)')
  sun.addColorStop(1, 'rgba(255,200,170,0)')
  ctx.fillStyle = sun
  ctx.fillRect(0, 0, W, hz)
  wisps(ctx, [
    { x: W * 0.7, y: H * 0.17, w: 700, h: 70, n: 700, size: 40, light: [255, 206, 196], shade: [160, 128, 176] },
    { x: W * 0.2, y: H * 0.27, w: 500, h: 50, n: 500, size: 30, light: [255, 214, 186], shade: [176, 134, 170] },
    { x: W * 0.8, y: H * 0.36, w: 400, h: 34, n: 300, size: 22, light: [255, 222, 190], shade: [196, 150, 170] },
  ])
  // Far shore hills and a darker tree line.
  ridge(ctx, hz + 40, 320, 0.0022, '#a796bd', 2.2, 0.7)
  ridge(ctx, hz + 30, 170, 0.0045, '#8a83ab', 6.6, 0.5)
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 0, W, hz + 6)
  ctx.clip()
  for (let x = 0; x < W; x += 3) {
    const h = 8 + fbm(x * 0.03, 9) * 26
    dab(ctx, x, hz + 2 - h * 0.5, 4, h * 0.6, 0, [76, 82, 110], 0.5)
  }
  ctx.restore()
  // Water: mirror the sky with soft horizontal shimmer.
  const top = hz + 4,
    bottom = H * 0.82
  const mirror = createCanvas(W, H)
  const mx = mirror.getContext('2d')
  mx.drawImage(cv, 0, 0)
  ctx.save()
  ctx.translate(0, top * 2)
  ctx.scale(1, -1)
  ctx.globalAlpha = 0.85
  ctx.drawImage(mirror, 0, 0, W, top, 0, 0, W, top)
  ctx.restore()
  ctx.fillStyle = vgrad(ctx, [[0, 'rgba(120,110,170,0.15)'], [1, 'rgba(70,70,120,0.55)']], top, bottom)
  ctx.fillRect(0, top, W, bottom - top)
  for (let i = 0; i < 1400; i++) {
    const y = lerp(top, bottom, Math.pow(rnd(), 1.4)),
      d = (y - top) / (bottom - top),
      x = rnd() * W,
      near = Math.abs(x - sx) < 120 + d * 160
    const col = near && rnd() < 0.7 ? [255, 226, 186] : rnd() < 0.5 ? [250, 200, 210] : [120, 110, 160]
    dab(ctx, x, y, 6 + d * 40 * rnd(), 0.6 + d * 1.6, 0, col, 0.12 + rnd() * 0.22)
  }
  // Morning mist resting on the water.
  for (let i = 0; i < 140; i++) dab(ctx, rnd() * W, top + rnd() * 40, 90 + rnd() * 140, 8 + rnd() * 12, 0, [255, 236, 236], 0.07)
  // Near shore: reeds and grass, darker, with pink light on the tips.
  ctx.fillStyle = vgrad(ctx, [[0, '#4a5a52'], [1, '#2c3d35']], bottom - 30, H)
  ctx.beginPath()
  ctx.moveTo(0, H)
  for (let x = 0; x <= W; x += 6) ctx.lineTo(x, bottom - 10 + (fbm(x * 0.006, 4) - 0.5) * 70)
  ctx.lineTo(W, H)
  ctx.fill()
  grass(ctx, bottom - 20, H, 9000, [[66, 96, 78], [86, 112, 88], [150, 120, 130], [52, 78, 64]], { len: 40, wind: 0.05 })
  ctx.lineCap = 'round'
  for (let i = 0; i < 140; i++) {
    const x = rnd() < 0.5 ? rnd() * W * 0.3 : W * 0.7 + rnd() * W * 0.3,
      y = bottom + rnd() * (H - bottom),
      h = 90 + rnd() * 220
    ctx.strokeStyle = rgba(jitter([58, 74, 64], 20), 0.85)
    ctx.lineWidth = 1.5 + rnd() * 2
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.quadraticCurveTo(x + 6, y - h * 0.6, x + (rnd() - 0.3) * 30, y - h)
    ctx.stroke()
    if (rnd() < 0.3) dab(ctx, x + 4, y - h * 0.85, 3.5, 14, 0.1, [96, 66, 52], 0.95)
  }
  flowers(ctx, bottom + 20, H, 70, [[250, 196, 212], [255, 246, 236]])
  finish(ctx, 8)
  return cv
}
function mountainAir() {
  reseed(303)
  const [cv, ctx] = canvas()
  ctx.fillStyle = vgrad(ctx, [[0, '#3d78c2'], [0.4, '#86b4e0'], [0.62, '#d4e6ef'], [1, '#eef3ee']], 0, H * 0.6)
  ctx.fillRect(0, 0, W, H)
  wisps(ctx, [
    { x: W * 0.25, y: H * 0.12, w: 500, h: 46, n: 400, size: 30, light: [255, 255, 255], shade: [200, 216, 236] },
    { x: W * 0.75, y: H * 0.2, w: 420, h: 38, n: 300, size: 26, light: [255, 255, 255], shade: [206, 220, 238] },
  ])
  // A snowy peak, then layered blue ridges from far and pale to near and deep.
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(0, H * 0.55)
  const peak = (x) => {
    const u = x / W,
      massif = Math.exp(-Math.pow((u - 0.52) / 0.2, 2)) * 0.27 + Math.exp(-Math.pow((u - 0.2) / 0.1, 2)) * 0.1
    return H * (0.5 - massif - (fbm(x * 0.012, 41, 5) - 0.5) * 0.06 * (0.3 + massif * 4))
  }
  for (let x = 0; x <= W; x += 3) ctx.lineTo(x, peak(x))
  ctx.lineTo(W, H * 0.55)
  ctx.closePath()
  ctx.fillStyle = vgrad(ctx, [[0, '#c3d0e4'], [1, '#8ea4c4']], H * 0.22, H * 0.5)
  ctx.fill()
  ctx.clip()
  // Snow fields lit from the left, rock showing through on the shaded faces.
  for (let i = 0; i < 4200; i++) {
    const x = rnd() * W,
      top = peak(x),
      y = top + Math.pow(rnd(), 1.8) * (H * 0.46 - top),
      slope = peak(x + 6) - peak(x - 6),
      lit = slope > 0
    const snow = (y - top) / (H * 0.5 - top) < 0.55 + fbm(x * 0.02, y * 0.02) * 0.3
    const col = snow ? (lit ? [252, 253, 255] : [196, 206, 232]) : lit ? [134, 150, 178] : [98, 112, 146]
    dab(ctx, x, y, 3 + rnd() * 10, 1.5 + rnd() * 3, slope > 0 ? 0.7 : -0.7, col, 0.3)
  }
  ctx.restore()
  const layers = [
    ['#9fb6d2', H * 0.54, 200, 0.011, 0.6],
    ['#7f9cc4', H * 0.58, 170, 0.012, 0.6],
    ['#6584b0', H * 0.62, 140, 0.013, 0.5],
    ['#4d6c98', H * 0.67, 120, 0.015, 0.4],
  ]
  layers.forEach(([c, b, a, f, sh], i) => {
    ridge(ctx, b, a, f, c, 20 + i * 7.3, sh)
    // Haze between ridges.
    ctx.fillStyle = vgrad(ctx, [[0, 'rgba(232,240,246,0)'], [1, 'rgba(232,240,246,0.35)']], b - a, b + 30)
    ctx.fillRect(0, b - a, W, a + 30)
  })
  // Dark pines on the nearest slope.
  for (let i = 0; i < 46; i++) {
    const x = rnd() * W,
      base = H * 0.68 + rnd() * 30,
      h = 40 + rnd() * 60
    ctx.fillStyle = rgba(jitter([40, 70, 72], 14), 0.95)
    ctx.beginPath()
    ctx.moveTo(x, base - h)
    ctx.lineTo(x - h * 0.22, base)
    ctx.lineTo(x + h * 0.22, base)
    ctx.fill()
  }
  // Alpine meadow.
  ctx.fillStyle = vgrad(ctx, [[0, '#86a95a'], [0.4, '#6f9a4e'], [1, '#3e6e3a']], H * 0.63, H)
  ctx.beginPath()
  ctx.moveTo(0, H)
  for (let x = 0; x <= W; x += 6) ctx.lineTo(x, H * 0.66 + (fbm(x * 0.004, 30) - 0.5) * 80)
  ctx.lineTo(W, H)
  ctx.fill()
  grass(ctx, H * 0.64, H, 17000, [[128, 168, 82], [98, 146, 70], [168, 190, 96], [74, 120, 64], [196, 200, 120]], { len: 34, wind: 0.3 })
  flowers(ctx, H * 0.68, H, 240, [[110, 140, 220], [255, 252, 240], [246, 214, 86], [180, 150, 220]])
  finish(ctx, 8)
  return cv
}
function paperGarden() {
  reseed(404)
  const [cv, ctx] = canvas()
  ctx.fillStyle = '#f3e7d1'
  ctx.fillRect(0, 0, W, H)
  const shadow = (fn, col, blur = 14, oy = 6) => {
    ctx.save()
    ctx.shadowColor = 'rgba(70,50,30,0.32)'
    ctx.shadowBlur = blur
    ctx.shadowOffsetY = oy
    ctx.fillStyle = col
    ctx.beginPath()
    fn()
    ctx.fill()
    ctx.restore()
  }
  // A cut-paper sun with a ring.
  shadow(() => ctx.arc(W * 0.7, H * 0.17, 104, 0, Math.PI * 2), '#f2c46b')
  shadow(() => ctx.arc(W * 0.7, H * 0.17, 74, 0, Math.PI * 2), '#e9a24f', 8, 3)
  // A couple of paper clouds.
  const cloud = (x, y, s) =>
    shadow(() => {
      ctx.moveTo(x - 90 * s, y)
      ctx.arc(x - 50 * s, y, 40 * s, Math.PI, 1.5 * Math.PI)
      ctx.arc(x + 4 * s, y - 20 * s, 56 * s, 1.1 * Math.PI, 1.9 * Math.PI)
      ctx.arc(x + 62 * s, y, 36 * s, 1.5 * Math.PI, 2 * Math.PI)
      ctx.closePath()
    }, '#fbf6ec', 10, 4)
  cloud(W * 0.27, H * 0.13, 1.2)
  cloud(W * 0.85, H * 0.32, 0.8)
  // Layered rolling hills, each a sheet of coloured card.
  const hills = [
    ['#b9c9a7', H * 0.46, 70, 0.0045],
    ['#9db88f', H * 0.52, 80, 0.004],
    ['#d39a72', H * 0.6, 50, 0.006],
    ['#7fa37a', H * 0.66, 90, 0.0035],
    ['#5e8a66', H * 0.76, 70, 0.005],
  ]
  hills.forEach(([c, b, a, f], i) =>
    shadow(() => {
      ctx.moveTo(-20, H + 20)
      for (let x = -20; x <= W + 20; x += 10) ctx.lineTo(x, b - Math.sin(x * f + i * 1.7) * a * 0.5 - Math.sin(x * f * 2.3 + i) * a * 0.25)
      ctx.lineTo(W + 20, H + 20)
      ctx.closePath()
    }, c, 18, -4),
  )
  // Restrained cut leaves and flowers along the front.
  const leaf = (x, y, s, rot, col) =>
    shadow(() => {
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(rot)
      ctx.moveTo(0, 0)
      ctx.quadraticCurveTo(28 * s, -60 * s, 0, -120 * s)
      ctx.quadraticCurveTo(-28 * s, -60 * s, 0, 0)
      ctx.restore()
    }, col, 10, 4)
  const stems = [0.08, 0.2, 0.33, 0.62, 0.78, 0.92]
  stems.forEach((sx, i) => {
    const x = W * sx,
      y = H * (0.9 + (i % 2) * 0.04),
      s = 1 + (i % 3) * 0.3
    leaf(x, y, s, -0.5, i % 2 ? '#3f6e52' : '#4f805c')
    leaf(x, y, s * 0.9, 0.45, i % 2 ? '#56865f' : '#3f6e52')
    leaf(x, y, s * 1.1, 0.05, '#2f5d45')
  })
  const bloom = (x, y, r, col, mid) => {
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2
      shadow(() => ctx.ellipse(x + Math.cos(a) * r * 0.9, y + Math.sin(a) * r * 0.9, r * 0.75, r * 0.5, a, 0, Math.PI * 2), col, 8, 3)
    }
    shadow(() => ctx.arc(x, y, r * 0.5, 0, Math.PI * 2), mid, 6, 2)
  }
  bloom(W * 0.21, H * 0.8, 34, '#e7836b', '#f2c46b')
  bloom(W * 0.71, H * 0.83, 40, '#f4ede0', '#e9a24f')
  bloom(W * 0.48, H * 0.9, 30, '#c9b6dd', '#f2c46b')
  // Paper fibre: long faint strands plus grain.
  for (let i = 0; i < 2600; i++) {
    const x = rnd() * W,
      y = rnd() * H,
      l = 4 + rnd() * 14,
      a = rnd() * Math.PI
    ctx.strokeStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.18)' : 'rgba(90,60,30,0.06)'
    ctx.lineWidth = 0.7
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l)
    ctx.stroke()
  }
  finish(ctx, 12)
  return cv
}

const jobs = {
  theme_golden_autumn: goldenAutumn,
  theme_winter_morning: winterMorning,
  theme_moonlit_garden: moonlitGarden,
  theme_spring_orchard: springOrchard,
  theme_lake_dawn: lakeDawn,
  theme_mountain_air: mountainAir,
  theme_paper_garden: paperGarden,
}
// Thumbnails for the drawer, including the reused paintings.
const thumbs = {
  spring_orchard: 'theme_spring_orchard',
  summer_meadow: 'hero_day_summer',
  golden_autumn: 'theme_golden_autumn',
  winter_morning: 'theme_winter_morning',
  monsoon: 'rain_evening',
  apricot_dusk: 'sunset_summer',
  moonlit_garden: 'theme_moonlit_garden',
  lake_dawn: 'theme_lake_dawn',
  mountain_air: 'theme_mountain_air',
  paper_garden: 'theme_paper_garden',
}
;(async () => {
  const only = process.argv[2]
  for (const [name, fn] of Object.entries(jobs)) {
    if (only && !name.includes(only)) continue
    const cv = await fn()
    await sharp(await cv.encode('png')).webp({ quality: 82 }).toFile(path.join(OUT, name + '.webp'))
    console.log('painted', name)
  }
  for (const [id, file] of Object.entries(thumbs)) {
    // The drawer shows the upper two thirds of each scene, where its character lives.
    const full = await sharp(path.join(OUT, file + '.webp'))
      .resize(900, 1600, { fit: 'cover' })
      .png()
      .toBuffer()
    await sharp(full)
      .extract({ left: 0, top: 260, width: 900, height: 1040 })
      .resize(260, 300)
      .webp({ quality: 78 })
      .toFile(path.join(OUT, 'thumb_' + id + '.webp'))
  }
  console.log('thumbnails done')
})()
