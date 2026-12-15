import React, { useEffect, useRef, useState } from 'react'
import { AccessibilityInfo, AppState, Platform, View, type TextInputInstance } from 'react-native'
import { requireOptionalNativeModule } from 'expo'
import { AudioModule } from 'expo-audio'
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated'
import { Mic, Square, Undo2, X } from 'lucide-react-native'
import { Glass, Squish, useDesign } from './design/base'
import { Button, Chip, Small, T, s, useColor } from './ui'
import {
  LANGUAGES,
  defaultLang,
  dictationProblem,
  insertSpoken,
  langName,
  languageMissing,
  route,
  undoSpoken,
  type Lang,
  type Selection,
  type Spoken,
  type Support,
} from './capture'

type Status = { available: boolean; onDevice: boolean; device: string; sdk: number }
type Event = {
  session: number
  type: 'ready' | 'speech' | 'quiet' | 'partial' | 'final' | 'error' | 'end'
  text?: string
  code?: number
}
type Native = {
  status(): Promise<Status>
  support(tag: string): Promise<Support>
  start(tag: string, onDevice: boolean, id: number): Promise<{ session: number; onDevice: boolean }>
  stop(id: number): Promise<void>
  cancel(id: number): Promise<void>
  addListener(name: 'onDictation', fn: (e: Event) => void): { remove(): void }
}
const native =
  Platform.OS === 'android' ? requireOptionalNativeModule<Native>('LittleDictation') : null

// Remembered for this app session only.
let chosen: Lang | undefined
const agreed = new Set<string>()
const supportCache = new Map<string, Support>()
let counter = 0

export type DictateControl = { halt: () => Promise<void> }
type Phase = 'idle' | 'checking' | 'consent' | 'starting' | 'listening' | 'finishing'

/**
 * "Dictate text": speech to text into the composer, at the cursor, once.
 * Android only. Web and iOS keep the keyboard's own dictation.
 */
