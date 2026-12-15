import { empty, sample, type Journal, type Media } from './journal'
import { example, bundled } from './assets'
export const get = (k: string) => localStorage.getItem(k) || ''
export const put = (k: string, v: string) => localStorage.setItem(k, v)
export const persist = (j: Journal) => put('journal/' + j.id, JSON.stringify(j))
export const journal = (k: string) =>
  get('journal/' + k) ? JSON.parse(get('journal/' + k)) : k === 'sample' ? sample() : empty(k)
export const source = (file: string) => (bundled(file) ? example(file) : { uri: file })
export const retain = async (uri: string, kind: Media['kind'], taken?: string) => {
  const blob = await (await fetch(uri)).blob()
  const file = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
  const digest = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer())
  const hash = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
  return { file, kind, taken, hash }
}
export const purge = () => {}
export const localUri = async (s: string) => s
export async function send(uri: string) {
  const el = document.createElement('a')
  el.href = uri
  el.download = 'LittleDays'
  el.click()
}
export async function archive(j: Journal) {
  return new TextEncoder().encode(JSON.stringify(j))
}
export async function exportAll(j: Journal) {
  await send(URL.createObjectURL(new Blob([JSON.stringify(j)])))
}
export function restore(): never {
  throw Error('Use native import')
}
export async function importAll() {
  return restore()
}
