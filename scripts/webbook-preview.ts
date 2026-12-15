// Builds a web book from the fictional sample journal with the real template,
// for checking the design on a computer: npx tsx scripts/webbook-preview.ts <out.html>
import { readFileSync, writeFileSync } from 'node:fs'
import { bookData, page } from '../src/webbook/book'
import { sample } from '../src/journal'
const j = sample()
// Give one sample day a short video so every kind of media shows.
const clip = 'E:/LITTLE DAYS/work/web-book/assets/clip.mp4'
j.entries[3] = { ...j.entries[3], media: [...j.entries[3].media, { file: 'clip.mp4', kind: 'video' }], title: 'A bag of kinnows' }
const m = j.entries[0].date.slice(0, 7)
const { book, needs } = bookData(j, m, '2026-12-31', { design: +(process.argv[3] || 1), title: 'December 2026' })
const b64 = (p: string) => readFileSync(p).toString('base64')
for (const n of needs) {
  if (n.kind === 'scene') book.media[n.key] = 'data:image/webp;base64,' + b64('assets/scenes/' + n.key + '.webp')
  else if (n.kind === 'video') book.media[n.key] = 'data:video/mp4;base64,' + b64(clip)
  else if (n.kind === 'voice') book.media[n.key] = 'data:audio/wav;base64,' + b64('assets/chai.wav')
  else book.media[n.key] = 'data:image/jpeg;base64,' + b64('assets/' + n.file.replace('sample:', '') + '.jpg')
}
const font = (name: string, file: string) => `@font-face { font-family:${name}; src:url(data:font/ttf;base64,${b64(file)}) format('truetype'); font-display:swap }`
const fonts = [
  font('LDSerif', 'node_modules/@expo-google-fonts/fraunces/400Regular/Fraunces_400Regular.ttf'),
  font('LDHand', 'node_modules/@expo-google-fonts/kalam/400Regular/Kalam_400Regular.ttf'),
  font('LDSans', 'node_modules/@expo-google-fonts/nunito-sans/700Bold/NunitoSans_700Bold.ttf'),
].join('\n')
const html = page(book, fonts)
writeFileSync(process.argv[2], html)
console.log(book.days.length, 'days', Math.round(html.length / 1024), 'KB')
