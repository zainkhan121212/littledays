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
    for (const [width, height] of [
      [375, 812],
      [1280, 800],
    ]) {
      const p = await browser.newPage({
        viewport: { width, height },
        reducedMotion: 'no-preference',
      })
      p.setDefaultTimeout(15000)
      const errors = []
      p.on('pageerror', (e) => {
        errors.push(e.message)
        console.error('Fault', e.message.slice(0, 200))
      })
      p.on('console', (m) => {
        if (m.type() === 'error') console.log('console', m.text().slice(0, 115))
      })
      p.on('dialog', (d) => d.accept())
      const text = (t) => p.getByText(t, { exact: true }).last(),
        label = (t) => p.getByLabel(t, { exact: true }).last(),
        click = async (t) => {
          await text(t).click()
          await p.waitForTimeout(530)
        },
        tap = async (t) => {
          await label(t).click({
            position: t === 'Open monthly garden' ? { x: 18, y: 22 } : undefined,
          })
          await p.waitForTimeout(570)
        },
        shot = async (n) => {
          await p.waitForTimeout(230)
          await p.screenshot({ path: folder + '/' + width + '-' + n + '.png' })
        }
      try {
        await p.goto('http://127.0.0.1:' + server.address().port)
        await click('Look around a sample month')
        await shot('home')
        await tap('Add a memory')
        await shot('composer')
        await tap('Back')
        await tap('1 December 2026, 1 memory')
        await shot('day')
        await tap('Back')
        await tap('Open monthly garden')
        await shot('garden')
        await tap('Home')
        await click('You')
        await shot('settings')
        await click('Feel')
        await shot('feel')
        assert.deepEqual(errors, [])
        console.log('Passed', width)
      } catch (err) {
        console.log(String(err).slice(0, 360), (await p.locator('body').innerText()).slice(0, 270))
        await shot('failed')
        process.exitCode = 1
        break
      } finally {
        await p.close()
      }
    }
  } finally {
    await browser.close()
    server.close()
  }
})
