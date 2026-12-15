import { zipSync, unzipSync, strToU8, strFromU8 } from 'fflate'
import { type Journal, type Media, unique, valid, validTime, empty, id } from './journal'
export const allMedia = (j: Journal) =>
  [...j.entries, ...j.drafts, ...j.letters.flatMap((l) => l.replies)]
    .flatMap((e) => e.media)
    .concat(Object.values(j.designs || {}).flatMap((d) => (d.coverPhoto ? [d.coverPhoto] : [])))
    .concat(
      Object.values(j.looks || {}).flatMap((l) => (l && l.kind === 'picture' && l.photo ? [l.photo] : [])),
    )
export function pack(j: Journal, read: (name: string) => Uint8Array) {
  const files: Record<string, Uint8Array> = {
    'journal.json': strToU8(JSON.stringify({ version: 1, journal: j })),
  }
  for (const name of unique(allMedia(j).map((m) => m.file)))
    files['media/' + name.replace(':', '-')] = read(name)
  return zipSync(files, { level: 0 })
}
export function unpack(data: Uint8Array, write: (name: string, bytes: Uint8Array) => string) {
  let size = 0
  const files = unzipSync(data, {
    filter: (f) => {
      size += f.originalSize
      if (size > 300 * 1024 * 1024) throw Error('Archive too large')
      return true
    },
  })
  const { version, journal: j }: { version: number; journal: Journal } = JSON.parse(
    strFromU8(files['journal.json']),
  )
  if (
    version !== 1 ||
    !j.entries.every(
      (e) =>
        valid(e.date) &&
        typeof e.text === 'string' &&
        Array.isArray(e.groups) &&
        Array.isArray(e.tags),
    ) ||
    !j.letters.every((l) => valid(l.due.slice(0, 10)) && validTime(l.due.slice(11)))
  )
    throw Error('Invalid journal')
  if (
    !Array.isArray(j.groups) ||
    !Array.isArray(j.sensitive) ||
    !j.covers ||
    !j.designs ||
    !Array.isArray(j.prefs.events) ||
    !Array.isArray(j.prefs.weekdays) ||
    !Array.isArray(j.drafts) ||
    j.drafts.some((e) => e.date !== '' || typeof e.text !== 'string') ||
    j.children?.some((c) => !valid(c.birth) || !Array.isArray(c.entries))
  )
    throw Error('Incomplete journal')
  if (
    j.looks !== undefined &&
    (!j.looks ||
      typeof j.looks !== 'object' ||
      Object.entries(j.looks).some(
        ([m, l]) =>
          !/^\d{4}-\d{2}$/.test(m) ||
          !l ||
          (l.kind !== 'theme' && l.kind !== 'picture') ||
          (l.kind === 'picture' && l.photo !== undefined && l.photo.kind !== 'photo'),
      ))
  )
    throw Error('Invalid month looks')
  if (Object.values(j.designs).some((d) => d.coverPhoto && d.coverPhoto.kind !== 'photo'))
    throw Error('Invalid cover')
  const num = (v: unknown) => v === undefined || (typeof v === 'number' && isFinite(v))
  const obj = (v: unknown) => v === undefined || (!!v && typeof v === 'object' && !Array.isArray(v))
  if (
    Object.values(j.designs).some(
      (d) =>
        !obj(d) ||
        (d.template !== undefined && typeof d.template !== 'string') ||
        !num(d.v) ||
        !num(d.coverIndex) ||
        !obj(d.overrides) ||
        !obj(d.coverCrop) ||
        !num(d.coverCrop?.x) ||
        !num(d.coverCrop?.y) ||
        !num(d.coverCrop?.zoom) ||
        (d.order !== undefined && !Array.isArray(d.order)) ||
        (d.omit !== undefined && !Array.isArray(d.omit)),
    )
  )
    throw Error('Invalid design')
  const names = new Map<string, string>()
  for (const m of allMedia(j)) {
    if (
      !/^(?:[\w-]+\.[a-zA-Z0-9]{1,6}|sample:[0-9])$/.test(m.file) ||
      !['photo', 'voice', 'video'].includes(m.kind)
    )
      throw Error('Invalid media')
    const bytes = files['media/' + m.file.replace(':', '-')]
    if (!bytes) throw Error('Missing media')
    if (!names.has(m.file)) names.set(m.file, write(m.file, bytes))
    m.file = names.get(m.file)!
  }
  return {
    ...empty(),
    ...j,
    id: 'personal',
    identity: j.id === 'sample' || !j.identity ? id() : j.identity,
    prefs: {
      ...empty().prefs,
      ...j.prefs,
      localWeather: false,
      weatherAsked: false,
      widget: undefined,
      alerts: false,
    },
  }
}
