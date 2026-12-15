import { Image } from 'react-native'
import { source } from './store'
import { landscape, photo } from './assets'
import { type Edition, printHtml } from './layout'
export const jpeg = async (file: string) =>
  Image.resolveAssetSource?.(source(file))?.uri || source(file).uri || file
export async function makePDF(
  book: Edition,
  proof: boolean,
  size: 'A5' | 'A4',
  ticket?: string,
  progress?: (p: number) => void,
) {
  const img: Record<string, string> = { meadow: landscape.uri }
  if (book.d.coverPhoto) img.upload = await jpeg(book.d.coverPhoto.file)
  let completed = 0
  for (const e of book.items) {
    const p = photo(e)
    if (p) img[e.id] = await jpeg(p.file)
    progress?.(Math.floor((++completed * 100) / (book.items.length + 1)))
  }
  return {
    pages: book.items.length + 1,
    uri: URL.createObjectURL(new Blob([printHtml(book, img, size, proof)], { type: 'text/html' })),
  }
}
export function keepMovie() {}
export function findPDF() {
  return undefined
}
export function blob64() {
  return ''
}
export function saveMovie() {
  return ''
}
