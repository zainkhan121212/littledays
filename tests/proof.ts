import fs from 'node:fs'
import { sample } from '../src/journal'
import { layout, printHtml } from '../src/layout'
fs.mkdirSync('test-output', { recursive: true })
const b = sample()
for (const period of ['2026-12', '2025']) {
  const book = layout(b, period, '2026-12-14')
  const asset = (name: string) =>
    'data:image/jpeg;base64,' + fs.readFileSync('assets/' + name + '.jpg', 'base64')
  const files = Object.fromEntries(book.items.map((e) => [e.id, asset(e.media[0].file.slice(-1))]))
  fs.writeFileSync(
    'test-output/' + period + '.html',
    printHtml(book, { ...files, meadow: asset('meadow') }),
  )
}
