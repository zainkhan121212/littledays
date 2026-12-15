import React, { useState } from 'react'
import { api, configured, token } from './cloud'
import { blob64 } from './output'
import { localUri } from './store'
import { type Memory, type Media, save, pretty } from './journal'
import { useApp, Box, Button, Small, Field, confirm, H } from './ui'
import { Sound } from './Media'
export function Transcript({ entries }: { entries: Memory[] }) {
  const { j, today, update } = useApp()
  const [busy, wait] = useState(false),
    [text, set] = useState(''),
    [error, fail] = useState('')
  const [target, pick] = useState<Memory>(),
    [original, undo] = useState<Memory>()
  const voices = entries.filter((e) => e.media.some((m) => m.kind === 'voice'))
  if (!voices.length || j.id === 'sample') return null
  if (!configured || !token() || process.env.EXPO_PUBLIC_DICTATION !== '1')
    return (
      <Small>
        Voice transcription needs a connected speech server and your permission. Recordings stay here.
      </Small>
    )
  async function draft(e: Memory, m: Media) {
    wait(true)
    fail('')
    try {
      const result = await api('transcribe', {
        audio: blob64(await localUri(m.file)),
        start: m.from,
        end: m.to,
      })
      pick(e)
      set(result.text)
    } catch {
      fail('No transcript was returned. Your recording is unchanged.')
    } finally {
      wait(false)
    }
  }
  return (
    <Box>
      <H size={22}>Voice to words</H>
      <Small>English dictation can make mistakes. Review every word before saving.</Small>
      {voices.map((e) =>
        e.media
          .filter((m) => m.kind === 'voice')
          .map((m) => (
            <Box key={e.id + m.file}>
              <Small>{pretty(e.date)}</Small>
              <Sound media={m} />
              <Button
                kind="soft"
                label={busy ? 'Listening…' : 'Request transcript'}
                disabled={busy}
                on={() =>
                  confirm(
                    'Send this voice note?',
                    'The complete original audio, including any trimmed parts, goes to your configured speech server. It transcribes the selected range and deletes the temporary files. No photos or captions are sent.',
                    () => draft(e, m),
                    'Send audio',
                  )
                }
              />
            </Box>
          )),
      )}
      {!!error && <Small>{error}</Small>}
      {target && (
        <>
          <Field multi label="Edit transcript" value={text} set={set} />
          <Button
            label="Append to caption"
            disabled={busy || !text.trim()}
            on={() => {
              undo(target)
              update(
                save(
                  j,
                  { ...target, text: [target.text, text.trim()].filter(Boolean).join('\n\n') },
                  today,
                ),
              )
              pick(undefined)
              set('')
            }}
          />
          <Button
            label="Reject"
            kind="link"
            on={() => {
              pick(undefined)
              set('')
            }}
          />
        </>
      )}
      {original && (
        <Button
          label="Undo transcript"
          kind="soft"
          on={() => {
            update(save(j, original, today))
            undo(undefined)
            pick(undefined)
          }}
        />
      )}
    </Box>
  )
}
