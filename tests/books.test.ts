import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { sample, type Journal, type Memory } from '../src/journal.ts'
import { layout, printHtml, PLACEHOLDER } from '../src/layout.ts'
import { templates, withTemplate, paints, resolve, drawPage, type TemplateId } from '../src/templates.ts'
import { blocked, featuresOf, PRO, needs } from '../src/access.ts'
import { pack, unpack, allMedia } from '../src/archive.ts'

const key = '2026-12',
  today = '2026-12-15'
const photo = (n: number) => ({ file: 'sample:' + n, kind: 'photo' as const })
const long =
  'A long day. ' +
  'We walked along the canal and counted ducks, then sat under the old tree. '.repeat(30) +
  '\nآج ہم نے چائے پی اور بارش دیکھی۔ यह एक छोटा दिन था। 🌧️'

/** Fictional fixtures for each content shape. */
function fixture(kind: string): Journal {
  const j = sample()
  const month = j.entries.filter((e) => e.date.startsWith(key))
  const keep = (list: Memory[]) => {
    j.entries = [...j.entries.filter((e) => !e.date.startsWith(key)), ...list]
  }
  if (kind === 'text-only') keep(month.map((e) => ({ ...e, media: [] })))
  if (kind === 'one-photo') keep([{ ...month[0], media: [photo(0)] }])
  if (kind === 'multi-photo') keep(month.slice(0, 4).map((e, i) => ({ ...e, media: [photo(i), photo(i + 4)] })))
  if (kind === 'mixed-media')
    keep([
      { ...month[0], media: [photo(0)] },
      { ...month[1], media: [{ file: 'sample:9', kind: 'voice' }], text: '' },
      { ...month[2], media: [{ file: 'clip.mp4', kind: 'video' }] },
      { ...month[3], media: [] },
    ])
  if (kind === 'long-mixed-script') keep([{ ...month[0], text: long, title: 'Canal walk' }, month[1]])
  return j
}
const kinds = ['text-only', 'one-photo', 'multi-photo', 'mixed-media', 'long-mixed-script']
const images = (book: ReturnType<typeof layout>) => ({
  ...Object.fromEntries(book.items.map((e) => [e.id, 'img-' + e.id + '.jpg'])),
  upload: 'upload.jpg',
  meadow: 'meadow.jpg',
})
const plain = (html: string) =>
  html
    .replace(/<style>[\s\S]*?<\/style>/, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')

test('every template prints every content shape in A4 and A5 without losing or inventing words', () => {
  const summary: Record<string, string> = {}
  for (const t of templates)
    for (const kind of kinds) {
      const j = fixture(kind)
      j.designs[key] = withTemplate({ end: 'Thank you, December.' }, t.id)
      const book = layout(j, key, today)
      for (const size of ['A5', 'A4'] as const) {
        const html = printHtml(book, images(book), size, true)
        assert.equal(html.split('class="pg"').length - 1, book.book.pages.length, t.id + ' ' + kind)
        assert.ok(html.includes('size:' + size))
        assert.ok(html.includes('dir="auto"'))
        const text = plain(html)
        for (const e of book.items)
          for (const word of e.text.split(/\s+/).filter((w) => w.length > 3))
            assert.ok(text.includes(word), t.id + ' ' + kind + ' lost "' + word + '"')
        assert.ok(text.includes('Thank you, December.'))
        // Never invent a place: only places saved on entries may appear.
        if (!book.items.some((e) => e.place)) assert.ok(!/\bfrom [A-Z]/.test(text), t.id + ' invented a place')
        // A photo never comes from anywhere but the saved files.
        for (const src of html.match(/src="([^"]+)"/g) || [])
          assert.ok(/src="(img-.+\.jpg|upload\.jpg|meadow\.jpg)"/.test(src), src)
      }
      summary[t.id + '/' + kind] = book.book.pages
        .map((p) => (p.kind === 'body' ? p.slots.map((s) => (s.photo ? 'P' : s.cont ? 'c' : 'T')).join('') : p.kind[0]))
        .join(' ')
    }
  // Snapshot of the page rhythm of each template; refresh with UPDATE_SNAPSHOTS=1.
  const file = 'tests/books.snapshot.json'
  if (!fs.existsSync(file) || process.env.UPDATE_SNAPSHOTS) fs.writeFileSync(file, JSON.stringify(summary, null, 1))
  assert.deepEqual(summary, JSON.parse(fs.readFileSync(file, 'utf8')))
})

test('templates are visibly different: distinct page rhythm or composition', () => {
  const j = fixture('multi-photo')
  const prints = templates.map((t) => {
    j.designs[key] = withTemplate({}, t.id)
    const book = layout(j, key, today)
    return JSON.stringify(book.book.pages.slice(0, 2).map((p) => drawPage(book.book, p).map((b) => [b.t, Math.round(b.x), Math.round(b.y), Math.round(b.w)])))
  })
  assert.equal(new Set(prints).size, templates.length)
})

test('long text continues on overflow pages and keeps every character', () => {
  for (const t of templates) {
    const j = fixture('long-mixed-script')
    j.designs[key] = withTemplate({}, t.id)
    const book = layout(j, key, today)
    const parts = book.book.pages.flatMap((p) => (p.kind === 'body' ? p.slots.filter((s) => s.id === book.items[0].id) : []))
    assert.ok(parts.length > 1, t.id + ' should continue a long entry')
    assert.equal(parts.map((s) => s.text).join(' ').replace(/\s+/g, ' '), long.replace(/\s+/g, ' '))
    assert.ok(parts.slice(1).every((s) => s.cont && !s.photo))
  }
})

test('switching template keeps title, dedication, order, exclusions, cover and reflection', () => {
  const j = sample()
  const ids = j.entries.filter((e) => e.date.startsWith(key)).map((e) => e.id)
  const d = { title: 'Our December', note: 'For Ammi', order: [...ids].reverse(), omit: [ids[2]], end: 'Until next year.', cover: ids[0] }
  let next = d as ReturnType<typeof withTemplate>
  for (const t of templates) {
    next = withTemplate({ ...next, overrides: { paper: '#121316' } }, t.id)
    for (const k of ['title', 'note', 'order', 'omit', 'end', 'cover'] as const) assert.deepEqual(next[k], d[k])
    assert.equal(next.overrides, undefined)
    j.designs[key] = next
    const book = layout(j, key, today)
    assert.deepEqual(book.items.map((e) => e.id), d.order.filter((x) => x !== ids[2]))
    assert.equal(book.title, 'Our December')
  }
})

test('original styles keep rendering exactly as before and a month never changes the year', () => {
  const j = sample()
  for (const style of Object.keys(paints)) {
    j.designs[key] = { style, font: 'Kalam' }
    const book = layout(j, key, today)
    assert.equal(book.template, 'classic')
    assert.deepEqual(book.colors, paints[style])
    assert.equal(book.font, 'Kalam')
  }
  j.designs[key] = withTemplate({}, 'dark')
  assert.equal(layout(j, '2026', today).template, 'classic')
  assert.equal(j.prefs.style, sample().prefs.style)
  assert.equal(resolve({}, 'Cinematic').ink, paints.Cinematic[1])
})

test('archive round trip keeps template, overrides, crop and uploaded cover', () => {
  const j = sample()
  j.designs[key] = {
    v: 2,
    template: 'postcards',
    overrides: { title: 'Kalam', bodyScale: 1.1, paper: '#fbf7ea' },
    coverCrop: { x: 0.3, y: 0.2, zoom: 1.4, fit: 'fill', title: 'bottom' },
    coverPhoto: { file: 'front.jpg', kind: 'photo' },
  }
  const restored = unpack(pack(j, (file) => Buffer.from(file)), (name) => 'copy-' + name)
  const d = restored.designs[key]
  assert.equal(d.template, 'postcards')
  assert.deepEqual(d.coverCrop, j.designs[key].coverCrop)
  assert.deepEqual(d.overrides, j.designs[key].overrides)
  assert.equal(d.coverPhoto?.file, 'copy-front.jpg')
  assert.ok(allMedia(restored).some((m) => m.file === 'copy-front.jpg'))
  // The upload is a cover, never a memory, a day or a flower.
  assert.deepEqual(layout(restored, key, today).days, layout(sample(), key, today).days)
  const html = printHtml(layout(restored, key, today), { upload: 'u.jpg' }, 'A5')
  assert.ok(html.includes('object-position:30% 20%'))
  assert.ok(html.includes('scale(1.4)'))
  const bad = sample()
  bad.designs[key] = { template: 7 as unknown as string }
  assert.throws(() => unpack(pack(bad, (f) => Buffer.from(f)), (n) => n), /Invalid design/)
})

test('free people can preview a Pro template but not apply it; saved paid designs stay', () => {
  assert.equal(needs('template:meadow'), null)
  assert.equal(needs('template:margin'), null)
  assert.equal(needs('template:classic'), null)
  assert.equal(needs('template:dark'), PRO)
  const draft = withTemplate({ title: 'Mine' }, 'magazine')
  assert.deepEqual(blocked(draft, {}, []), ['template:magazine'])
  assert.deepEqual(blocked(draft, {}, [PRO]), [])
  assert.deepEqual(blocked(withTemplate({}, 'meadow'), {}, []), [])
  // Offline or expired: a design they already applied keeps working and stays editable.
  assert.deepEqual(blocked({ ...draft, title: 'Edited' }, draft, []), [])
  assert.deepEqual(blocked({ ...draft, overrides: { bodyScale: 1.2 } }, draft, []), ['layout:size'])
  assert.ok(featuresOf({ coverPhoto: { file: 'a.jpg', kind: 'photo' } }).includes('cover:upload'))
  assert.equal(needs('cover:upload'), null)
  // Preview still renders the locked template on the person's own book.
  const j = sample()
  j.designs[key] = draft
  assert.equal(layout(j, key, today).template, 'magazine')
})

test('a hidden or excluded cover falls back to the garden, visibly', () => {
  const j = sample()
  const first = j.entries.find((e) => e.date.startsWith(key))!
  j.designs[key] = withTemplate({ cover: first.id, omit: [first.id] }, 'magazine')
  const book = layout(j, key, today)
  assert.equal(book.coverMissing, true)
  assert.equal(book.book.hero, 'meadow')
  assert.equal(book.cover, undefined)
  const html = printHtml(book, { meadow: 'm.jpg' })
  assert.ok(html.includes('src="m.jpg"'))
})

test('a missing photo stays a labelled frame in every template', () => {
  for (const t of templates) {
    const j = sample()
    j.designs[key] = withTemplate({ garden: true }, t.id as TemplateId)
    const book = layout(j, key, today)
    const html = printHtml(book, { [book.items[0].id]: PLACEHOLDER, meadow: 'm.jpg' }, 'A5', true)
    assert.ok(html.includes('Photo unavailable'), t.id)
    assert.ok(!html.includes('src="' + PLACEHOLDER))
  }
})
