import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { bookData, page, wxOf, SCENE_OF } from '../src/webbook/book'
import { sample, fresh, empty } from '../src/journal'
import gen from '../src/webbook/template.gen'

test('the bundled template matches template.html', () => {
  assert.equal(gen, readFileSync('src/webbook/template.html', 'utf8'))
})
test('weather maps to a page look', () => {
  assert.equal(wxOf({ weatherKind: 'rain', dayPhase: 'night' }), 'rain')
  assert.equal(wxOf({ weatherKind: 'clear', dayPhase: 'night' }), 'night')
  assert.equal(wxOf({ weatherKind: 'clear', dayPhase: 'sunset' }), 'sunset')
  assert.equal(wxOf({ weatherKind: 'cloudy', dayPhase: 'day' }), 'cloudy')
  assert.equal(wxOf({ weather: 'Light drizzle' }), 'rain')
  assert.equal(wxOf({}), undefined)
})
test('one page per kept day, with every kind of media', () => {
  const j = sample()
  const m = j.entries[0].date.slice(0, 7)
  const { book, needs } = bookData(j, m, '2026-12-31')
  const dates = [...new Set(j.entries.filter((e) => e.date.startsWith(m)).map((e) => e.date))].sort()
  assert.deepEqual(book.days.map((d) => d.date), dates)
  const chai = book.days.find((d) => d.voices.length)!
  assert.ok(chai.song?.link.startsWith('https://music.youtube.com/search?q='))
  for (const d of book.days) assert.ok(needs.some((n) => n.kind === 'scene' && n.key === SCENE_OF[d.wx]))
  assert.ok(needs.some((n) => n.kind === 'voice'))
})
test('hidden and sensitive days stay out of the book', () => {
  let j = empty()
  const a = fresh('2026-12-02', 'kept'), b = { ...fresh('2026-12-03', 'secret'), hidden: true }, c = fresh('2026-12-04', 'private')
  j = { ...j, entries: [a, b, c], sensitive: ['2026-12-04'] }
  const { book } = bookData(j, '2026-12', '2026-12-31')
  assert.deepEqual(book.days.map((d) => d.text), ['kept'])
})
test('videos can be left out to keep the file small', () => {
  let j = empty()
  j = { ...j, entries: [{ ...fresh('2026-12-02', 'x'), media: [{ file: 'a-b.mp4', kind: 'video' }] }] }
  const withVideo = bookData(j, '2026-12', '2026-12-31')
  // scene + clip + its cover picture
  assert.equal(withVideo.needs.length, 3)
  assert.ok(withVideo.needs.some((n) => n.kind === 'poster' && n.key === withVideo.book.days[0].videos[0].poster))
  const without = bookData(j, '2026-12', '2026-12-31', { videos: false })
  assert.equal(without.book.days[0].videos.length, 0)
  assert.equal(without.needs.length, 1)
})
test('text cannot break out of the page', () => {
  let j = empty()
  j = { ...j, entries: [fresh('2026-12-02', '</script><script>alert(1)</script>')] }
  const html = page(bookData(j, '2026-12', '2026-12-31', { title: '<b>x</b>' }).book)
  assert.ok(!html.includes('</script><script>alert'))
  assert.ok(html.includes('<title>&lt;b&gt;x&lt;/b&gt;</title>'))
  assert.equal((html.match(/<\/script>/g) || []).length, 2)
})
test('one Pro plan: new looks, web book and film need Pro; the garden and reading stay free', async () => {
  const { needs, allowed, PRO } = await import('../src/access.ts')
  for (const f of ['theme:vine', 'theme:tulips', 'theme:fireflies', 'look:picture', 'webbook', 'film'])
    assert.equal(needs(f), PRO, f)
  for (const f of ['theme:garden', 'reader', 'archive', 'proof']) assert.equal(needs(f), null, f)
  assert.ok(allowed('webbook', [PRO]))
  assert.ok(!allowed('webbook', []))
})
