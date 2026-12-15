import ffmpeg from '@ffmpeg-installer/ffmpeg'
import { spawn } from 'node:child_process'
import { mkdtemp, writeFile, readFile, rm, copyFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
export async function render({ slides, seconds, tint }, signal) {
  if (
    !Array.isArray(slides) ||
    slides.length < 1 ||
    slides.length > 366 ||
    ![1, 2, 3, 5, 8].includes(seconds)
  )
    throw Error()
  const cwd = await mkdtemp(join(tmpdir(), 'ld-render-'))
  function exec(args) {
    return new Promise((resolve, reject) => {
      const child = spawn(ffmpeg.path, ['-v', 'error', '-nostdin', '-y', ...args], {
        cwd,
        windowsHide: true,
        signal,
        stdio: 'ignore',
      })
      child.on('error', reject)
      child.on('exit', (code) => (code === 0 ? resolve() : reject(Error('Render failed'))))
    })
  }
  try {
    await copyFile(
      new URL(
        '../node_modules/@expo-google-fonts/nunito-sans/700Bold/NunitoSans_700Bold.ttf',
        import.meta.url,
      ),
      join(cwd, 'font.ttf'),
    )
    const list = []
    for (const [i, s] of slides.entries()) {
      signal?.throwIfAborted()
      const bg = tint === 'Sepia' ? '684735' : '12211f'
      const text =
        String(s.text || '')
          .slice(0, 124)
          .match(/.{1,31}(?:\s|$)|.{1,31}/gu)
          ?.slice(0, 4)
          .join('\n') || ''
      await writeFile(join(cwd, 'caption.txt'), String(s.date).slice(0, 25) + '\n' + text)
      const input = ['-f', 'lavfi', '-i', 'color=c=0x' + bg + ':s=720x1280:r=25']
      if (s.photo) {
        await writeFile(join(cwd, 'photo.jpg'), Buffer.from(s.photo.split(',')[1], 'base64'))
        input.splice(0, input.length, '-loop', '1', '-i', 'photo.jpg')
      }
      const audio = ['-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo']
      if (s.audio) {
        await writeFile(join(cwd, 'audio.bin'), Buffer.from(s.audio, 'base64'))
        audio.splice(
          0,
          audio.length,
          '-protocol_whitelist',
          'file',
          '-ss',
          String(Math.max(0, Number(s.start || 0))),
          '-i',
          'audio.bin',
        )
      }
      const length = Math.min(
        seconds,
        Math.max(0.05, (Number(s.end) || seconds + Number(s.start || 0)) - Number(s.start || 0)),
      )
      const vf =
        'scale=720:880:force_original_aspect_ratio=decrease,pad=720:1280:(ow-iw)/2:(880-ih)/2+50:color=0x' +
        bg +
        ',setsar=1,drawtext=fontfile=font.ttf:textfile=caption.txt:expansion=none:fontcolor=white:fontsize=32:line_spacing=12:x=42:y=965,fade=in:d=0.16,fade=out:st=' +
        (seconds - 0.16) +
        ':d=0.16'
      await exec([
        ...input,
        ...audio,
        '-map',
        '0:v',
        '-map',
        '1:a',
        '-vf',
        vf,
        '-af',
        'atrim=duration=' + length + ',apad',
        '-t',
        String(seconds),
        '-c:v',
        'libx264',
        '-threads',
        '2',
        '-preset',
        'veryfast',
        '-pix_fmt',
        'yuv420p',
        '-r',
        '25',
        '-c:a',
        'aac',
        '-ar',
        '44100',
        '-ac',
        '2',
        i + '.mp4',
      ])
      list.push('file ' + i + '.mp4')
    }
    await writeFile(join(cwd, 'list.txt'), list.join('\n'))
    await exec([
      '-f',
      'concat',
      '-safe',
      '1',
      '-i',
      'list.txt',
      '-c',
      'copy',
      '-movflags',
      '+faststart',
      'film.mp4',
    ])
    return await readFile(join(cwd, 'film.mp4'), 'base64').then((file) => ({ file }))
  } finally {
    await rm(cwd, { force: true, recursive: true, maxRetries: 3 })
  }
}
