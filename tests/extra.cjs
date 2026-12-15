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
      await p.screenshot({ path: 'test-output/extra-' + n + '.png' })
    }
  try {
    await p.goto('http://127.0.0.1:' + server.address().port)
    await txt('Plant my first day').waitFor()
    await shot('launch')
    await click('Look around a sample month')
    await txt('9 flowers in December').waitFor()
    await click('You')
    await click('Family letters')
    await label('Nickname').fill('Birdie')
    await label('Birth date: not chosen').click()
    for (let i = 0; i < 2; i++) await label('Earlier year').click()
    for (let i = 0; i < 10; i++) await label('Earlier month').click()
    await label('Choose 29 February 2024').click()
    await click('Create private profile')
    await txt('Write for age 18 · 28 February 2042').waitFor()
    await shot('family')
    await click('Write for age 18 · 28 February 2042')
    await label('Open on: 28 February 2042').waitFor()
    await label('Back').click()
    await label('Back').click()
    await click('Writing tools')
    await p
      .getByText(/The mountains/)
      .first()
      .click()
    await click('Title')
    await label('Review suggestion').fill('Snow on the road')
    await click('Apply to memory')
    await click('Undo suggestion')
    await label('Back').click()
    await click('Exit')
    await click('Plant my first day')
    await label('Back').click()
    await click('Books')
    await click('Make a book from photos')
    const chooser = p.waitForEvent('filechooser')
    await click('Choose photos')
    await (
      await chooser
    ).setFiles(Array.from({ length: 12 }, (_, i) => 'assets/' + (i % 9) + '.jpg'))
    await txt('Photo 12').waitFor({ timeout: 10000 })
    const dup = p.getByText('Duplicate · keep both', { exact: true })
    assert.equal(await dup.count(), 3)
    for (let i = 0; i < 3; i++) await dup.nth(i).click()
    await click('Preview book')
    await txt('Your draft book · 12 pages').waitFor()
    await click('Add to my journal')
    await txt('Undated drafts').waitFor()
    await click('Home')
    await p
      .getByText(/^0 flowers in /)
      .first()
      .waitFor()
    await p.reload()
    await p
      .getByText(/^0 flowers in /)
      .first()
      .waitFor()
    assert.deepEqual(errors, [])
    console.log('Family, writing, twelve-photo import and drafts OK')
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
