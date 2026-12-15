import { useEffect, useRef } from 'react'
import { useIncomingShare } from 'expo-sharing'
import { retain } from './store'
import { type Media } from './journal'
import { run, useApp } from './ui'
export function Incoming({ onFiles }: { onFiles: (m: Media[]) => void }) {
  const share = useIncomingShare(),
    busy = useRef(false),
    { r } = useApp()
  useEffect(() => {
    const files = share.resolvedSharedPayloads.filter((x) => x.contentType === 'image').slice(0, 12)
    if (
      busy.current ||
      !files.length ||
      !['Welcome', 'Home', 'Garden', 'Books', 'You', 'Explore'].includes(r.name)
    )
      return
    busy.current = true
    run(async () => {
      try {
        const items = await Promise.all(files.map((x) => retain(x.contentUri!, 'photo')))
        share.clearSharedPayloads()
        onFiles(items)
      } finally {
        busy.current = false
      }
    })
  }, [share.resolvedSharedPayloads, r.name])
  return null
}
