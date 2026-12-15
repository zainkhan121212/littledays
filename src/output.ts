import { File, Paths } from 'expo-file-system'
import { Image, Platform } from 'react-native'
import { requireNativeModule } from 'expo-modules-core'
import { bundledUri } from './store'
import * as Print from 'expo-print'
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator'
import { localUri, send, get, put } from './store'
import { landscape, photo } from './assets'
import { type Edition, printHtml, PLACEHOLDER } from './layout'
export { PLACEHOLDER }
import { id } from './journal'
export async function jpeg(file: string, width?: number) {
  const uri = await localUri(file)
  const output = await manipulateAsync(uri, width ? [{ resize: { width } }] : [], {
    base64: true,
    format: SaveFormat.JPEG,
    compress: 0.96,
  })
  try {
    if (!output.base64) throw Error('Photo conversion failed')
    return 'data:image/jpeg;base64,' + output.base64
  } finally {
    try {
      if (output.uri !== uri && output.uri.startsWith(Paths.cache.uri))
        new File(output.uri).delete()
    } catch {}
  }
}
export async function makePDF(
  book: Edition,
  proof: boolean,
  size: 'A5' | 'A4',
  ticket?: string,
  progress?: (p: number, label?: string) => void,
  options: {
    /** Proofs only: show a labelled empty frame for a missing photo instead of failing. */
    placeholder?: boolean
    /** Safe diagnostics: counts, sizes, timings and stage names. Never paths or content. */
    trace?: (line: string) => void
  } = {},
) {
  const img: Record<string, string> = {}
  const started = Date.now(),
    trace = (v: string) => options.trace?.(v + ' +' + (Date.now() - started) + 'ms')
  const photos = book.items.filter((e) => photo(e)).length
  let stage = 'cover'
  let completed = 0,
    total = 0,
    cause = ''
  try {
    progress?.(0, 'Preparing the cover')
    if (book.d.coverPhoto) {
      stage = 'upload'
      const uri = await localUri(book.d.coverPhoto.file)
      trace('upload ' + kindOf(uri))
      if (!readable(uri)) throw Error('missing')
      img.upload = await jpeg(book.d.coverPhoto.file, proof ? 1280 : 1800)
    } else if (!book.cover) {
      // The garden artwork is a bundled resource. In a standalone Android build its
      // module URI can be a bare drawable name, which is not a readable file path.
      const uri = await bundledUri(landscape)
      trace('meadow ' + kindOf(uri))
      const meadow = new File(uri)
      if (!meadow.exists || !meadow.size) throw Error('missing')
      img.meadow = 'data:image/jpeg;base64,' + (await meadow.base64())
      total += img.meadow.length
    }
    const edge = proof ? 1280 : size === 'A5' ? 1680 : 2200
    let n = 0
    for (const e of book.items) {
      const p = photo(e)
      if (p) {
        n++
        stage = 'image/' + e.date
        progress?.(Math.floor((completed * 85) / book.items.length), 'Preparing photo ' + n + ' of ' + photos)
        const uri = await localUri(p.file)
        if (!readable(uri)) {
          trace('photo ' + n + ' missing ' + kindOf(uri))
          if (proof && options.placeholder) {
            img[e.id] = PLACEHOLDER
            completed++
            continue
          }
          throw Error('missing')
        }
        const { width, height } = await Image.getSize(uri)
        const scale = Math.min(1, edge / Math.max(width, height))
        const converted = await manipulateAsync(
          uri,
          scale < 1 ? [{ resize: { width: Math.max(1, Math.round(width * scale)) } }] : [],
          { base64: true, format: SaveFormat.JPEG, compress: proof ? 0.8 : 0.9 },
        )
        try {
          if (!converted.base64) throw Error('decode')
          total += converted.base64.length
          trace('photo ' + n + ' ' + width + 'x' + height + ' -> ' + Math.round(converted.base64.length / 1024) + 'k')
          if (total > 32 * 1024 * 1024) {
            stage = 'large'
            throw Error('budget')
          }
          img[e.id] = 'data:image/jpeg;base64,' + converted.base64
        } finally {
          try {
            if (converted.uri !== uri && converted.uri.startsWith(Paths.cache.uri))
              new File(converted.uri).delete()
          } catch {}
        }
      }
      completed++
    }
    stage = 'print'
    progress?.(88, proof ? 'Building your proof' : 'Building your PDF')
    trace('print ' + book.items.length + ' items ' + Math.round(total / 1024) + 'k images')
    const result = await Print.printToFileAsync({
      html: printHtml(book, img, size, proof),
      width: size === 'A5' ? 420 : 595,
      height: size === 'A5' ? 595 : 842,
      margins: { top: 0, left: 0, right: 0, bottom: 0 },
    })
    stage = 'storage'
    const out = new File(
      ticket ? Paths.document : Paths.cache,
      'LittleDays-' + book.period + '-' + id() + '.pdf',
    )
    // move() is asynchronous in this SDK. Wait for it before reading the result.
    await new File(result.uri).move(out)
    try {
      stage = 'validate'
      progress?.(96, 'Checking pages')
      const pages =
        Platform.OS === 'android'
          ? (await requireNativeModule('LittleFilm').bookPage(out.uri, -1)).count
          : result.numberOfPages
      if (!out.exists || !out.size || pages < 1) throw Error('empty')
      trace('pdf ' + pages + ' pages ' + Math.round(out.size / 1024) + 'k')
      stage = 'storage'
      if (ticket) saveReference(ticket, out)
      progress?.(100, 'Ready')
      return { pages: pages as number, uri: out.uri, placeholders: Object.values(img).filter((v) => v === PLACEHOLDER).length }
    } catch (error) {
      try {
        if (out.exists) out.delete()
      } catch {}
      throw error
    }
  } catch (error) {
    cause = String((error as Error)?.message || '').replace(/\/[^\s'"]+/g, '<path>').slice(0, 80)
    trace('failed ' + stage.split('/')[0] + ' ' + cause)
    throw Error(stage)
  }
}
function readable(uri: string) {
  if (!uri.startsWith('file:')) return true
  try {
    const f = new File(uri)
    return f.exists && (f.size ?? 0) > 0
  } catch {
    return false
  }
}
/** Classifies a resolved media URI without revealing it. */
export function kindOf(uri?: string) {
  if (!uri) return 'missing'
  if (uri.startsWith('file:')) return 'file'
  if (uri.startsWith('content:')) return 'content'
  if (uri.startsWith('android.resource:') || uri.startsWith('res:')) return 'android-resource'
  if (/^[a-z0-9_]+$/i.test(uri)) return 'bare-name'
  if (/^https?:/.test(uri)) return 'network'
  return 'other'
}
function saveReference(ticket: string, file: File) {
  const prior = get(ticket)
  put(ticket, file.name)
  if (prior && prior !== file.name && /^LittleDays-[a-z0-9-]+\.(pdf|mp4)$/i.test(prior)) {
    const old = new File(Paths.document, prior)
    try {
      if (old.exists) old.delete()
    } catch {
      /* the new reference is already committed */
    }
  }
}
export function keepMovie(ticket: string, uri: string) {
  const file = new File(uri)
  saveReference(ticket, file)
}
export function findPDF(ticket: string) {
  const name = get(ticket)
  if (name) {
    const f = new File(Paths.document, name)
    if (f.exists) return f.uri
  }
}
export function blob64(uri: string) {
  return new File(uri).base64Sync()
}
export function saveMovie(value: string) {
  const file = new File(Paths.document, 'LittleDays-' + id() + '.mp4')
  file.writeSync(value, { encoding: 'base64' })
  return file.uri
}
