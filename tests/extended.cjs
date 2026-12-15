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
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: 'reduce',
  })
  p.setDefaultTimeout(15000)
  const errors = []
  p.on('pageerror', (e) => {
    console.log('ERROR', e.message, e.stack?.slice(0, 500))
    errors.push(e.message)
  })
  p.on('console', (m) => {
    if (m.type() === 'error') console.log('CONSOLE', m.text().slice(0, 200))
  })
  p.on('dialog', async (d) => {
    console.log('dialog', d.message())
    await d.accept()
  })
  const txt = (t) => p.getByText(t, { exact: true }).first(),
    click = (t) => txt(t).click(),
    label = (t) => p.getByLabel(t, { exact: true }).first(),
    shot = async (n) => {
      await p.waitForTimeout(400)
      await p.screenshot({ path: 'test-output/extended-' + n + '.png' })
    }
  try {
    await p.goto('http://127.0.0.1:' + server.address().port)
    await txt('Plant my first day').waitFor()
    await shot('launch')
    await click('Look around a sample month')
    await txt('9 flowers in December').waitFor()
    await shot('home')
    await label('Explore').click()
    await click('Places')
    await shot('map')
    await label('Back').click()
    await click('Mood history')
    await shot('moods')
    await label('Back').click()
    await click('Time capsules')
    await click('Write a letter')
    await p.locator('textarea').fill('Did I finish that book?')
    await click('One month')
    await click('Seal letter')
    await shot('pending')
    await label('Back').click()
    if (await label('Back').count()) await label('Back').click()
    await click('You')
    await click('Appearance')
    await click('Dark')
    await label('Back').click()
    await click('Home')
    await shot('dark')
    await p.setViewportSize({ width: 320, height: 640 })
    await shot('small')
    await click('Save today’s memory')
    await p.locator('textarea').fill('hidden')
    await click('Save memory')
    await label('Add a memory').waitFor()
    await label('14 December 2026, 1 memory').click()
    await label('Delete').click()
    await click('Undo deletion')
    await label('Back').click()
    await txt('10 flowers in December').waitFor()
    await click('Books')
    await click('Memory film')
    await label('Play').click()
    await shot('film')
    await label('Pause').click()
    await label('Back').click()
    await click('Weekly postcard')
    await shot('card')
    await label('Back').click()
    await click('Read December 2026')
    await click('Customise')
    await label('Book title').fill('Our December')
    await click('Apply and read')
    await txt('Our December').waitFor()
    await shot('custom')
    await label('Back').click()
    await click('Exit')
    await click('Plant my first day')
    await label('Back').click()
    await p
      .getByText(/^0 flowers in /)
      .first()
      .waitFor()
    await p.setViewportSize({ width: 430, height: 932 })
    await click('Books')
    await click('Make a book from photos')
    const chooser = p.waitForEvent('filechooser')
    await click('Choose photos')
    await (await chooser).setFiles('assets/2.jpg')
    await txt('Photo 1').waitFor()
    await click('Today')
    await label('Caption').fill('Off to sea')
    await click('Preview book')
    await shot('import')
    await click('Add to my journal')
    await p
      .getByLabel(/, 1 memory$/)
      .first()
      .click()
    await txt('Off to sea').waitFor()
    assert.deepEqual(errors, [])
    console.log('extended UI OK')
  } catch (e) {
    console.log(String(e).slice(0, 500))
    console.log((await p.locator('body').innerText()).slice(0, 800))
    await shot('error')
    process.exitCode = 1
  } finally {
    await browser.close()
    server.close()
  }
})
