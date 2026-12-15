import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { mkdtemp, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import ffmpeg from '@ffmpeg-installer/ffmpeg'
export async function transcribe({ audio, start = 0, end = 120 }, signal) {
  if (
    process.env.LD_DICTATION !== '1' ||
    process.platform !== 'win32' ||
    typeof audio !== 'string' ||
    audio.length > 20 * 1024 * 1024 ||
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    start < 0 ||
    end <= start
  )
    throw Error()
  const cwd = await mkdtemp(join(tmpdir(), 'ld-voice-'))
  const opts = { cwd, signal, windowsHide: true, timeout: 60000 }
  try {
    await writeFile(join(cwd, 'voice.bin'), Buffer.from(audio, 'base64'))
    const invoke = promisify(execFile)
    await invoke(
      ffmpeg.path,
      [
        '-nostdin',
        '-v',
        'error',
        '-protocol_whitelist',
        'file',
        '-ss',
        String(start),
        '-i',
        'voice.bin',
        '-vn',
        '-t',
        String(Math.min(120, end - start)),
        '-ac',
        '1',
        '-ar',
        '16000',
        'speech.wav',
      ],
      opts,
    )
    const { stdout } = await invoke(fileURLToPath(new URL('Dictate.exe', import.meta.url)), [], opts)
    if (!stdout.trim()) throw Error()
    return { text: stdout.trim() }
  } finally {
    await rm(cwd, { recursive: true, force: true, maxRetries: 3 })
  }
}
