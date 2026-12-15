import * as SQLite from 'expo-sqlite'
import { File, Directory, Paths } from 'expo-file-system'
import { Asset } from 'expo-asset'
import { Platform } from 'react-native'
import { requireNativeModule } from 'expo-modules-core'
import * as Sharing from 'expo-sharing'
import * as Docs from 'expo-document-picker'
import { type Journal, type Media, id, empty, sample } from './journal'
import { example, bundled } from './assets'
import { pack, unpack, allMedia } from './archive'
const db = SQLite.openDatabaseSync('littledays.db')
db.execSync('PRAGMA journal_mode=WAL; PRAGMA secure_delete=ON;')
const version = db.getFirstSync<{ user_version: number }>('PRAGMA user_version')?.user_version || 0
import { migrations, writeJournal, readJournal } from './schema'
for (const sql of migrations.slice(version)) db.withTransactionSync(() => db.execSync(sql))
const folder = new Directory(Paths.document, 'memories')
folder.create({ idempotent: true, intermediates: true })
export function get(key: string) {
  return (
    db.getFirstSync<{ value: string }>('SELECT value FROM records WHERE id=?', key)?.value || ''
  )
}
export const put = (key: string, v: string) => {
  db.runSync('INSERT OR REPLACE INTO records VALUES(?,?)', key, v)
}
export function load(key: string): Journal {
  const raw = get(key)
  return raw ? JSON.parse(raw) : key === 'sample' ? sample() : empty(key)
}
export function persist(j: Journal) {
  db.runSync(writeJournal, j.id, JSON.stringify(j))
}
export function journal(key: string) {
  const row = db.getFirstSync<{ payload: string }>(readJournal, key)
  const value: Journal = row ? JSON.parse(row.payload) : load(key)
  const migrated = !value.identity
  if (migrated) value.identity = id()
  if (!row || migrated) persist(value)
  return value
}
// A cold start has no drafts in flight and no outstanding undo operations.
// Only collect files created by retain/restore in this private media directory.
try {
  const held = new Set(
    ['personal', 'sample'].flatMap((key) => {
      const row = db.getFirstSync<{ payload: string }>(readJournal, key)
      return row ? allMedia(JSON.parse(row.payload)).map((m) => m.file) : []
    }),
  )
  // Unapplied book studio drafts keep their uploaded cover across restarts.
  for (const row of db.getAllSync<{ value: string }>(
    "SELECT value FROM records WHERE id LIKE 'book-draft/%'",
  )) {
    try {
      const file = JSON.parse(row.value)?.coverPhoto?.file
      if (typeof file === 'string') held.add(file)
    } catch {}
  }
  for (const f of folder.list())
    if (
      f instanceof File &&
      /^[a-z0-9]+-[a-z0-9]+\.[a-z0-9]{1,6}$/i.test(f.name) &&
      !held.has(f.name)
    )
      f.delete()
} catch {
  /* Defer cleanup if either journal or storage is unavailable. */
}
export const mediaFile = (name: string) => new File(folder, name)
export const source = (file: string) =>
  bundled(file) ? example(file) : { uri: mediaFile(file).uri }
/** For Skia's useImage: a plain number or text that stays the same between renders.
 *  (A new { uri } object every render makes useImage reload the photo again and again.) */
export const paintSource = (file: string): number | string =>
  bundled(file) ? example(file) : mediaFile(file).uri
export async function retain(uri: string, kind: Media['kind'], taken?: string): Promise<Media> {
  const input = new File(uri),
    ext = input.extension.replace(/^\./, '')
  const dst = mediaFile(
    id() +
      '.' +
      (/^[a-z0-9]{1,6}$/i.test(ext)
        ? ext
        : kind === 'photo'
          ? 'jpg'
          : kind === 'voice'
            ? 'm4a'
            : 'mp4'),
  )
  input.copySync(dst)
  return { file: dst.name, kind, taken, hash: dst.md5 || undefined }
}
export async function bundledUri(moduleId: number) {
  const asset = Asset.fromModule(moduleId)
  if (
    Platform.OS === 'android' &&
    /^(assets_(meadow|[0-9])|assets_scenes_[a-z0-9_]+|node_modules_expogooglefonts_(fraunces|nunitosans|kalam)_[a-z0-9_]+)$/.test(asset.uri)
  )
    return requireNativeModule('LittleFilm').bookAsset(asset.uri) as Promise<string>
  const a = await asset.downloadAsync()
  if (!a.localUri) throw Error('Missing file')
  return a.localUri
}
export async function localUri(file: string) {
  return bundled(file) ? bundledUri(example(file)) : mediaFile(file).uri
}
export async function archive(j: Journal) {
  const refs = new Map<string, string>()
  for (const m of allMedia(j)) if (!refs.has(m.file)) refs.set(m.file, await localUri(m.file))
  return pack(j, (name) => new File(refs.get(name)!).bytesSync())
}
export function restore(data: Uint8Array) {
  return unpack(data, (name, bytes) => {
    const f = mediaFile(
      id() +
        '.' +
        (name.startsWith('sample:')
          ? name === 'sample:9'
            ? 'wav'
            : 'jpg'
          : name.split('.').pop()),
    )
    f.writeSync(bytes)
    return f.name
  })
}
export async function send(uri: string, options?: Sharing.SharingOptions) {
  if (!(await Sharing.isAvailableAsync())) throw Error('Sharing unavailable')
  await Sharing.shareAsync(uri, options)
}
export async function exportAll(j: Journal) {
  const f = new File(Paths.cache, 'LittleDays-' + id() + '.zip')
  f.writeSync(await archive(j))
  await send(f.uri)
}
export async function importAll() {
  const res = await Docs.getDocumentAsync({
    type: ['application/zip', 'application/x-zip-compressed', 'application/octet-stream'],
  })
  if (!res.canceled) return restore(await new File(res.assets[0].uri).bytes())
}
export function purge(old: Journal, next: Journal) {
  put('gift/' + old.identity, '')
  const snapshots = db.getAllSync<{ id: string; value: string }>(
    'SELECT id,value FROM records WHERE instr(id,?)=1 OR instr(id,?)=1',
    'edition/' + old.identity + '/',
    'movie/' + old.identity + '/',
  )
  for (const row of snapshots) {
    if (/^LittleDays-[a-z0-9-]+\.(pdf|mp4)$/i.test(row.value)) {
      const file = new File(Paths.document, row.value)
      if (file.exists) file.delete()
    }
    db.runSync('DELETE FROM records WHERE id=?', row.id)
  }
  const keep = new Set(allMedia(next).map((m) => m.file))
  for (const m of allMedia(old))
    if (!keep.has(m.file) && !bundled(m.file)) {
      const f = mediaFile(m.file)
      if (f.exists) f.delete()
    }
}
