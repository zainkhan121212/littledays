/** Where a month painting's pieces are, matching paintShader.ts. Pure, so it can be tested. */
/** Piece centres for a month: evenly spread (best-candidate sampling), the same every time. */
export function seedsFor(m: string, W: number, H: number, n: number) {
  let s = [...m].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 97)
  const r = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296,
    pts: [number, number][] = []
  while (pts.length < n) {
    let best: [number, number] = [0, 0],
      bd = -1
    for (let k = 0; k < 14; k++) {
      const c: [number, number] = [10 + r() * (W - 20), 10 + r() * (H - 20)],
        d = pts.length ? Math.min(...pts.map((p) => Math.hypot(p[0] - c[0], p[1] - c[1]))) : 1e9
      if (d > bd) {
        bd = d
        best = c
      }
    }
    pts.push(best)
  }
  while (pts.length < 31) pts.push([-1e5, -1e5])
  return pts
}
export const reachOf = (W: number, H: number, n: number) => Math.sqrt((W * H) / n / Math.PI) * 1.5 + 20

/* The shader's own noise, in JS, so a tap finds the same piece the eye sees. */
const fract = (x: number) => x - Math.floor(x)
function hash(x: number, y: number) {
  let a = fract(x * 0.1031),
    b = fract(y * 0.1031),
    c = fract(x * 0.1031)
  const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33)
  a += d
  b += d
  c += d
  return fract((a + b) * c)
}
function vnoise(x: number, y: number) {
  const ix = Math.floor(x),
    iy = Math.floor(y),
    fx = x - ix,
    fy = y - iy,
    ux = fx * fx * (3 - 2 * fx),
    uy = fy * fy * (3 - 2 * fy),
    a = hash(ix, iy),
    b = hash(ix + 1, iy),
    c = hash(ix, iy + 1),
    d = hash(ix + 1, iy + 1)
  return (a + (b - a) * ux) * (1 - uy) + (c + (d - c) * ux) * uy
}
const fbm = (x: number, y: number) =>
  vnoise(x, y) * 0.5 + vnoise(x * 2.03 + 17, y * 2.03 + 17) * 0.25 + vnoise(x * 4.07 + 31, y * 4.07 + 31) * 0.125 + 0.0625
/** Which piece is under a point. */
export function pieceAt(x: number, y: number, seeds: [number, number][]) {
  const qx = x + (fbm(x * 0.018, y * 0.018) - 0.5) * 46,
    qy = y + (fbm(x * 0.018 + 9.1, y * 0.018 + 9.1) - 0.5) * 46
  let best = -1,
    bd = 1e18
  seeds.forEach(([sx, sy], i) => {
    const d = (qx - sx) ** 2 + (qy - sy) ** 2
    if (d < bd) {
      bd = d
      best = i
    }
  })
  return best
}
