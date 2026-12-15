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
      await p.screenshot({ path: 'test-output/smoke-' + n + '.png' })
    }
  try {
    await p.goto('http://127.0.0.1:' + server.address().port)
    await txt('Plant my first day').waitFor()
    await shot('launch')
    await click('Look around a sample month')
    await txt('9 flowers in December').waitFor()
    await shot('home')
    async function write(text, count) {
      await p.locator('textarea').fill(text)
      if (text.startsWith('Today')) await shot('entered')
      await click('Save memory')
      await p
        .getByText(new RegExp('^' + count + ' flowers? in '))
        .first()
        .waitFor()
      await shot(text.startsWith('Today') ? 'first-ten' : 'after-' + count)
      await label('Add a memory').waitFor()
    }
    await click('Save today’s memory')
    await shot('composer')
    await write('Today I took the long way home.', 10)
    await label('Add a memory').click()
    await write('Passed the bakery just as the bread came out.', 10)
    await shot('same-day')
    await label('3 December 2026, Add a memory').click()
    await write('Dad called while the kettle boiled.', 11)
    await label('Open monthly garden').click({ position: { x: 25, y: 27 } })
    await shot('garden')
    await label('Previous month').click()
    await shot('prior')
    await label('Next month').click()
    await click('A letter from your past')
    await shot('question')
    await p.locator('textarea').fill('I did. I sent the application last night.')
    await click('Save my reply')
    await shot('letter')
    await label('Back').click()
    await click('Books')
    await shot('books')
    await click('Read December 2026')
    await shot('cover')
    await label('Next page').click()
    await shot('page')
    await click('Preview & export PDF')
    await shot('print')
    await label('Back').click()
    await label('Back').click()
    await click('Weekly postcard')
    await shot('weekly')
    await label('Back').click()
    await click('Exit')
    await click('Plant my first day')
    await label('Back').click()
    await p
      .getByText(/^0 flowers in /)
      .first()
      .waitFor()
    await shot('empty')
    await click('Save today’s memory')
    await write('We walked home in the rain.', 1)
    await p.reload()
    await p
      .getByText(/^1 flower in /)
      .first()
      .waitFor()
    await shot('restart')
    await label('Explore').click()
    await click('Search')
    await label('Search your memories').fill('rain')
    await txt('We walked home in the rain.').waitFor()
    await shot('search')
    await label('Back').click()
    if (await label('Back').count()) await label('Back').click()
    await click('You')
    await click('Account and export')
    await shot('archive')
    await label('Back').click()
    await click('Books')
    const edition = async () => {
      await p
        .getByText(/^Read [A-Za-z]+ [0-9]{4}$/)
        .first()
        .click()
      await click('Preview & export PDF')
      await txt('Practice checkout').waitFor()
    }
    await edition()
    await click('Open PDF proof')
    await click('Try test checkout')
    await click('Simulate decline')
    await txt('Test payment declined. No charge. Try again.').waitFor()
    await click('Try test checkout')
    await click('Cancel test order')
    await txt('Test cancelled. No charge.').waitFor()
    await click('Try test checkout')
    await click('Simulate delay')
    await txt('Awaiting test approval').waitFor()
    await shot('pending')
    await p.reload()
    await click('Books')
    await edition()
    await click('Restore test order and export')
    await txt('Awaiting test approval').waitFor()
    await click('Approve test order')
    await txt('Test order approved').waitFor()
    await txt('Reopen saved PDF').waitFor()
    await shot('approved')
    await click('A4')
    await click('Restore test order and export')
    await txt('No test order for this edition and size.').waitFor()
    await click('A5')
    await click('Restore test order and export')
    await txt('Reopen saved PDF').waitFor()
    assert.deepEqual(errors, [])
    console.log('UI OK')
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
