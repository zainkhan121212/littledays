/**
 * Web book: the period as a page per day that opens in any browser, with
 * photos, voice notes and videos that play. Made on the phone and shared as
 * one file; nothing is uploaded.
 */
import { useEffect, useRef, useState } from 'react'
import { Image, ScrollView, View } from 'react-native'
import { Check, Crown, Download, Eye, Globe, Share2 } from 'lucide-react-native'
import { T, H, Small, Button, Chip, Box, s, useApp, useColor } from '../ui'
import { Squish } from '../design/base'
import { VineProgress } from '../design/Pressing'
import { toast } from '../design/Toast'
import { feel } from '../feel/haptics'
import { get, put } from '../store'
import { DESIGNS } from './book'
import { makeWebBook, measure, saveWebBook, shareWebBook } from './make'
import { usePro } from '../usePro'

const LOOKS = [
  require('../../assets/webbook/look1.webp'),
  require('../../assets/webbook/look2.webp'),
  require('../../assets/webbook/look3.webp'),
  require('../../assets/webbook/look4.webp'),
  require('../../assets/webbook/look5.webp'),
  require('../../assets/webbook/look6.webp'),
]
const mb = (b: number) => (b < 1_000_000 ? 'under 1 MB' : 'about ' + Math.round(b / 1_000_000) + ' MB')

export function WebBookCard({ period }: { period: string }) {
  const { j, today, go } = useApp(),
    { can } = usePro(),
    c = useColor(),
    pref = 'webbook/look/' + j.identity,
    [design, setDesign] = useState(() => +(get(pref) || 1)),
    [videos, setVideos] = useState(true),
    [size, setSize] = useState<{ bytes: number; days: number }>(),
    [busy, setBusy] = useState(false),
    [percent, report] = useState<number>(),
    [step, label] = useState(''),
    [file, setFile] = useState<string>(),
    [msg, status] = useState(''),
    working = useRef(false)
  useEffect(() => {
    let live = true
    setFile(undefined)
    measure(j, period, today, videos).then((v) => live && setSize(v), () => {})
    return () => {
      live = false
    }
  }, [j, period, today, videos])
  async function make() {
    if (working.current) return
    working.current = true
    setBusy(true)
    status('')
    report(0)
    try {
      const out = await makeWebBook(j, period, today, { design, videos }, (p, text) => {
        report(p)
        label(text)
      })
      setFile(out.uri)
      feel.confirm()
      toast('Your web book is ready', `${out.days} ${out.days === 1 ? 'page' : 'pages'} · ${mb(out.bytes)}`, 'success')
      await shareWebBook(out.uri).catch(() => status('The web book is ready. Sharing failed — tap Share to try again.'))
    } catch (e) {
      feel.reject()
      const why = String((e as Error).message)
      status(
        why === 'empty'
          ? 'There are no pages to put in this book yet.'
          : why === 'large'
            ? 'This book is too large for one file. Turn off videos, or choose a shorter period.'
            : 'The web book could not be made. Your memories are unchanged. Try again.',
      )
    } finally {
      working.current = false
      setBusy(false)
      report(undefined)
    }
  }
  return (
    <View style={{ gap: 12, marginTop: 10 }}>
      <View style={[s.row, { gap: 8 }]}>
        <Globe size={22} color={c.ink} />
        <H size={24}>Web book</H>
      </View>
      <Small>
        One page for every day, with its weather, photos, voice notes and videos that play. It opens in any
        browser, on any phone or computer. Choose a look; whoever opens it can change it too.
      </Small>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingVertical: 2 }}>
        {DESIGNS.map((name, i) => {
          const sel = design === i + 1
          return (
            <Squish
              key={name}
              accessibilityRole="radio"
              accessibilityState={{ selected: sel }}
              accessibilityLabel={name}
              feedback="tick"
              onPress={() => {
                setDesign(i + 1)
                put(pref, String(i + 1))
                setFile(undefined)
              }}
              style={{ width: 104, gap: 5 }}
            >
              <View style={{ borderRadius: 16, overflow: 'hidden', borderWidth: 3, borderColor: sel ? c.action : 'transparent' }}>
                <Image source={LOOKS[i]} accessibilityIgnoresInvertColors style={{ width: '100%', aspectRatio: 156 / 240 }} />
                {sel && (
                  <View style={{ position: 'absolute', right: 5, top: 5, backgroundColor: c.action, borderRadius: 12, padding: 3 }}>
                    <Check size={13} color="white" />
                  </View>
                )}
              </View>
              <T bold size={12} style={{ textAlign: 'center' }}>
                {name}
              </T>
            </Squish>
          )
        })}
      </ScrollView>
      <View style={s.wrap}>
        <Chip label="Include videos" active={videos} on={() => setVideos(!videos)} />
      </View>
      {size && (
        <Small>
          {size.days} {size.days === 1 ? 'page' : 'pages'} · {mb(size.bytes)}
          {videos ? '' : ' · videos left out'}. Hidden and private days stay out. Anyone you send it to can read
          it.
        </Small>
      )}
      {busy && percent != null && <VineProgress label={step || 'Making your web book…'} percent={percent} />}
      {can('webbook') ? (
        <Button
          icon={Globe}
          label={busy ? 'Making…' : 'Make web book'}
          disabled={busy || !size?.days}
          on={make}
        />
      ) : (
        <Button icon={Crown} label="Make web book · with Pro" on={() => go('Pro')} />
      )}
      {file && !busy && <Button icon={Eye} kind="soft" label="Preview web book" on={() => go('Web book preview', { key: file })} />}
      {file && !busy && (
        <View style={[s.row, { gap: 10 }]}>
          <Button flex icon={Share2} kind="soft" label="Share" on={() => shareWebBook(file).catch(() => {})} />
          <Button
            flex
            icon={Download}
            kind="soft"
            label="Save to phone"
            on={() =>
              saveWebBook(file).then(
                () => toast('Saved', 'Open it from your files with any browser.', 'success'),
                () => {},
              )
            }
          />
        </View>
      )}
      {!!msg && (
        <Box>
          <T bold>{msg}</T>
        </Box>
      )}
    </View>
  )
}
