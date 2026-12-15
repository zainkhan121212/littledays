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
  const { execFileSync } = require('child_process')
  const ffmpeg = require('../backend/node_modules/@ffmpeg-installer/ffmpeg').path
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  })
  p.setDefaultTimeout(7000)
  const capture = await p.context().newCDPSession(p),
    frames = []
  p.on('pageerror', (e) => console.log('Page error', e.message.slice(0, 160)))
  capture.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
    capture.send('Page.screencastFrameAck', { sessionId }).catch(() => {})
    frames.push([metadata.timestamp, Buffer.from(data, 'base64')])
  })
  const wait = (n) => p.waitForTimeout(n),
    by = (t) => p.getByLabel(t, { exact: true }).last(),
    txt = (t) => p.getByText(t, { exact: true }).last(),
    tap = async (t) => {
      await by(t).tap()
      await wait(850)
    }
  try {
    await capture.send('Page.startScreencast', {
      format: 'jpeg',
      quality: 94,
      maxWidth: 780,
      maxHeight: 1688,
      everyNthFrame: 1,
    })
    await p.goto('http://127.0.0.1:' + server.address().port)
    await by('Skip introduction').waitFor()
    await wait(1280)
    await p.screenshot({ path: folder + '/opening.png' })
    await wait(1200)
    await txt('Look around a sample month').tap()
    await wait(1450)
    await tap('Garden')
    await wait(950)
    await tap('Explore')
    await tap('Back')
    await tap('Books')
    await tap('Home')
    await tap('1 December 2026, 1 memory')
    await wait(770)
    await tap('Back')
    await tap('15 December 2026, Write a letter')
    await wait(570)
    await tap('Back')
    await tap('Add a memory')
    await p.locator('textarea').pressSequentially('A little rain on the walk home.', { delay: 38 })
    await txt('Calm').tap()
    await by('Rainy').tap()
    await wait(450)
    await txt('Save memory').evaluate((el) =>
      el.scrollIntoView({ behavior: 'smooth', block: 'center' }),
    )
    await wait(720)
    await txt('Save memory').tap()
    await wait(1100)
    await p.screenshot({ path: folder + '/saved.png' })
    await wait(1900)
    await by('14 December 2026, 1 memory').waitFor()
    await capture.send('Page.stopScreencast')
    const dir = fs.mkdtempSync(path.resolve('../tools/record-'))
    let list = ''
    for (let i = 0; i < frames.length; i++) {
      const [t, b] = frames[i],
        file = i + '.jpg'
      fs.writeFileSync(path.join(dir, file), b)
      list +=
        "file '" +
        file +
        "'\nduration " +
        (frames[i + 1] ? Math.max(0.001, frames[i + 1][0] - t) : 0.4) +
        '\n'
    }
    fs.writeFileSync(path.join(dir, 'frames.txt'), list)
    const out = path.resolve(folder, 'LittleDays-walkthrough.mp4')
    execFileSync(
      ffmpeg,
      [
        '-loglevel',
        'error',
        '-y',
        '-f',
        'concat',
        '-safe',
        '0',
        '-i',
        'frames.txt',
        '-vf',
        'fps=30,scale=780:1688:flags=lanczos,setsar=1',
        '-an',
        '-c:v',
        'libx264',
        '-preset',
        'veryfast',
        '-crf',
        '17',
        '-pix_fmt',
        'yuv420p',
        '-movflags',
        '+faststart',
        out,
      ],
      { cwd: dir },
    )
    console.log(
      frames.length,
      'frames over',
      frames.at(-1)[0] - frames[0][0],
      'seconds',
      fs.statSync(out).size,
    )
  } catch (e) {
    console.error(e.message.slice(0, 480), (await p.locator('body').innerText()).slice(0, 290))
    process.exitCode = 1
  } finally {
    await browser.close()
    server.close()
  }
})
