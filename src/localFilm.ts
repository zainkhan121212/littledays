import { requireOptionalNativeModule } from 'expo'
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator'
import { localUri } from './store'
import { photo } from './assets'
import { type Memory, pretty } from './journal'
export const nativeFilm = requireOptionalNativeModule<{
  progress: () => number
  cancel: () => void
  render: (json: string) => Promise<string>
}>('LittleFilm')
export async function renderLocal(
  frames: Memory[],
  seconds: number,
  sound: boolean,
  tint: string,
  signal: AbortSignal,
  status: (v: string) => void,
) {
  if (!nativeFilm) throw Error()
  const slides = []
  for (const f of frames) {
    signal.throwIfAborted?.()
    if (signal.aborted) throw Error()
    status('Preparing ' + (slides.length + 1) + ' of ' + frames.length)
    const p = photo(f),
      v = sound && f.media.find((x) => x.kind === 'voice')
    const pic = p
      ? await manipulateAsync(await localUri(p.file), [{ resize: { width: 1080 } }], {
          compress: 0.97,
          format: SaveFormat.JPEG,
        })
      : null
    slides.push({
      photo: pic?.uri,
      text: f.text,
      date: pretty(f.date),
      audio: v ? await localUri(v.file) : undefined,
      start: v ? v.from : undefined,
      end: v ? v.to : undefined,
    })
  }
  if (signal.aborted) throw Error()
  const stop = () => nativeFilm?.cancel()
  signal.addEventListener('abort', stop)
  const timer = setInterval(
    () => status('Rendering on this device · ' + nativeFilm.progress() + '%'),
    500,
  )
  try {
    return await nativeFilm.render(JSON.stringify({ slides, seconds, tint }))
  } finally {
    clearInterval(timer)
    signal.removeEventListener('abort', stop)
  }
}