export function Dictate({
  text,
  setText,
  selection,
  input,
  blocked,
  listening,
  control,
}: {
  text: string
  setText: (t: string) => void
  selection: React.MutableRefObject<Selection | undefined>
  input: React.RefObject<TextInputInstance | null>
  blocked: boolean
  listening: (on: boolean) => void
  control: React.MutableRefObject<DictateControl | undefined>
}) {
  const c = useColor()
  const [phase, setPhase] = useState<Phase>('idle'),
    [lang, pickLang] = useState<Lang>(chosen ?? 'en-GB'),
    [langs, showLangs] = useState(false),
    [partial, setPartial] = useState(''),
    [note, setNote] = useState(''),
    [consent, ask] = useState<'online' | 'fallback'>('online'),
    [last, remember] = useState<Spoken>()
  const textRef = useRef(text),
    session = useRef(0),
    done = useRef(true),
    stopping = useRef(false),
    heard = useRef(''),
    phaseRef = useRef<Phase>('idle'),
    statusRef = useRef<Status | undefined>(undefined),
    deviceRef = useRef(false),
    ended = useRef<(() => void) | undefined>(undefined)
  textRef.current = text
  const go = (p: Phase) => {
    phaseRef.current = p
    setPhase(p)
  }
  const active = phase === 'starting' || phase === 'listening' || phase === 'finishing'
  useEffect(() => listening(active), [active])

  function insert(words: string) {
    const result = insertSpoken(textRef.current, selection.current, words)
    if (result.after === result.before) {
      setNote('Didn’t catch any words. Your writing is unchanged.')
      return
    }
    setText(result.text)
    textRef.current = result.text
    remember(result)
    selection.current = { start: result.cursor, end: result.cursor }
    setNote('Added to your words. You can edit them.')
    AccessibilityInfo.announceForAccessibility('Added: ' + words)
    setTimeout(() => {
      try {
        input.current?.setSelection(result.cursor, result.cursor)
      } catch {}
    }, 60)
  }
  function finish() {
    stopping.current = false
    heard.current = ''
    setPartial('')
    if (phaseRef.current !== 'consent') go('idle')
    ended.current?.()
    ended.current = undefined
  }

  // One listener for the screen's life. Events from older sessions are ignored.
  useEffect(() => {
    if (!native) return
    const sub = native.addListener('onDictation', (e) => {
      if (e.session !== session.current) return
      if (e.type === 'ready' || e.type === 'speech') {
        if (phaseRef.current === 'starting') go('listening')
      } else if (e.type === 'partial') {
        if (done.current) return
        heard.current = e.text || ''
        setPartial(heard.current)
      } else if (e.type === 'final') {
        if (done.current) return
        done.current = true
        insert(e.text?.trim() || (stopping.current ? heard.current : ''))
      } else if (e.type === 'error') {
        if (done.current) return
        done.current = true
        if (stopping.current && heard.current.trim()) insert(heard.current)
        else if (
          languageMissing(e.code) &&
          deviceRef.current &&
          statusRef.current?.available &&
          route(lang, false, supportCache.get(lang)) !== 'none'
        ) {
          ask('fallback')
          go('consent')
        } else setNote(dictationProblem(e.code, lang))
      } else if (e.type === 'end') finish()
    })
    return () => sub.remove()
  }, [lang])

  // Screen exit: throw the session away; nothing can be inserted any more.
  useEffect(
    () => () => {
      const id = session.current
      session.current = 0
      if (id && !done.current) void native?.cancel(id).catch(() => {})
    },
    [],
  )

  async function stop() {
    const id = session.current
    if (!id || done.current) return
    stopping.current = true
    go('finishing')
    await native?.stop(id).catch(() => {})
    // Some engines never answer a stop. Keep what was shown, then let go of the mic.
    setTimeout(() => {
      if (session.current !== id || done.current) return
      done.current = true
      void native?.cancel(id).catch(() => {})
      if (heard.current.trim()) insert(heard.current)
      finish()
    }, 4000)
  }
  function cancel() {
    const id = session.current
    session.current = 0
    done.current = true
    if (id) void native?.cancel(id).catch(() => {})
    setNote('Dictation cancelled. Your writing is unchanged.')
    finish()
    go('idle')
  }
  // Interruption (Voice note, camera, leaving the app): keep what was heard, free the mic.
  async function halt() {
    if (!session.current || done.current) {
      const p: Phase = phaseRef.current
      if (p === 'consent' || p === 'checking') go('idle')
      return
    }
    const wait = new Promise<void>((resolve) => {
      ended.current = resolve
      setTimeout(resolve, 1500)
    })
    await stop()
    await wait
    if (session.current && !done.current) {
      const id = session.current
      done.current = true
      void native?.cancel(id).catch(() => {})
      if (heard.current.trim()) insert(heard.current)
      finish()
    }
  }
  control.current = { halt }
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') void halt()
    })
    return () => sub.remove()
  }, [])
  useEffect(() => {
    if (blocked) void halt()
  }, [blocked])

  async function begin(onDevice: boolean, tag: Lang = lang) {
    if (!native) return
    const id = ++counter
    session.current = id
    done.current = false
    stopping.current = false
    heard.current = ''
    deviceRef.current = onDevice
    setPartial('')
    setNote('')
    go('starting')
    AccessibilityInfo.announceForAccessibility('Listening in ' + langName(tag))
    try {
      const r = await native.start(tag, onDevice, id)
      deviceRef.current = r.onDevice
      if (session.current === id && phaseRef.current === 'starting') go('listening')
    } catch (err) {
      if (session.current !== id) return
      done.current = true
      session.current = 0
      const code = String((err as { code?: string })?.code || '')
      if (code === 'NO_ON_DEVICE' && statusRef.current?.available) {
        ask('fallback')
        go('consent')
        return
      }
      setNote(
        code === 'UNAVAILABLE'
          ? 'This phone has no speech recogniser. Use the mic on your keyboard instead.'
          : 'Dictation couldn’t start. Your writing is unchanged.',
      )
      go('idle')
    }
  }
  const checking = () => phaseRef.current === 'checking'
  async function open() {
    if (phaseRef.current !== 'idle' || blocked) return
    setNote('')
    showLangs(false)
    if (!native) {
      setNote('Dictation needs the LittleDays app build. Use the mic on your keyboard instead.')
      return
    }
    go('checking')
    try {
      const status = statusRef.current ?? (await native.status())
      statusRef.current = status
      if (!chosen) {
        chosen = defaultLang(status.device)
        pickLang(chosen)
      }
      const tag = chosen ?? lang
      if (!status.available && !status.onDevice) {
        setNote(
          'This phone has no speech recogniser. Tap the mic on your keyboard to dictate instead.',
        )
        return go('idle')
      }
      if (!(await AudioModule.requestRecordingPermissionsAsync()).granted) {
        setNote(
          'Microphone access is off, so nothing was recorded. Your writing is unchanged. The mic on your keyboard may still work.',
        )
        return go('idle')
      }
      if (!checking()) return
      let support = supportCache.get(tag)
      if (!support) {
        support = await native.support(tag).catch(() => ({ known: false }))
        supportCache.set(tag, support)
      }
      if (!checking()) return
      const way = route(tag, status.onDevice, support)
      if (way === 'none' || (way === 'online' && !status.available)) {
        setNote(
          langName(tag) +
            ' dictation isn’t offered on this phone. Choose another language or use the mic on your keyboard.',
        )
        return go('idle')
      }
      if (way === 'online' && !agreed.has(tag)) {
        ask('online')
        return go('consent')
      }
      await begin(way !== 'online', tag)
    } catch {
      setNote('Dictation couldn’t start. Your writing is unchanged.')
      go('idle')
    }
  }

  if (Platform.OS !== 'android') return null
  const undoable = !!last && undoSpoken(text, last) !== undefined
  const busyNow = phase === 'checking' || active
  return (
    <View style={{ gap: 8 }}>
      {phase === 'consent' ? (
        <Glass radius={24}>
          <View style={{ padding: 15, gap: 10 }}>
            <T bold>Use online speech for {langName(lang)}?</T>
            <Small>
              {consent === 'fallback'
                ? langName(lang) + ' isn’t available offline on this phone. '
                : ''}
              Your phone’s speech service will send what you say over the internet to turn it into
              text. LittleDays keeps no recording, only the words you choose to save.
            </Small>
            <View style={s.row}>
              <Button
                flex
                label="Continue"
                on={() => {
                  agreed.add(lang)
                  void begin(false)
                }}
              />
              <Button
                flex
                kind="soft"
                label="Not now"
                on={() => {
                  setNote('Nothing was recorded. Your writing is unchanged.')
                  go('idle')
                }}
              />
            </View>
          </View>
        </Glass>
      ) : active ? (
        <Glass radius={24} tint={c.dark ? '#183528ee' : '#fffdf1ee'}>
          <View
            style={{ padding: 15, gap: 10 }}
            accessibilityLiveRegion="polite"
            accessible={false}
          >
            <View style={s.row}>
              <Pulse on={phase === 'listening'} />
              <T bold style={s.grow}>
                {phase === 'starting'
                  ? 'Starting…'
                  : phase === 'finishing'
                    ? 'Finishing…'
                    : 'Listening · ' + langName(lang)}
              </T>
            </View>
            <T
              size={17}
              color={partial ? c.ink : c.sub}
              style={{ fontStyle: partial ? 'normal' : 'italic', writingDirection: 'auto' }}
            >
              {partial || 'Start speaking. Words appear here first.'}
            </T>
            <View style={s.row}>
              <Button
                flex
                icon={Square}
                label="Stop"
                disabled={phase === 'finishing'}
                on={() => void stop()}
              />
              <Button flex kind="soft" icon={X} label="Cancel" on={cancel} />
            </View>
          </View>
        </Glass>
      ) : (
        <View style={s.wrap}>
          <Squish
            accessibilityLabel={'Dictate text in ' + langName(lang)}
            accessibilityHint="Turns your speech into text at the cursor. No audio is saved."
            accessibilityState={{ busy: busyNow, disabled: blocked }}
            disabled={blocked || busyNow}
            onPress={() => void open()}
            style={[
              s.row,
              {
                gap: 8,
                minHeight: 48,
                paddingHorizontal: 14,
                borderRadius: 24,
                backgroundColor: c.tint,
                opacity: blocked ? 0.46 : 1,
              },
            ]}
          >
            <Mic size={20} color={c.dark ? c.ink : c.action} />
            <T bold size={15} color={c.dark ? c.ink : c.action}>
              {phase === 'checking' ? 'Getting ready…' : 'Dictate text'}
            </T>
          </Squish>
          <Chip
            label={langName(lang)}
            active={langs}
            on={() => showLangs(!langs)}
          />
        </View>
      )}
      {langs && !active && phase !== 'consent' && (
        <View style={s.wrap} accessibilityLabel="Dictation language">
          {LANGUAGES.map((l) => (
            <Chip
              key={l.tag}
              label={l.name}
              active={l.tag === lang}
              on={() => {
                chosen = l.tag
                pickLang(l.tag)
                showLangs(false)
              }}
            />
          ))}
        </View>
      )}
      {!!note && !active && phase !== 'consent' && (
        <View style={s.between}>
          <View style={s.grow}>
            <Small>{note}</Small>
          </View>
          {undoable && (
            <Button
              kind="link"
              icon={Undo2}
              label="Undo"
              on={() => {
                const before = undoSpoken(textRef.current, last)
                if (before === undefined) return
                setText(before)
                textRef.current = before
                remember(undefined)
                selection.current = undefined
                setNote('Dictated words removed.')
              }}
            />
          )}
        </View>
      )}
    </View>
  )
}
function Pulse({ on }: { on: boolean }) {
  const c = useColor(),
    { reduced } = useDesign(),
    v = useSharedValue(1)
  useEffect(() => {
    v.value = on && !reduced ? withRepeat(withTiming(0.45, { duration: 600 }), -1, true) : 1
  }, [on, reduced])
  const style = useAnimatedStyle(() => ({ opacity: v.value }))
  return (
    <Animated.View
      style={[
        style,
        { width: 14, height: 14, borderRadius: 7, backgroundColor: on ? '#d8432f' : c.sub },
      ]}
    />
  )
}
