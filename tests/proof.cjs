const { chromium } = require('playwright'),
  { pathToFileURL } = require('url')
;(async () => {
  const b = await chromium.launch({ channel: 'chrome', headless: true })
  try {
    const p = await b.newPage()
    for (const period of ['2026-12', '2025']) {
      await p.goto(pathToFileURL('test-output/' + period + '.html').href)
      await p.pdf({
        path: 'test-output/' + period + '.pdf',
        printBackground: true,
        preferCSSPageSize: true,
      })
    }
    await p.goto(pathToFileURL('test-output/LittleDays.mp4').href)
    console.log(
      'Independent movie player',
      await p.evaluate(async () => {
        const v = document.querySelector('video')
        v.muted = true
        await v.play()
        await new Promise((r) => (v.ontimeupdate = r))
        return [v.videoWidth, v.videoHeight, v.duration, v.currentTime]
      }),
    )
  } finally {
    await b.close()
  }
})()
