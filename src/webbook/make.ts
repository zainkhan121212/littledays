/**
 * Makes the web book file on the phone: reads every photo, voice note, video,
 * painted scene and font, embeds them, and writes one .html file to share.
 */
import { Directory, File, Paths } from 'expo-file-system'
import { Image } from 'react-native'
import { ImageManipulator, manipulateAsync, SaveFormat } from 'expo-image-manipulator'
import { createVideoPlayer } from 'expo-video'
import { bundledUri, localUri, send } from '../store'
import { scenes } from '../scene/media'
import type { Journal } from '../journal'
import { bookData, page, type Need } from './book'

const FONTS: [string, number][] = [
  ['LDSerif', require('@expo-google-fonts/fraunces/400Regular/Fraunces_400Regular.ttf')],
  ['LDHand', require('@expo-google-fonts/kalam/400Regular/Kalam_400Regular.ttf')],
  ['LDSans', require('@expo-google-fonts/nunito-sans/700Bold/NunitoSans_700Bold.ttf')],
]
const MIME: Record<string, string> = {
  m4a: 'audio/mp4',
  mp4: 'video/mp4',
  aac: 'audio/aac',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  '3gp': 'video/3gpp',
  mov: 'video/quicktime',
  webm: 'video/webm',
  ogg: 'audio/ogg',
}
/** The finished file stays under this size so it opens on an ordinary phone. */
export const LIMIT = 150 * 1024 * 1024

async function photoData(file: string) {
  const uri = await localUri(file)
  const { width, height } = await Image.getSize(uri)
  const scale = Math.min(1, 1600 / Math.max(width, height))
  const out = await manipulateAsync(uri, scale < 1 ? [{ resize: { width: Math.round(width * scale) } }] : [], {
    base64: true,
    format: SaveFormat.JPEG,
    compress: 0.84,
  })
  try {
    if (!out.base64) throw Error('photo')
    return 'data:image/jpeg;base64,' + out.base64
  } finally {
    try {
      if (out.uri !== uri && out.uri.startsWith(Paths.cache.uri)) new File(out.uri).delete()
    } catch {}
  }
}
/** A still from near the start of a clip, as a small JPEG: the video's cover in the book. */
async function posterData(file: string) {
  const player = createVideoPlayer(await localUri(file))
  let saved = ''
  try {
    const [still] = await player.generateThumbnailsAsync(0.2, { maxWidth: 900 })
    if (!still) throw Error('poster')
    const out = await (await ImageManipulator.manipulate(still).renderAsync()).saveAsync({
      base64: true,
      format: SaveFormat.JPEG,
      compress: 0.8,
    })
    saved = out.uri
    if (!out.base64) throw Error('poster')
    return 'data:image/jpeg;base64,' + out.base64
  } finally {
    player.release()
    try {
      if (saved.startsWith(Paths.cache.uri)) new File(saved).delete()
    } catch {}
  }
}
async function fileData(uri: string, mime: string) {
  const f = new File(uri)
  if (!f.exists || !f.size) throw Error('missing')
  return 'data:' + mime + ';base64,' + (await f.base64())
}
async function read(n: Need) {
  if (n.kind === 'scene') return fileData(await bundledUri(scenes[n.key].poster), 'image/webp')
  if (n.kind === 'photo') return photoData(n.file)
  if (n.kind === 'poster') return posterData(n.file)
  const uri = await localUri(n.file),
    ext = (n.file.startsWith('sample:') ? (n.kind === 'voice' ? 'wav' : 'jpg') : n.file.split('.').pop() || '').toLowerCase()
  return fileData(uri, MIME[ext] || (n.kind === 'voice' ? 'audio/mp4' : 'video/mp4'))
}
/** Size of everything that goes in, before making it (videos dominate). */
export async function measure(j: Journal, period: string, today: string, videos: boolean) {
  const { needs } = bookData(j, period, today, { videos })
  let bytes = 60_000
  for (const n of needs) {
    try {
      if (n.kind === 'photo') bytes += 450_000
      else if (n.kind === 'poster') bytes += 60_000
      else if (n.kind === 'scene') bytes += 200_000
      else bytes += new File(await localUri(n.file)).size || 0
    } catch {}
  }
  return { bytes: Math.round(bytes * 1.34), days: bookData(j, period, today).book.days.length }
}

export async function makeWebBook(
  j: Journal,
  period: string,
  today: string,
  opts: { design: number; videos: boolean },
  progress?: (p: number, label: string) => void,
) {
  const { book, needs } = bookData(j, period, today, opts)
  if (!book.days.length) throw Error('empty')
  let done = 0,
    total = 0
  for (const n of needs) {
    progress?.(Math.round((done / needs.length) * 90), n.kind === 'scene' ? 'Painting the skies' : n.kind === 'photo' ? 'Adding photos' : n.kind === 'voice' ? 'Adding voice notes' : 'Adding videos')
    try {
      book.media[n.key] = await read(n)
    } catch {
      // A missing file leaves an empty spot instead of stopping the whole book.
      book.media[n.key] = ''
    }
    total += book.media[n.key].length
    if (total > LIMIT) throw Error('large')
    done++
  }
  progress?.(92, 'Adding the handwriting')
  const fonts: string[] = []
  for (const [name, mod] of FONTS)
    try {
      fonts.push(`@font-face { font-family:${name}; src:url(${await fileData(await bundledUri(mod), 'font/ttf')}) format('truetype'); font-display:swap }`)
    } catch {}
  progress?.(96, 'Binding the book')
  const html = page(book, fonts.join('\n'))
  const name = 'LittleDays ' + book.title.replace(/[^\p{L}\p{N} -]+/gu, '').trim() + '.html'
  const out = new File(Paths.cache, name)
  try {
    if (out.exists) out.delete()
  } catch {}
  out.create()
  out.write(html)
  progress?.(100, 'Ready')
  return { uri: out.uri, days: book.days.length, bytes: html.length }
}
export const shareWebBook = (uri: string) => send(uri, { mimeType: 'text/html', UTI: 'public.html', dialogTitle: 'Share your web book' })

/** Saves a copy where the person chooses (Downloads, a USB stick, a cloud folder). */
export async function saveWebBook(uri: string) {
  const from = new File(uri)
  const dir = await Directory.pickDirectoryAsync()
  const to = dir.createFile(from.name.replace(/\.html$/, ''), 'text/html')
  to.write(await from.bytes())
  return to.uri
}
