import React, { useEffect, useState } from 'react'
import { Image, View } from 'react-native'
import { File } from 'expo-file-system'
import { requireNativeModule } from 'expo-modules-core'
import { ChevronLeft, ChevronRight, Download, Share2 } from 'lucide-react-native'
import { send } from './store'
import { Zoom } from './design/DayCards'
import { Squish } from './design/base'
import { Box, Button, Small, T, Tool, s } from './ui'

export function Proof({ uri, pages, draft = true }: { uri: string; pages: number; draft?: boolean }) {
  const [index, select] = useState(0),
    [page, setPage] = useState(''),
    [zoom, enlarge] = useState(false)
  const [note, status] = useState(''),
    [busy, work] = useState(false),
    [attempt, retry] = useState(0)
  const [failed, fail] = useState(false)
  useEffect(() => {
    let live = true,
      file: File | undefined
    function clean() {
      try {
        if (file?.exists) file.delete()
      } catch {}
    }
    setPage('')
    fail(false)
    enlarge(false)
    void (async () => {
      try {
        const result = await requireNativeModule('LittleFilm').bookPage(uri, index)
        file = new File(result.uri)
        if (live) setPage(result.uri)
        else clean()
      } catch {
        if (live) fail(true)
      }
    })()
    return () => {
      live = false
      clean()
    }
  }, [index, uri, attempt])
  async function deliver(share: boolean) {
    if (busy) return
    work(true)
    status('')
    try {
      if (share) await send(uri)
      else if (await requireNativeModule('LittleFilm').saveBook(uri)) status('Copy saved.')
    } catch {
      status(
        share
          ? 'Sharing is unavailable. Try saving a copy.'
          : 'Couldn’t save here. Choose another folder.',
      )
    } finally {
      work(false)
    }
  }
  return (
    <Box>
      <View style={s.between}>
        <Tool
          label="Previous proof page"
          icon={ChevronLeft}
          disabled={!index || !page}
          on={() => select(index - 1)}
        />
        <T bold>
          {draft ? 'Proof · ' : 'PDF · '}Page {index + 1} of {pages}
        </T>
        <Tool
          label="Next proof page"
          icon={ChevronRight}
          disabled={index + 1 >= pages || !page}
          on={() => select(index + 1)}
        />
      </View>
      {page ? (
        <Squish accessibilityLabel="Zoom PDF page" onPress={() => enlarge(true)}>
          <Image
            source={{ uri: page }}
            resizeMode="contain"
            style={{ width: '100%', aspectRatio: 0.707, backgroundColor: 'white', borderRadius: 7 }}
          />
        </Squish>
      ) : failed ? (
        <Button kind="soft" label="Retry page preview" on={() => retry(attempt + 1)} />
      ) : (
        <Small>Opening page…</Small>
      )}
      {zoom && !!page && <Zoom preview file={page} close={() => enlarge(false)} />}
      <Small>
        {note ||
          (failed
            ? 'Preview unavailable. You can still save the PDF.'
            : draft
              ? 'Tap a page to zoom. This proof carries a small “Print proof” label.'
              : 'Tap a page to zoom. This is your saved PDF.')}
      </Small>
      <Button
        label="Save a copy"
        icon={Download}
        kind="soft"
        disabled={busy}
        on={() => deliver(false)}
      />
      <Button
        label={draft ? 'Share proof' : 'Share PDF'}
        icon={Share2}
        kind="link"
        disabled={busy}
        on={() => deliver(true)}
      />
    </Box>
  )
}
