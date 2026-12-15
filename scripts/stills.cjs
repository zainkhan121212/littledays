// Rasterize our vector landscape offline. No SVG trees on the phone's render path.
const { paintScene } = require('./paint.ts'),
  { chromium } = require('playwright'),
  fs = require('fs')
const kinds = {
  hero_day_summer: ['summer', 'day'],
  sunset_summer: ['summer', 'sunset'],
  rain_evening: ['summer', 'sunset', 'rain'],
  night_stars: ['summer', 'night'],
  autumn_golden: ['autumn', 'day'],
  winter_misty: ['winter', 'day', 'mist'],
}
;(async () => {
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    const page = await browser.newPage()
    for (const [name, [season, phase, weather = 'clear']] of Object.entries(kinds)) {
      const width = 412,
        s = paintScene({ moment: { season, phase, weather, hour: 12 }, width }),
        layers = []
      function add(svg, x = 0, y = 0, w = width, h = 500, alpha = 1) {
        if (svg) layers.push({ svg, x, y, w, h, alpha })
      }
      add(s.sky)
      const g = s.glow
      add(g.svg, g.cx - g.r, g.cy - g.r, 2 * g.r, 2 * g.r, g.opacity)
      s.clouds.forEach((c) => add(c.svg, width * c.x - c.w / 2, c.y, c.w, c.h, c.opacity))
      add(s.back)
      add(s.mist, 0, 0, width * 2)
      const t = s.tree
      add(t.svg, t.x, t.y, t.w, t.h)
      add(s.front)
      const data = await page.evaluate(
        async ({ layers, width }) => {
          const canvas = document.createElement('canvas')
          canvas.width = 1080
          canvas.height = 1310
          const c = canvas.getContext('2d')
          c.scale(1080 / width, 1310 / 500)
          for (const { svg, x, y, w, h, alpha } of layers) {
            const img = new Image()
            img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
            await img.decode()
            c.globalAlpha = alpha
            c.drawImage(img, x, y, w, h)
          }
          let seed = 9
          const grain = c.getImageData(0, 0, 1080, 1310)
          for (let i = 0; i < grain.data.length; i += 4) {
            seed = (seed * 16807) % 2147483647
            const n = (seed / 2147483647 - 0.5) * 12
            for (let j = 0; j < 3; j++) grain.data[i + j] += n
          }
          c.putImageData(grain, 0, 0)
          return canvas.toDataURL('image/webp', 0.92).split(',')[1]
        },
        { layers, width },
      )
      fs.writeFileSync('assets/scenes/' + name + '.webp', Buffer.from(data, 'base64'))
      console.log(name, s.base)
    }
  } finally {
    await browser.close()
  }
})()
