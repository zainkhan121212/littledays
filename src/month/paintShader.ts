/**
 * The month painting, as one Skia shader (SkSL).
 *
 * The picture is cut into one piece per day of the month (warped Voronoi
 * cells around `seeds`). Pieces of missed days stay a pencil sketch; kept days
 * are painted in the chosen style. `fresh` is the piece being painted right
 * now: it is revealed in brush strokes, back and forth, as `prog` goes 0 to 1.
 * `hidden` (0..1) covers kept pieces with soft colour patches (Surprise me).
 * `sheen` (0..1, or -1 for none) is the light sweep of the month-end finale.
 */
export const STYLE_INDEX = [
  'watercolor', 'storybook', 'oil', 'gouache', 'pencil', 'ink', 'pastel', 'crayon', 'dots', 'papercut',
  'glass', 'mosaic', 'stitch', 'lowpoly', 'linocut', 'riso', 'poster', 'popart', 'glow',
] as const

export const PAINT_SKSL = `
uniform shader image;
uniform float2 size;
uniform float style;
uniform float2 seeds[31];
uniform float painted[31];
uniform float fresh;
uniform float prog;
uniform float reach;
uniform float sheen;
uniform float hidden;

float hash(float2 p) {
  float3 p3 = fract(float3(p.x, p.y, p.x) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float vnoise(float2 p) {
  float2 i = floor(p);
  float2 f = fract(p);
  float a = hash(i);
  float b = hash(i + float2(1.0, 0.0));
  float c = hash(i + float2(0.0, 1.0));
  float d = hash(i + float2(1.0, 1.0));
  float2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
float fbm(float2 p) {
  return vnoise(p) * 0.5 + vnoise(p * 2.03 + 17.0) * 0.25 + vnoise(p * 4.07 + 31.0) * 0.125 + 0.0625;
}
float3 tex(float2 p) { return float3(image.eval(clamp(p, float2(0.5), size - 0.5)).rgb); }
float lum(float3 c) { return dot(c, float3(0.299, 0.587, 0.114)); }
float3 blur(float2 p, float r) {
  float d = r * 0.7071;
  float3 s = tex(p);
  s += tex(p + float2(r, 0.0)); s += tex(p - float2(r, 0.0));
  s += tex(p + float2(0.0, r)); s += tex(p - float2(0.0, r));
  s += tex(p + float2(d, d)); s += tex(p - float2(d, d));
  s += tex(p + float2(d, -d)); s += tex(p + float2(-d, d));
  return s / 9.0;
}
float3 sat(float3 c, float k) { return clamp(mix(float3(lum(c)), c, k), 0.0, 1.0); }
float3 paperc(float2 p) {
  return float3(0.985, 0.965, 0.93) * (0.955 + 0.045 * fbm(p * 0.08)) * (0.97 + 0.03 * hash(floor(p * 1.5)));
}
/** Posterise by brightness only, so colours keep their hue. */
float3 bands(float3 c, float levels) {
  float l = lum(c);
  return clamp(c * ((floor(l * levels + 0.5) / levels + 0.02) / max(l, 0.02)), 0.0, 1.0);
}
/** Brightness of the whole picture (16 samples), so tone styles adapt to dark and light pictures. */
float meanLum() {
  float m = 0.0;
  for (int y = 0; y < 4; y++) {
    for (int x = 0; x < 4; x++) {
      m += lum(tex((float2(float(x), float(y)) + 0.5) / 4.0 * size));
    }
  }
  return m / 16.0;
}
/** Brightness relative to the picture's own average, mixed with local contrast. 0.5 = average. */
float tone(float2 p) {
  float l = lum(blur(p, 1.5));
  return clamp(0.5 + (l - meanLum()) * 1.3 + (l - lum(blur(p, 10.0))) * 1.6, 0.0, 1.0);
}
float edge(float2 p, float r) { return lum(blur(p, r)) - 0.985 * lum(blur(p, r * 1.6)); }
float halftone(float2 p, float a, float cell, float amt) {
  float2 r = float2(cos(a) * p.x + sin(a) * p.y, -sin(a) * p.x + cos(a) * p.y);
  float2 cc = (floor(r / cell) + 0.5) * cell;
  float rad = sqrt(clamp(amt, 0.0, 1.0)) * cell * 0.66;
  return 1.0 - smoothstep(rad - 0.6, rad + 0.3, length(r - cc));
}

float3 sketch(float2 p) {
  float g = lum(tex(p));
  float gb = lum(blur(p, 5.0));
  float d = 1.0 - (1.0 - pow(clamp(g / max(gb, 0.02), 0.0, 1.0), 1.7)) * 0.85;
  float dark = 1.0 - gb;
  float h1 = pow(sin((p.x + p.y) * 0.9) * 0.5 + 0.5, 3.0);
  float h2 = pow(sin((p.x - p.y) * 0.9) * 0.5 + 0.5, 3.0);
  float h = 1.0 - 0.22 * h1 * clamp(dark * 1.6 - 0.35, 0.0, 1.0) - 0.2 * h2 * clamp(dark * 1.8 - 0.8, 0.0, 1.0);
  return float3(d * h * (0.93 + 0.07 * hash(p))) * paperc(p);
}

float3 styled(float2 p) {
  if (style < 0.5) { // watercolour
    float2 w = (float2(fbm(p * 0.05), fbm(p * 0.05 + 7.3)) - 0.5) * 10.0;
    float3 b = 1.0 - (1.0 - sat(blur(p + w, 3.0), 1.25)) * 0.9;
    float e = abs(lum(blur(p + w, 1.5)) - lum(blur(p + w, 5.0)));
    b *= 1.0 - clamp(e * 2.5, 0.0, 0.25);
    return b * (0.93 + 0.07 * fbm(p * 0.35)) * paperc(p);
  }
  if (style < 1.5) { // storybook anime
    float3 b = blur(p, 2.0);
    float3 q = sat(mix(b, bands(b, 5.0), 0.75), 1.3) * 1.03;
    float line = 1.0 - smoothstep(-0.035, -0.01, edge(p, 1.0));
    return clamp(q * (1.0 - 0.6 * line), 0.0, 1.0);
  }
  if (style < 2.5) { // oil brush: Kuwahara filter plus brush streaks
    float3 best = float3(0.0);
    float bestV = 9.0;
    for (int qd = 0; qd < 4; qd++) {
      float2 dir = float2((qd == 0 || qd == 3) ? -1.0 : 1.0, qd < 2 ? -1.0 : 1.0);
      float3 s = float3(0.0);
      float3 s2 = float3(0.0);
      for (int k = 0; k < 4; k++) {
        float2 o = float2(float(k - (k / 2) * 2), float(k / 2)) * 3.5 + 1.0;
        float3 c = tex(p + o * dir);
        s += c;
        s2 += c * c;
      }
      s /= 4.0;
      float3 v3 = s2 / 4.0 - s * s;
      float v = v3.r + v3.g + v3.b;
      if (v < bestV) { bestV = v; best = s; }
    }
    float a = fbm(p * 0.02) * 6.28;
    float2 rp = float2(cos(a) * p.x + sin(a) * p.y, -sin(a) * p.x + cos(a) * p.y);
    return clamp(sat(best, 1.12) * (0.9 + 0.2 * vnoise(rp * float2(0.12, 0.9))), 0.0, 1.0);
  }
  if (style < 3.5) { // gouache
    float3 b = blur(p, 2.5);
    float3 q = sat(mix(b, bands(b, 7.0), 0.6), 1.3) * (0.94 + 0.06 * fbm(p * 0.5));
    return mix(q, paperc(p), 0.06);
  }
  if (style < 4.5) { // coloured pencil
    float3 c = sat(blur(p, 1.0), 1.15);
    float l = lum(c);
    float cov = clamp((1.0 - l) * 1.4 + 0.25, 0.0, 1.0);
    float s1 = sin((p.x * 0.9 + p.y * 0.35) * 1.6 + vnoise(p * 0.2) * 3.0) * 0.5 + 0.5;
    float s2 = sin((p.x * 0.3 - p.y * 0.9) * 1.7) * 0.5 + 0.5;
    float st = mix(s1, s2, step(0.55, 1.0 - l)) * 0.8 + hash(p) * 0.2;
    return mix(paperc(p), c * 0.95, smoothstep(1.0 - cov, 1.35 - cov, st));
  }
  if (style < 5.5) { // ink drawing with a light wash
    float line = 1.0 - smoothstep(-0.03, -0.008, edge(p, 1.0));
    float3 c = (1.0 - (1.0 - sat(blur(p, 4.0), 0.9)) * 0.5) * paperc(p);
    float hatch = step(0.75, sin((p.x + p.y) * 1.3) * 0.5 + 0.5) * step(lum(blur(p, 3.0)), 0.35);
    return c * (1.0 - 0.75 * max(line, hatch * 0.5));
  }
  if (style < 6.5) { // chalk pastel
    float3 b = 1.0 - (1.0 - sat(blur(p, 4.0), 1.05)) * 0.78;
    float tooth = smoothstep(0.25, 0.55, vnoise(p * float2(0.9, 0.25)) * 0.6 + hash(floor(p)) * 0.4);
    return mix(paperc(p), b, 0.55 + 0.45 * tooth);
  }
  if (style < 7.5) { // crayon
    float3 c = sat(blur(p, 1.5), 1.25);
    float streak = vnoise(float2(p.x * 0.55 + p.y * 0.2, p.y * 0.09)) * 0.7 + hash(floor(p * 0.8)) * 0.3;
    return mix(paperc(p), c * 1.02, smoothstep(0.15, 0.6, streak + (1.0 - lum(c)) * 0.55));
  }
  if (style < 8.5) { // dots
    float cs = 5.0;
    float3 acc = paperc(p);
    for (int L = 0; L < 2; L++) {
      float2 o = float2(float(L)) * cs * 0.5;
      float2 cc = (floor((p - o) / cs) + 0.5) * cs + o;
      float2 j = (float2(hash(cc), hash(cc + 3.1)) - 0.5) * cs * 0.5;
      float r = cs * (0.42 + 0.1 * hash(cc + 7.0));
      acc = mix(acc, sat(tex(cc + j), 1.3), 1.0 - smoothstep(r - 0.7, r, length(p - cc - j)));
    }
    return acc;
  }
  if (style < 9.5) { // paper cut-out
    float3 base = blur(p, 3.0);
    float l0 = floor(lum(base) * 5.0);
    float l1 = floor(lum(blur(p - float2(2.5), 3.0)) * 5.0);
    float3 col = sat(bands(base, 5.0), 1.15);
    if (l1 > l0) col *= 0.72;
    return clamp(col * (0.96 + 0.04 * fbm(p * 0.6)), 0.0, 1.0);
  }
  if (style < 10.5) { // stained glass
    float c = 20.0;
    float2 g = floor(p / c);
    float d1 = 1e9;
    float d2 = 1e9;
    float2 best = float2(0.0);
    for (int y = -1; y <= 1; y++) {
      for (int x = -1; x <= 1; x++) {
        float2 cell = g + float2(float(x), float(y));
        float2 pt = (cell + 0.5 + (float2(hash(cell), hash(cell + 5.3)) - 0.5) * 0.8) * c;
        float d = length(p - pt);
        if (d < d1) { d2 = d1; d1 = d; best = pt; } else if (d < d2) { d2 = d; }
      }
    }
    float3 col = sat(blur(best, 4.0), 1.5) * (0.85 + 0.3 * (1.0 - d1 / c));
    return mix(col, float3(0.12, 0.08, 0.06), 1.0 - smoothstep(1.2, 2.4, d2 - d1));
  }
  if (style < 11.5) { // mosaic tiles
    float c = 9.0;
    float2 cc = (floor(p / c) + 0.5) * c;
    float2 f = abs(p - cc);
    float grout = smoothstep(c * 0.5 - 1.4, c * 0.5 - 0.6, max(f.x, f.y));
    return mix(sat(blur(cc, 2.5), 1.15) * (0.9 + 0.2 * hash(cc)), float3(0.86, 0.83, 0.78), grout);
  }
  if (style < 12.5) { // cross-stitch
    float c = 6.0;
    float2 cc = (floor(p / c) + 0.5) * c;
    float2 f = (p - cc) / c;
    float3 col = bands(sat(blur(cc, 2.0), 1.2), 6.0);
    float dx = min(abs(f.x - f.y), abs(f.x + f.y));
    float thread = (1.0 - smoothstep(0.12, 0.2, dx)) * step(max(abs(f.x), abs(f.y)), 0.42);
    float3 linen = float3(0.93, 0.9, 0.84) * (0.95 + 0.05 * hash(floor(p)));
    return mix(linen, col * (0.85 + 0.25 * (1.0 - abs(f.x + f.y))), thread);
  }
  if (style < 13.5) { // low-poly
    float c = 26.0;
    float2 q = (p + (float2(vnoise(p * 0.03), vnoise(p * 0.03 + 5.0)) - 0.5) * 14.0) / c;
    float2 g = floor(q);
    float2 f = fract(q);
    float up = step(f.x + f.y, 1.0);
    float2 cen = (g + mix(float2(0.667), float2(0.333), up)) * c;
    float3 col = sat(blur(cen, 7.0), 1.1) * mix(0.95, 1.03, up);
    float ed = min(min(min(f.x, f.y), min(1.0 - f.x, 1.0 - f.y)), abs(f.x + f.y - 1.0) * 0.7071);
    return mix(col * 0.9, col, smoothstep(0.0, 0.03, ed));
  }
  if (style < 14.5) { // linocut print
    float t = tone(p);
    float stripe = sin(p.y * 1.1 + fbm(p * 0.04) * 8.0) * 0.5 + 0.5;
    float carve = t + (stripe - 0.5) * 0.22 + (vnoise(p * 0.3) - 0.5) * 0.08;
    float3 c = mix(float3(0.95, 0.92, 0.84), float3(0.11, 0.13, 0.25), 1.0 - smoothstep(0.44, 0.47, carve));
    float mid = smoothstep(0.47, 0.5, carve) * (1.0 - smoothstep(0.56, 0.6, carve)) * step(0.5, stripe);
    return mix(c, float3(0.85, 0.45, 0.2), mid * 0.9) * (0.96 + 0.04 * hash(p));
  }
  if (style < 15.5) { // risograph
    float3 c = blur(p, 1.0);
    float pk = halftone(p + float2(1.2, 0.6), 0.26, 4.0, clamp(1.1 - c.g * 1.05, 0.0, 1.0));
    float bl = halftone(p, 1.1, 4.0, clamp(1.0 - lum(c) * 1.1, 0.0, 1.0));
    float3 col = float3(0.97, 0.95, 0.91) * mix(float3(1.0), float3(1.0, 0.3, 0.62), pk * 0.9) * mix(float3(1.0), float3(0.2, 0.35, 0.75), bl * 0.85);
    return col * (0.95 + 0.05 * hash(floor(p * 0.7)));
  }
  if (style < 16.5) { // vintage poster
    float3 b = blur(p, 2.5);
    float3 q = bands(sat(b, 0.9), 4.0);
    float3 warm = mix(q * float3(1.04, 0.97, 0.86) + float3(0.04, 0.02, 0.0), paperc(p), 0.08);
    return clamp(warm * (0.96 + 0.04 * fbm(p * 0.5)), 0.0, 1.0);
  }
  if (style < 17.5) { // pop art
    float l = tone(p);
    float3 c = l < 0.3 ? float3(0.11, 0.12, 0.37) : l < 0.5 ? float3(0.91, 0.14, 0.5) : l < 0.7 ? float3(1.0, 0.54, 0.12) : float3(1.0, 0.91, 0.29);
    float2 cc = (floor(p / 4.0) + 0.5) * 4.0;
    float spot = 1.0 - smoothstep(1.0, 1.5, length(p - cc));
    if (l >= 0.3 && l < 0.7) c = mix(c, c * 0.75, spot);
    return c;
  }
  // night glow
  float gx = lum(tex(p + float2(1.5, 0.0))) - lum(tex(p - float2(1.5, 0.0)));
  float gy = lum(tex(p + float2(0.0, 1.5))) - lum(tex(p - float2(0.0, 1.5)));
  float e = clamp(length(float2(gx, gy)) * 3.5, 0.0, 1.0);
  float3 col = float3(0.05, 0.06, 0.16) + float3(0.02, 0.02, 0.05) * fbm(p * 0.02);
  col += float3(1.0, 0.52, 0.18) * smoothstep(0.15, 0.6, e) + float3(1.0, 0.9, 0.7) * smoothstep(0.55, 0.9, e) * 0.8;
  return col + tex(p) * 0.06;
}

half4 main(float2 p) {
  float2 q = p + (float2(fbm(p * 0.018), fbm(p * 0.018 + 9.1)) - 0.5) * 46.0;
  float d1 = 1e9;
  float d2 = 1e9;
  float on = 0.0;
  float isFresh = 0.0;
  float2 sd = float2(0.0);
  for (int i = 0; i < 31; i++) {
    float d = length(q - seeds[i]);
    if (d < d1) {
      d2 = d1;
      d1 = d;
      on = painted[i];
      isFresh = float(i) == fresh ? 1.0 : 0.0;
      sd = seeds[i];
    } else if (d < d2) {
      d2 = d;
    }
  }
  float wet = 0.0;
  if (isFresh > 0.5) {
    // Brush strokes, back and forth, from the top of the piece down.
    float2 l = q - sd;
    float row = floor((l.y + reach) / 13.0);
    float rows = ceil(2.0 * reach / 13.0);
    float xn = clamp((l.x + reach) / (2.0 * reach), 0.0, 1.0);
    float along = mod(row, 2.0) < 0.5 ? xn : 1.0 - xn;
    float t = (row + along) / rows + (vnoise(p * 0.35) - 0.5) * 0.03;
    on = smoothstep(t - 0.004, t + 0.004, prog);
    wet = on * (1.0 - smoothstep(0.0, 0.03, prog - t)) * step(prog, 0.999);
  }
  float3 sk = sketch(p);
  float3 col = sk;
  if (on > 0.001) col = mix(sk, styled(p), on);
  col *= 1.0 - wet * 0.25;
  if (hidden > 0.001) {
    float3 patchc = mix(paperc(p), sat(blur(sd, 16.0), 1.15), 0.8) * (1.0 - 0.12 * (1.0 - smoothstep(0.0, 6.0, d2 - d1)));
    float3 cover = on > 0.001 ? mix(paperc(p), patchc, on) : paperc(p);
    col = mix(col, cover, hidden);
  }
  float border = 1.0 - smoothstep(0.6, 2.2, d2 - d1);
  col = mix(col, col * 0.86, border * (1.0 - on) * 0.5);
  if (sheen >= 0.0) {
    float x = (p.x + p.y * 0.5) / (size.x + size.y * 0.5) - (sheen * 1.4 - 0.2);
    col += exp(-x * x * 90.0) * 0.22;
  }
  return half4(half3(clamp(col, 0.0, 1.0)), 1.0);
}
`
