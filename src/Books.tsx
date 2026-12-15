import Motion, { FadeIn, FadeInLeft, FadeInRight } from 'react-native-reanimated'
import { Pressing, pressBook, VineProgress } from './design/Pressing'
import { Proof } from './Proof'
import { BookPage } from './design/BookPage'
import { BookStudio } from './design/BookStudio'
import { loadPrintFonts } from './fonts'
import { Playlist } from './scene/WeatherUI'
import { useDesign } from './design/base'
import { sound } from './feel/sound'
import { feel } from './feel/haptics'
import { Squish as Pressable } from './design/base'
import { quantity } from './journal'
import { TrialPanel, testing } from './Trials'
import React, { useState, useEffect, useRef } from 'react'
import { View, Platform, Image, ScrollView } from 'react-native'
import {
  ChevronLeft,
  ChevronRight,
  ArrowUp,
  ArrowDown,
  Palette,
  BookOpen,
  Film as Movie,
  Printer,
  Gift,
  Images,
  Mail,
  Share2,
  BookMarked,
  Lock,
  Download,
} from 'lucide-react-native'
import {
  T,
  H,
  Small,
  Button,
  Tool,
  Row,
  Box,
  Chip,
  Choices,
  Field,
  s,
  useApp,
  Picture,
  run,
  confirm,
  message,
  Meadow,
  Swipe,
  Theme,
  useColor,
} from './ui'
import {
  pretty,
  visible,
  unique,
  month,
  move,
  ordered,
  toggle,
  dates,
  plus,
  pages,
  themes,
  type Design,
  type Memory,
} from './journal'
import { layout, caption, type Edition as Issue } from './layout'
import { photo } from './assets'
import { source, get, put, send } from './store'
import { makePDF, findPDF } from './output'
import { trialStep, type TrialAction } from './ledger'
import { useAccount, buyer } from './providers'
import { useMembership } from './membership'
import { enabled, refresh, restore, active, billingError } from './billing'
import { toast } from './design/Toast'
import { Sound, pick } from './Media'
import { useDiscard } from './compose'
import { WebBookCard } from './webbook/WebBookCard'

