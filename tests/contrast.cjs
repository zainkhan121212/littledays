const { chromium } = require('playwright'),
  http = require('http'),
  fs = require('fs'),
  path = require('path'),
  assert = require('node:assert/strict')
const root = path.resolve('dist-all')
const server = http.createServer((req, res) => {
  if (req.url === '/favicon.ico') {
    res.writeHead(204)
    res.end()
    return
  }
  const file = path.resolve(
    root,
    '.' + decodeURIComponent(req.url.split('?')[0] === '/' ? '/index.html' : req.url.split('?')[0]),
  )
  if (!file.startsWith(root + path.sep) || !fs.existsSync(file)) {
    console.log('Missing test asset', req.url)
    res.writeHead(404)
    res.end()
    return
  }
  res.setHeader(
    'Content-Type',
    {
      '.js': 'text/javascript',
      '.html': 'text/html',
      '.ttf': 'font/ttf',
      '.jpg': 'image/jpeg',
      '.wav': 'audio/wav',
    }[path.extname(file)] || 'application/octet-stream',
  )
  fs.createReadStream(file).pipe(res)
})
server.listen(0, '127.0.0.1', async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  const folder = '../review/redesign/' + (process.argv[2] || 'preview')
  fs.mkdirSync(folder, { recursive: true })
  try {
    for (const [name, hour] of [
      ['midday', 12],
      ['sunset', 19],
      ['stars', 23],
    ]) {
      const p = await browser.newPage({
        viewport: { width: 375, height: 812 },
        timezoneId: 'Asia/Karachi',
        reducedMotion: 'reduce',
      })
      p.setDefaultTimeout(6000)
      await p.clock.setFixedTime(new Date('2026-06-21T' + hour + ':00:00+05:00'))
      await p.goto('http://127.0.0.1:' + server.address().port)
      await p.getByText('Plant my first day', { exact: true }).click()
      await p.getByLabel('Back', { exact: true }).click()
      await p.waitForTimeout(1100)
      await p.screenshot({ path: folder + '/' + name + '.png' })
      const spots = await p.evaluate(() =>
        [...document.querySelectorAll('[dir=auto]')].flatMap((el) => {
          const { x, y, width, height } = el.getBoundingClientRect(),
            style = getComputedStyle(el)
          const s = el.textContent.trim()
          if (
            y < 0 ||
            y + height > 715 ||
            el.children.length ||
            !s ||
            !/^(Good |A quiet night|A clear |0 flowers|June |Mon$|Tue$|21|Save today|22$)/.test(s)
          )
            return []
          const rect = document.createRange()
          rect.selectNodeContents(el)
          const b = rect.getBoundingClientRect()
          if (!b.width) return []
          const color = style.color.match(/\d+/g).slice(0, 3).map(Number)
          el.style.visibility = 'hidden'
          return [{ s, x: b.x, y: b.y, w: b.width, h: b.height, color }]
        }),
      )
      const b = (await p.screenshot()).toString('base64')
      const results = await p.evaluate(
        async ({ b, spots }) => {
          const img = new Image()
          img.src = 'data:image/png;base64,' + b
          await img.decode()
          const canvas = document.createElement('canvas')
          canvas.width = 375
          canvas.height = 812
          const ctx = canvas.getContext('2d')
          ctx.drawImage(img, 0, 0)
          const lum = (c) =>
            c.reduce((a, v, i) => {
              let s = v / 255
              return (
                a +
                [0.2126, 0.7152, 0.0722][i] *
                  (s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4)
              )
            }, 0)
          return spots.map(({ s, x, y, w, h, color }) => {
            const l = lum(color)
            let ratios = []
            for (let row = 3; row < h - 3; row += 3)
              for (let col = 3; col < w - 3; col += 3) {
                const v = lum(Array.from(ctx.getImageData(x + col, y + row, 1, 1).data).slice(0, 3))
                ratios.push((Math.max(l, v) + 0.05) / (Math.min(l, v) + 0.05))
              }
            return [s, +Math.min(...ratios).toFixed(2)]
          })
        },
        { b, spots },
      )
      console.log(name, JSON.stringify(results))
      await p.close()
    }
  } finally {
    await browser.close()
    server.close()
  }
})
