// Isolated on-device PDF fixture. Built only with -PldProofQA into the separate
// package app.littledays.journal.proofqa. Fictional data only; it never opens the
// owner's journal, never shares and never calls billing.
import React from 'react'
import { registerRootComponent } from 'expo'
import { Text, ScrollView, Image } from 'react-native'
import { Asset } from 'expo-asset'
import { File } from 'expo-file-system'
import { requireNativeModule } from 'expo-modules-core'
import { landscape } from '../src/assets'
import { layout } from '../src/layout'
import { sample, fresh, pad } from '../src/journal'
import { localUri, retain } from '../src/store'
import { makePDF } from '../src/output'

const clean = (e) =>
  String(e && e.message)
    .replace(/\/[^\s'"]+/g, '<path>')
    .slice(0, 120)

function Check() {
  const [result, write] = React.useState('Fictional data only')
  const [shots, keepShot] = React.useState([])
  React.useEffect(() => {
    const report = (v) => {
      write((old) => old + '\n' + v)
      console.log('BOOK_QA ' + v)
    }
    ;(async () => {
      const module = requireNativeModule('LittleFilm')
      // 2.2.1 behaviour: read the bundled meadow through expo-asset's localUri.
      try {
        const a = Asset.fromModule(landscape)
        report('legacy uri class ' + (/^[a-z0-9_]+$/i.test(a.uri) ? 'bare-name' : a.uri.split(':')[0]))
        const old = new File((await a.downloadAsync()).localUri).base64Sync()
        report('legacy read ok ' + old.length)
      } catch (e) {
        report('legacy read failed: ' + clean(e))
      }
      // An imported phone photo, copied the way the composer copies it.
      const imported = await retain(await localUri('sample:3'), 'photo')
      const kept = new File(await localUri(imported.file))
      report('retain exists ' + kept.exists + ' size>0 ' + (kept.size > 0) + ' hash ' + !!imported.hash)
      const cover = await retain(await localUri('sample:5'), 'photo')

      const cases = [
        ['text', 'A5'],
        ['text', 'A4'],
        ['sample', 'A5'],
        ['sample', 'A4'],
        ['photo', 'A5'],
        ['upload', 'A4'],
        ['voice', 'A5'],
        ['long', 'A4'],
        ['missing', 'A5'],
        ['placeholder', 'A5'],
        ['final-missing', 'A5'],
        ['month', 'A4'],
      ]
      for (const [mode, size] of cases) {
        let step = 'prepare'
        const lines = []
        try {
          const j = sample()
          j.entries = j.entries.filter((e) => e.date.startsWith('2026-12'))
          if (!['sample', 'month'].includes(mode)) j.entries = j.entries.slice(0, 2)
          if (mode === 'text') j.entries.forEach((e) => (e.media = []))
          if (mode === 'photo') {
            j.entries[0].media = [imported]
            j.designs['2026-12'] = { cover: j.entries[0].id }
          }
          if (mode === 'upload') j.designs['2026-12'] = { coverPhoto: cover }
          if (mode === 'voice') j.entries.forEach((e) => (e.media = [{ file: 'sample:9', kind: 'voice' }]))
          if (mode === 'long') {
            j.entries[0].media = []
            j.entries[0].text = Array.from(
              { length: 40 },
              (_, i) => 'Line ' + (i + 1) + ' · آج بارش ہوئی · आज बारिश हुई · 🌧️ a long walk home.',
            ).join('\n')
          }
          if (['missing', 'placeholder', 'final-missing'].includes(mode))
            j.entries[0].media = [{ file: 'absent0-file.jpg', kind: 'photo' }]
          if (mode === 'month') {
            j.entries = Array.from({ length: 31 }, (_, i) => {
              const e = fresh('2026-12-' + pad(i + 1), 'Fictional day ' + (i + 1))
              e.media = [i % 3 ? { file: 'sample:' + (i % 9), kind: 'photo' } : imported]
              return e
            })
          }
          const issue = layout(j, '2026-12', '2026-12-31')
          step = 'create'
          const t0 = Date.now()
          const pdf = await makePDF(
            issue,
            mode !== 'final-missing',
            size,
            undefined,
            undefined,
            { placeholder: mode === 'placeholder', trace: (l) => lines.push(l) },
          )
          step = 'read'
          const pagesSeen = []
          for (const i of [0, pdf.pages - 1]) {
            const page = await module.bookPage(pdf.uri, i)
            const image = new File(page.uri)
            if (!image.size) throw Error('empty page image')
            pagesSeen.push(i + 1 + '/' + page.count + ' ' + page.width + 'x' + page.height)
            if (['long', 'placeholder', 'upload', 'sample'].includes(mode)) {
              const keep = new File(image.parentDirectory, 'qa-' + mode + '-' + size + '-' + (i + 1) + '.jpg')
              if (keep.exists) keep.delete()
              image.moveSync(keep)
              keepShot((old) => [...old, { uri: keep.uri + '?' + Date.now(), name: mode + ' ' + size + ' p' + (i + 1), ratio: page.width / page.height }])
            } else image.delete()
          }
          const head = new File(pdf.uri).bytesSync().slice(0, 5)
          report(
            mode + ' ' + size + ' OK ' + pagesSeen.join(' , ') +
              ' header ' + String.fromCharCode(...head) +
              ' kb ' + Math.round(new File(pdf.uri).size / 1024) +
              ' ms ' + (Date.now() - t0) +
              (pdf.placeholders ? ' placeholders ' + pdf.placeholders : ''),
          )
          new File(pdf.uri).delete()
        } catch (e) {
          report(mode + ' ' + size + ' FAIL ' + step + ' ' + clean(e) + ' | ' + lines.slice(-2).join(' ; '))
        }
      }
      try {
        new File(await localUri(imported.file)).delete()
        new File(await localUri(cover.file)).delete()
      } catch {}
      report('done')
    })()
  }, [])
  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#173B30' }} contentContainerStyle={{ padding: 28 }}>
      {shots.map((x) => (
        <React.Fragment key={x.uri}>
          <Text style={{ color: 'white', fontSize: 15, marginTop: 18 }}>{x.name}</Text>
          <Image source={{ uri: x.uri }} style={{ width: '100%', aspectRatio: x.ratio }} />
        </React.Fragment>
      ))}
      <Text style={{ color: 'white', fontSize: 13 }}>{result}</Text>
    </ScrollView>
  )
}
registerRootComponent(Check)