export function Books() {
  const { j, go, today, update } = useApp(),
    items = visible(j, today),
    months = unique(items.map((e) => month(e.date))).reverse(),
    years = unique(months.map((x) => x.slice(0, 4))),
    k = months[0]
  return (
    <>
      <H size={32}>Your bookshelf</H>
      {k ? (
        <>
          <Pressable
            accessibilityLabel={'Read ' + pretty(k)}
            onPress={() => go('Reader', { key: k })}
          >
            <Cover issue={layout(j, k, today)} />
          </Pressable>
          <Button label={'Read ' + pretty(k)} icon={BookOpen} on={() => go('Reader', { key: k })} />
          <View style={s.row}>
            <Button
              flex
              kind="soft"
              label="Customise"
              icon={Palette}
              on={() => go('Book designer', { key: k })}
            />
            <Button
              flex
              kind="soft"
              label="PDF proof"
              icon={Printer}
              on={() => go('Print edition', { key: k })}
            />
          </View>
        </>
      ) : (
        <Small>Your first entry makes a first edition. Start with a photo or a line.</Small>
      )}
      <Button
        kind="soft"
        icon={Images}
        label="Make a book from photos"
        on={() => go('Photo import')}
      />
      {j.drafts.length > 0 && (
        <>
          <H size={23}>Undated drafts</H>
          {j.drafts.map((e) => (
            <Box key={e.id}>
              <Row
                label={e.text || 'Date this photo'}
                thumb={
                  <View style={{ width: 65 }}>
                    <Picture e={e} height={65} />
                  </View>
                }
                on={() => go('Photo import', { list: [e] })}
              />
              <Button
                kind="danger"
                label="Remove draft"
                on={() =>
                  confirm(
                    'Delete draft?',
                    'This removes the saved copy.',
                    () => update({ ...j, drafts: j.drafts.filter((x) => x.id !== e.id) }),
                    'Remove',
                  )
                }
              />
            </Box>
          ))}
        </>
      )}
      {k && (
        <>
          <H size={22}>Make something</H>
          <View>
            <Row label="Memory film" icon={Movie} on={() => go('Film', { key: k })} />
            <Row label="Weekly postcard" icon={Mail} on={() => go('Postcard', { key: k })} />
            <Row label="Physical book" icon={Printer} on={() => go('Physical book', { key: k })} />
          </View>
        </>
      )}
      <Row label="Gift a year" icon={Gift} on={() => go('Gift a year')} />
      {months.length > 1 && <H size={22}>Earlier editions</H>}
      <View>
        {months.slice(1).map((x) => (
          <Row
            label={pretty(x)}
            key={x}
            icon={BookMarked}
            hint={quantity(dates(pages(j, x, today)).length, 'day') + ' kept'}
            on={() => go('Reader', { key: x })}
          />
        ))}
      </View>
      {!!years.length && (
        <>
          <H size={22}>Yearbooks</H>
          {years.map((x) => (
            <Row
              key={x}
              icon={BookOpen}
              label={'A year in ' + x}
              on={() => go('Reader', { key: x })}
            />
          ))}
        </>
      )}
    </>
  )
}
/** A book cover, drawn from the shared page model like the PDF. */
export function Cover({ issue }: { issue: Issue }) {
  const { j } = useApp()
  return (
    <View
      style={{
        borderRadius: 6,
        borderTopRightRadius: 12,
        borderBottomRightRadius: 12,
        overflow: 'hidden',
        borderLeftWidth: 5,
        borderLeftColor: '#00000026',
        marginHorizontal: 6,
        boxShadow: '0 7px 15px #1c3f3424',
        alignSelf: 'center',
      }}
    >
      <BookPage issue={issue} index={0} palette={j.prefs.palette} />
    </View>
  )
}
export function Reader() {
  const { j, today, r, go, open } = useApp(),
    key = r.key!,
    issue = layout(j, key, today),
    [index, set] = useState(() => Number(get('page/' + j.id + key) || 0))
  const total = issue.book.pages.length,
    i = Math.max(0, Math.min(index, total - 1)),
    page = issue.book.pages[i]
  const { reduced } = useDesign(),
    direction = useRef(1)
  useEffect(() => void loadPrintFonts(), [])
  const turn = (n: number) => {
    direction.current = n
    feel.page()
    sound.page()
    const v = Math.max(0, Math.min(total - 1, i + n))
    set(v)
    put('page/' + j.id + key, String(v))
  }
  const onPage = page.kind === 'body' ? page.slots.map((s) => issue.items.find((e) => e.id === s.id)!).filter(Boolean) : []
  return (
    <>
      {issue.items.length ? (
        <>
          <Swipe change={turn}>
            <Motion.View
              key={i}
              entering={
                reduced
                  ? FadeIn.duration(150)
                  : (direction.current > 0 ? FadeInRight : FadeInLeft).duration(330)
              }
              style={{ boxShadow: '0 6px 16px #0a231525', borderRadius: 6, overflow: 'hidden' }}
            >
              <BookPage issue={issue} index={i} palette={j.prefs.palette} />
              {i === 0 && key.length === 7 && <Pressing period={key} days={issue.days} />}
            </Motion.View>
          </Swipe>
          <View style={s.between}>
            <Tool label="Previous page" icon={ChevronLeft} disabled={!i} on={() => turn(-1)} />
            <Pressable
              accessibilityLabel="Return to cover"
              style={[s.center, { minHeight: 48 }]}
              onPress={() => turn(-i)}
            >
              <T bold size={13} muted>
                {!i ? 'Cover · ' : ''}
                {i + 1} / {total}
              </T>
            </Pressable>
            <Tool
              label="Next page"
              icon={ChevronRight}
              disabled={i === total - 1}
              on={() => turn(1)}
            />
          </View>
          {onPage.map((e) => (
            <View key={e.id} style={{ gap: 6 }}>
              {e.media
                .filter((m) => m.kind === 'voice')
                .map((m) => (
                  <Sound key={m.file} media={m} />
                ))}
              <Button
                label={'Visit ' + pretty(e.date, true)}
                kind="link"
                on={() => open(j.entries.find((x) => x.id === e.id) || e)}
              />
            </View>
          ))}
        </>
      ) : (
        <Small>No included pages. Choose memories in the designer.</Small>
      )}
      <View style={s.row}>
        <Button
          flex
          kind="soft"
          label="Customise"
          icon={Palette}
          on={() => go('Book designer', { key })}
        />
        {!!issue.items.length && (
          <Button
            flex
            kind="soft"
            label="PDF proof"
            icon={Printer}
            on={() => go('Print edition', { key })}
          />
        )}
      </View>
      {!!issue.items.length && (
        <>
          <Button
            icon={Printer}
            label="Preview & export PDF"
            on={() => go('Print edition', { key })}
          />
          <Row label="Memory film" icon={Movie} on={() => go('Film', { key })} />
          <Row label="Cover and postcard" icon={Share2} on={() => go('Postcard', { key })} />
          <Row label="Physical book" icon={BookOpen} on={() => go('Physical book', { key })} />
          {key.length === 7 && <Playlist period={key} />}
        </>
      )}
    </>
  )
}
/** The book studio lives in src/design/BookStudio.tsx. */
export const Designer = BookStudio
export function Edition() {
  const { j, r, today, back, go } = useApp(),
    key = r.key!,
    issue = layout(j, key, today),
    physical = r.name === 'Physical book',
    sample = j.id === 'sample'
  const [size, select] = useState<'A4' | 'A5'>('A5'),
    [busy, setBusy] = useState(false),
    [msg, status] = useState('')
  const account = useAccount(),
    member = useMembership()
  const demo = !enabled && !sample && !physical
  const ticket =
      'edition/' +
      j.identity +
      '/' +
      (demo ? 'practice/' : enabled ? 'test/' + (account?.id || 'signed-out') + '/' : '') +
      key +
      '/' +
      size,
    [uri, file] = useState(findPDF(ticket)),
    [proof, show] = useState(''),
    [pageCount, count] = useState(0)
  const revision = JSON.stringify([issue.d, issue.style, issue.items])
  const [panel, openPanel] = useState(false)
  // Embed the book fonts in the PDF when they can be read (fallback stacks otherwise).
  useEffect(() => void loadPrintFonts(), [])
  const trialKey = ticket + '/test-state'
  const trial = demo ? get(trialKey) : ''
  useEffect(() => {
    openPanel(false)
    file(findPDF(ticket))
    show('')
    status('')
  }, [ticket, revision])
  const [percent, report] = useState<number>(),
    [step, label] = useState(''),
    [missing, setMissing] = useState('')
  const retryProof = useRef(true),
    working = useRef(false)
  async function generate(isProof: boolean, placeholder = false) {
    // A ref, not state: two quick taps arrive before React re-renders.
    if (working.current) return
    working.current = true
    retryProof.current = isProof
    report(0)
    label('')
    setMissing('')
    setBusy(true)
    try {
      const pdf = await makePDF(
        issue,
        isProof,
        size,
        isProof ? undefined : ticket,
        (p, text) => {
          report(p)
          if (text) label(text)
        },
        { placeholder },
      )
      report(100)
      if (isProof) {
        show(pdf.uri)
        count(pdf.pages)
      } else {
        file(pdf.uri)
        show(pdf.uri)
        count(pdf.pages)
        toast('Your PDF is ready', pdf.pages + ' pages · ' + size, 'success')
      }
      status(
        pdf.pages +
          ' pages · ' +
          size +
          (pdf.placeholders ? ' · ' + quantity(pdf.placeholders, 'photo') + ' shown as a placeholder' : ''),
      )
      // Android shows the PDF here with Save and Share. Elsewhere, hand it to the system.
      if (Platform.OS !== 'android') {
        try {
          await send(pdf.uri)
        } catch {
          status('The PDF is ready. Sharing failed. Reopen the saved copy to try again.')
        }
      }
    } catch (error) {
      feel.reject()
      const [stage, day] = String((error as Error).message).split('/')
      if (stage === 'image' && day && /^\d{4}-\d{2}-\d{2}$/.test(day)) setMissing(day)
      const reason: Record<string, string> = {
        upload: 'The cover photo could not be read. Choose it again or switch to the garden cover.',
        cover: 'The garden artwork could not be read. Try a photo cover.',
        image:
          day && /^\d{4}-\d{2}-\d{2}$/.test(day)
            ? 'The photo for ' + pretty(day) + ' is missing or unreadable.'
            : 'Review your photos.',
        print: 'Android could not render this book. Try again with fewer pages.',
        validate: 'The PDF did not pass its page check. Your previous export is safe.',
        storage: 'Could not store the PDF. Check available space.',
        large: 'This issue is too large to render safely. Choose fewer photos or a shorter period.',
      }
      status('PDF unavailable. ' + (reason[stage] || 'Try again. Your entries are unchanged.'))
    } finally {
      working.current = false
      setBusy(false)
    }
  }
  async function practice(action: TrialAction) {
    if (!demo || busy) return
    try {
      const next = trialStep(get(trialKey), action)
      put(trialKey, next)
      openPanel(false)
      if (next === 'approved') return await generate(false)
      status(
        next === 'pending'
          ? 'Test payment pending. Come back here to approve or cancel.'
          : action === 'decline'
            ? 'Test payment declined. No charge. Try again.'
            : action === 'restore'
              ? 'No test order for this edition and size.'
              : 'Test cancelled. No charge.',
      )
    } catch {
      status('Couldn’t save the test order. Check free space and try again.')
    }
  }
  async function deliver(recover = false) {
    setBusy(true)
    report(undefined)
    try {
      const info = recover ? await restore() : await refresh()
      if (!account || buyer()?.id !== account.id) return status('Check the signed-in account.')
      if (!active(info)) return status('No active Pro membership found for this account.')
      await generate(false)
    } catch (e) {
      status(billingError(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <Cover issue={issue} />
      <H size={24}>{physical ? 'Review your print proof' : 'Keep this edition'}</H>
      <Small>
        {quantity(issue.items.length, 'moment')} · {size === 'A5' ? '148 × 210' : '210 × 297'} mm ·
        Image detail depends on the saved files. Proofs carry a small label.
      </Small>
      <Choices options={['A5', 'A4']} set={(v) => !busy && select(v as 'A5' | 'A4')} value={size} />
      {busy && percent != null && (
        <VineProgress label={step || 'Pressing your flowers into the book…'} percent={percent} />
      )}
      <Button
        icon={Download}
        kind="soft"
        label={busy ? 'Preparing…' : proof ? 'Refresh PDF proof' : 'Open PDF proof'}
        disabled={busy || !issue.items.length}
        on={() => generate(true)}
      />
      {!!msg && (
        <Box>
          <T bold>{msg}</T>
          {msg.startsWith('PDF unavailable.') && missing ? (
            <>
              <Button
                label={'Review ' + pretty(missing, true)}
                kind="soft"
                disabled={busy}
                on={() => go('Memories', { date: missing })}
              />
              {retryProof.current && (
                <Button
                  label="Make a proof with a placeholder"
                  kind="soft"
                  disabled={busy}
                  on={() => generate(true, true)}
                />
              )}
            </>
          ) : (
            msg.startsWith('PDF unavailable.') && (
              <Button
                label="Try again"
                kind="soft"
                disabled={busy}
                on={() =>
                  enabled && !sample && !retryProof.current ? deliver() : generate(retryProof.current)
                }
              />
            )
          )}
        </Box>
      )}
      {!!proof && Platform.OS === 'android' && (
        <Proof key={proof} uri={proof} pages={pageCount} draft={proof !== uri} />
      )}
      {physical ? (
        <>
          {!sample && testing() ? (
            proof ? (
              <TrialPanel key={proof} kind="print" proof={proof} pages={pageCount} format={size} />
            ) : (
              <Small>Open the proof to enable a local test quote.</Small>
            )
          ) : (
            <Small>
              Print fulfilment is disconnected. You can review a proof here. No shipping details or
              payment are collected.
            </Small>
          )}
          <Button label="Edit pages" on={() => go('Book designer', { key })} />
        </>
      ) : (
        <>
          {sample ? (
            <>
              <Small>Sample edition · free to export. No payment or subscription.</Small>
              <Button disabled={busy} label="Save sample PDF" on={() => generate(false)} />
            </>
          ) : enabled && !account ? (
            <Box>
              <Small>
                Sign in with Google to use RevenueCat Test Store. Your proof stays free.
              </Small>
              <Button label="Open account" on={() => go('Account and export')} />
            </Box>
          ) : enabled ? (
            <Box>
              <Small>RevenueCat Test Store · {account?.email} · No real charges.</Small>
              {member ? (
                <Button
                  disabled={busy || !issue.items.length}
                  label="Make my PDF · included with Pro"
                  on={() => deliver()}
                />
              ) : (
                <Button label="Unlock with LittleDays Pro" disabled={busy} on={() => go('Pro')} />
              )}
              <Button
                label="Restore purchases and export"
                kind="soft"
                disabled={busy || !issue.items.length}
                on={() => deliver(true)}
              />
            </Box>
          ) : (
            <Box>
              <H size={21}>Practice checkout</H>
              <Small>
                On this device only · No charge or subscription. One test order covers this {size}{' '}
                issue, including edits. Your reader and archive are free.
              </Small>
              {trial === 'approved' ? (
                <T bold>Test order approved</T>
              ) : trial === 'pending' || panel ? (
                <>
                  <T bold>
                    {trial === 'pending' ? 'Awaiting test approval' : 'Confirm this test edition?'}
                  </T>
                  <Button
                    label="Approve test order"
                    disabled={busy}
                    on={() => practice('approve')}
                  />
                  {trial !== 'pending' && (
                    <Button
                      label="Simulate delay"
                      kind="soft"
                      disabled={busy}
                      on={() => practice('delay')}
                    />
                  )}
                  <Button
                    label="Simulate decline"
                    kind="soft"
                    disabled={busy}
                    on={() => practice('decline')}
                  />
                  <Button
                    label="Cancel test order"
                    kind="link"
                    disabled={busy}
                    on={() => practice('cancel')}
                  />
                </>
              ) : proof ? (
                <Button
                  label="Try test checkout"
                  disabled={busy}
                  on={() => {
                    status('')
                    openPanel(true)
                  }}
                />
              ) : (
                <Small>Open your free proof first to try checkout.</Small>
              )}
              <Button
                kind="soft"
                label="Restore test order and export"
                disabled={busy || !issue.items.length}
                on={() => practice('restore')}
              />
            </Box>
          )}
          {uri && (
            <Button
              disabled={busy}
              label="Reopen saved PDF"
              on={() =>
                confirm(
                  'Open the saved copy?',
                  'Earlier exports may contain memories you later hid, edited or removed.',
                  () => run(() => send(uri)),
                )
              }
            />
          )}
        </>
      )}
      {!physical && <WebBookCard period={key} />}
      <Button kind="link" label="Back to my free book" on={back} />
    </>
  )
}
