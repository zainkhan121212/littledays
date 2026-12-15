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
  const p = await browser.newPage({ viewport: { width: 375, height: 812 } })
  p.setDefaultTimeout(6000)
  const errors = []
  p.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e.message.slice(0, 140))
  })
  p.on('dialog', (d) => d.accept())
  const label = (t) => p.getByLabel(t, { exact: true }).last(),
    txt = (t) => p.getByText(t, { exact: true }).last(),
    wait = (n) => p.waitForTimeout(n),
    click = async (t) => {
      await txt(t).click()
      await wait(600)
    },
    tap = async (t) => {
      await label(t).click()
      await wait(580)
    },
    shot = async (n) => p.screenshot({ path: folder + '/' + n + '.png' })
  try {
    await p.goto('http://127.0.0.1:' + server.address().port)
    await tap('Skip introduction')
    await click('Look around a sample month')
    await tap('7 December 2026, 1 memory')
    await shot('rain')
    await tap('View photo 1 full screen')
    await tap('Zoom in')
    await shot('zoom')
    await tap('Close photo')
    await tap('Back')
    await tap('Open monthly garden')
    await tap('Add a memory for 3 December 2026')
    await p.locator('textarea').fill('Just a little light on my desk.')
    await click('More details')
    await label('Title').fill('Winter light')
    await label('Song').fill('Afternoon')
    await label('Artist').fill('Guest')
    await click('Save memory')
    await txt('10 flowers in December').waitFor()
    await tap('Garden')
    await click('Open your December book')
    await txt('Afternoon · Guest').waitFor()
    await txt('Dec playlist').scrollIntoViewIfNeeded()
    await shot('playlist')
    await click('Customise')
    await label('Book title').fill('Winter on paper')
    await txt('Apply and read').click()
    await wait(750)
    await shot('ceremony')
    await wait(1470)
    await txt('Winter on paper').waitFor()
    await tap('Next page')
    await shot('reader')
    await tap('Previous page')
    await tap('Back')
    await tap('Home')
    await tap('2 December 2026, 1 memory')
    await tap('Play voice')
    await shot('voice')
    await wait(400)
    assert.deepEqual(errors, [])
    console.log(
      'Intro skip, rain, zoom, garden bud, backfill, song, playlist, custom cover, page turns and voice controls passed.',
    )
  } catch (e) {
    console.log(e.message.slice(0, 350), (await p.locator('body').innerText()).slice(0, 310))
    await shot('keepsakes-error')
    process.exitCode = 1
  } finally {
    await browser.close()
    server.close()
  }
})
