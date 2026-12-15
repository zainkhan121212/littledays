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
  const p = await browser.newPage({
    viewport: { width: 375, height: 812 },
    geolocation: { latitude: 31.556781, longitude: 74.343261 },
    permissions: ['geolocation'],
    reducedMotion: 'reduce',
  })
  p.setDefaultTimeout(5800)
  const errors = [],
    requests = []
  p.on('pageerror', (err) => {
    console.error(err.message)
    errors.push(err.message)
  })
  p.on('dialog', (d) => {
    console.log('dialog', d.message())
    d.accept()
  })
  await p.route('https://*.open-meteo.com/**', (route) => {
    requests.push(route.request().url())
    return route.fulfill({
      json: { current: { weather_code: 61, temperature_2m: 13.6, is_day: 1 } },
      headers: { 'Access-Control-Allow-Origin': '*' },
    })
  })
  const label = (t) => p.getByLabel(t, { exact: true }).last(),
    txt = (t) => p.getByText(t, { exact: true }).last(),
    wait = (n) => p.waitForTimeout(n),
    click = async (t) => {
      await txt(t).click()
      await wait(500)
    },
    tap = async (t) => {
      await label(t).click()
      await wait(470)
    },
    shot = async (n) => p.screenshot({ path: folder + '/' + n + '.png' })
  try {
    await p.goto('http://127.0.0.1:' + server.address().port)
    await click('Plant my first day')
    await label('Back').click()
    assert.equal(requests.length, 0)
    await click('Use my location')
    await wait(1400)
    assert.equal(requests.length, 1)
    assert.ok(requests[0].includes('latitude=31.56&longitude=74.34&current='))
    await tap('Add a memory')
    await p.locator('textarea').fill('بارش کی شام · A rainy evening')
    await click('More details')
    await label('Song').fill('یادیں & rain')
    await label('Artist').fill('A + B')
    await click('Save memory')
    await wait(840)
    await p
      .getByText(/^1 flower in /)
      .first()
      .waitFor()
    await p
      .getByLabel(/, 1 memory$/)
      .first()
      .click()
    await wait(570)
    await txt('Weather data by Open-Meteo.com').waitFor()
    await txt('Listen on Spotify').waitFor()
    await shot('weather-auto')
    await tap('Edit')
    await tap('Snowy')
    await click('Save changes')
    await txt('(you chose this)').waitFor()
    await shot('weather-manual')
    await p.reload()
    await p
      .getByLabel(/, 1 memory$/)
      .first()
      .click()
    await wait(580)
    await txt('(you chose this)').waitFor()
    await txt('یادیں & rain · A + B').waitFor()
    await tap('Back')
    await click('You')
    await click('Feel')
    await tap('Local weather')
    assert.equal(requests.length, 1)
    await tap('Back')
    await click('Appearance')
    await click('Dark')
    await tap('Back')
    await click('Home')
    await shot('night')
    await tap('Add a memory')
    await tap('Choose date')
    await tap('Earlier year')
    await shot('date-picker')
    await tap('Back')
    await p.emulateMedia({ reducedMotion: 'no-preference' })
    await wait(300)
    const a = await label('Home').boundingBox(),
      b = await label('Books').boundingBox()
    await p.mouse.move(a.x + a.width / 2, a.y + 24)
    await p.mouse.down()
    await p.mouse.move(b.x + b.width / 2, b.y + 24, { steps: 22 })
    await p.mouse.up()
    await wait(550)
    await txt('Your bookshelf').waitFor()
    await click('Home')
    await p.evaluate(() => {
      const nodes = [...document.querySelectorAll('[dir="auto"],input,textarea')]
      const sizes = nodes.map((el) => parseFloat(getComputedStyle(el).fontSize))
      nodes.forEach((el, i) => {
        el.style.fontSize = sizes[i] * 1.3 + 'px'
        el.style.lineHeight = '1.3'
      })
    })
    await shot('text-stress')
    assert.deepEqual(errors, [])
    console.log(
      'Matched weather consent, request rounding, one call, cached auto weather, user override across reload, Urdu song, night, picker and dock drag.',
    )
  } catch (e) {
    console.log(e.message.slice(0, 380), (await p.locator('body').innerText()).slice(0, 285))
    await shot('motion-error')
    process.exitCode = 1
  } finally {
    await browser.close()
    server.close()
  }
})
