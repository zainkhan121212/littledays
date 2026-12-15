import { feel } from './feel/haptics'
import { Glass } from './design/base'
import { VineProgress } from './design/Pressing'
import { useDesign, Squish as Pressable } from './design/base'
import { useQuiet } from './feel/sound'
import React, { useState, useRef, useEffect } from 'react'
import { View, Platform, Animated, AccessibilityInfo } from 'react-native'
import { captureRef } from 'react-native-view-shot'
import { usePro } from './usePro'
import { ChevronLeft, ChevronRight, Crown, Play, Pause, Share2, Volume2, VolumeX } from 'lucide-react-native'
import {
  T,
  H,
  Small,
  Button,
  Tool,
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
  Results,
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
  type Memory,
} from './journal'
import { layout } from './layout'
import { photo } from './assets'
import { send, localUri, retain } from './store'
import { getDocumentAsync } from 'expo-document-picker'
import { useVideoPlayer, VideoView } from 'expo-video'
import { selectFrames, musicClips } from './selections'
function Preview({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri)
  useQuiet(true)
  return (
    <VideoView
      style={{ height: 360, width: '100%' }}
      contentFit="contain"
      player={player}
      nativeControls
    />
  )
}
import { blob64, jpeg, saveMovie, findPDF, keepMovie } from './output'
import { Sound } from './Media'
import { Cover } from './Books'
import { nativeFilm, renderLocal } from './localFilm'
import { api, configured, token } from './cloud'
function useSelection(initial?: string) {
  const { r, j, today } = useApp(),
    period = r.key || month(today),
    [scope, set] = useState(initial || (period.length === 4 ? 'Year' : 'Issue'))
  const data = selectFrames(j, period, today, scope)
  return { period, scope, set, items: data }
}
export function Postcard() {
  const a = useApp(),
    { items, period, scope, set } = useSelection('Week'),
    [cover, show] = useState(false),
    [captions, write] = useState(false),
    [date, stamp] = useState(false),
    [place, locate] = useState(false),
    [blur, hide] = useState<string[]>([]),
    [chosen, choose] = useState(
      items
        .filter(photo)
        .slice(-3)
        .map((x) => x.id),
    ),
    [invite, ask] = useState(false)
  const [marks, mark] = useState<{ id: string; x: number; y: number }[]>([])
  const selected = items.filter((e) => chosen.includes(e.id)),
    ref = useRef<React.ElementRef<typeof View>>(null)
  async function capture() {
    return captureRef(ref, { format: 'png', quality: 1, width: 1440, result: 'tmpfile' })
  }
  return (
    <>
      <Choices
        options={['Postcard', 'Book cover']}
        value={cover ? 'Book cover' : 'Postcard'}
        set={(v) => show(v === 'Book cover')}
      />
      {!cover && (
        <Choices
          options={['Week', 'Issue']}
          value={scope}
          set={(v) => {
            set(v)
            choose(
              selectFrames(a.j, period, a.today, v)
                .filter(photo)
                .slice(-3)
                .map((x) => x.id),
            )
            mark([])
          }}
        />
      )}
      <View ref={ref} collapsable={false} style={{ backgroundColor: '#fffdf5', padding: 16, gap: 12 }}>
        {cover ? (
          <Cover issue={layout(a.j, period, a.today)} />
        ) : (
          <>
            <T serif size={28} color="#194736">
              A little piece of {pretty(period).split(' ')[0]}
            </T>
            {selected.map((e) => (
              <View key={e.id} style={{ gap: 5 }}>
                <Pressable
                  accessibilityLabel="Tap a face to cover it"
                  style={{ overflow: 'hidden', borderRadius: 4 }}
                  onPress={({ nativeEvent: { locationX: x, locationY: y } }) =>
                    mark((old) => [...old, { id: e.id, x, y }])
                  }
                >
                  <View pointerEvents="none">
                    <Picture e={e} height={210} radius={4} blur={blur.includes(e.id)} />
                    {marks
                      .filter((m) => m.id === e.id)
                      .map((m, i) => (
                        <View
                          key={i}
                          style={{
                            position: 'absolute',
                            left: m.x - 36,
                            top: m.y - 36,
                            width: 72,
                            height: 72,
                            borderRadius: 36,
                            backgroundColor: '#184838',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <T size={39} color="#ffdd94">
                            ✿
                          </T>
                        </View>
                      ))}
                  </View>
                </Pressable>
                {(date || place) && (
                  <T color="#365a49" size={13}>
                    {[date && pretty(e.date), place && e.place].filter(Boolean).join(' · ')}
                  </T>
                )}
                {captions && <T color="#163e32">{e.text}</T>}
              </View>
            ))}
            {invite && (
              <T size={12} color="#456553">
                Keep a little day of your own with LittleDays.
              </T>
            )}
          </>
        )}
      </View>
      {!cover && (
        <>
          <View style={s.wrap}>
            <Chip label="Captions" active={captions} on={() => write(!captions)} />
            <Chip label="Dates" active={date} on={() => stamp(!date)} />
            <Chip label="Places" active={place} on={() => locate(!place)} />
            <Chip label="Invitation" active={invite} on={() => ask(!invite)} />
          </View>
          {marks.length > 0 && (
            <Button kind="link" label="Undo last flower" on={() => mark(marks.slice(0, -1))} />
          )}
          <Small>
            Choose up to four photos. Tap a face above to cover it with a flower. Blur softens the whole
            picture. Review the exact image above before sharing.
          </Small>
          {items.filter(photo).map((e) => (
            <View key={e.id} style={s.row}>
              <View style={{ width: 48 }}>
                <Picture e={e} height={48} />
              </View>
              <Chip
                label={pretty(e.date, true)}
                active={chosen.includes(e.id)}
                on={() => {
                  const next = toggle(chosen, e.id)
                  if (next.length <= 4) choose(next)
                }}
              />
              {chosen.includes(e.id) && (
                <Chip label="Blur" active={blur.includes(e.id)} on={() => hide(toggle(blur, e.id))} />
              )}
            </View>
          ))}
        </>
      )}
      <Button
        icon={Share2}
        label="Save or share PNG"
        disabled={!cover && !selected.length}
        on={() => run(async () => send(await capture()))}
      />
      {a.j.id === 'personal' && configured && !!token() && (
        <Button
          kind="soft"
          disabled={!cover && !selected.length}
          label="Create a private link"
          on={() => run(async () => a.go('Private sharing', { key: await capture() }))}
        />
      )}
    </>
  )
}
export function Film() {
  const { go, j } = useApp(),
    { can } = usePro(),
    { items, period, scope, set } = useSelection(),
    [index, seek] = useState(0),
    [playing, play] = useState(false),
    [sound, mute] = useState(false),
    [seconds, time] = useState('3'),
    [omit, exclude] = useState<string[]>([]),
    [tint, color] = useState('Night'),
    [url, finished] = useState(''),
    [progress, status] = useState(''),
    [busy, render] = useState(false),
    controller = useRef<AbortController | null>(null)
  const { reduced } = useDesign()
  useQuiet(playing)
  const ticket = 'movie/' + j.identity + '/' + period + '/' + scope
  const [score, music] = useState(''),
    [musicName, name] = useState('')
  const selected = items.filter((e) => !omit.includes(e.id)),
    secondsEach = scope === 'One second a day' ? 1 : Number(seconds)
  const frames = score && sound ? musicClips(selected, score, secondsEach) : selected,
    i = Math.min(index, frames.length - 1),
    e = frames[i],
    duration = scope === 'One second a day' ? 1 : Number(seconds),
    opacity = useRef(new Animated.Value(1)).current
  useEffect(() => {
    finished('')
    status('')
    controller.current?.abort()
  }, [scope, seconds, sound, score, tint, omit])
  useEffect(() => {
    if (!playing || !frames.length) return
    const t = setTimeout(() => {
      if (i === frames.length - 1) play(false)
      else seek(i + 1)
    }, duration * 1000)
    return () => clearTimeout(t)
  }, [i, playing, duration, frames.length])
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (!reduce && !reduced && playing) {
        opacity.setValue(0.5)
        Animated.timing(opacity, { toValue: 1, duration: 300, useNativeDriver: true }).start()
      }
    })
  }, [i, playing])
  useEffect(() => () => controller.current?.abort(), [])
  function keep(uri: string) {
    keepMovie(ticket, uri)
    finished(uri)
    status('Film saved on this device.')
  }
  async function movie() {
    const abort = new AbortController()
    controller.current = abort
    render(true)
    finished('')
    play(false)
    try {
      if (nativeFilm) {
        keep(await renderLocal(frames, duration, sound, tint, abort.signal, status))
        return
      }
      const slides = []
      for (const f of frames) {
        if (abort.signal.aborted) throw Error()
        status('Preparing ' + (slides.length + 1) + ' of ' + frames.length)
        const p = photo(f),
          v = sound && f.media.find((x) => x.kind === 'voice')
        slides.push({
          photo: p ? await jpeg(p.file, 1080) : undefined,
          text: f.text,
          date: pretty(f.date),
          audio: v ? blob64(await localUri(v.file)) : undefined,
          start: v ? v.from : 0,
          end: v ? v.to : undefined,
        })
      }
      status('Rendering movie…')
      const result = await api('movie', { slides, seconds: duration, tint }, abort.signal)
      keep(saveMovie(result.file))
    } catch {
      if (!abort.signal.aborted) feel.reject()
      status(
        abort.signal.aborted ? 'Cancelled' : 'Couldn’t render this film. Try fewer moments or retry.',
      )
    } finally {
      render(false)
    }
  }
  const v = e?.media.find((x) => x.kind === 'voice')
  return (
    <>
      <Choices
        options={['Week', 'Issue', 'Year', 'One second a day']}
        value={scope}
        set={(x) => {
          set(x)
          seek(0)
          play(false)
        }}
      />
      {e && (
        <>
          <Animated.View
            style={{
              opacity,
              padding: 18,
              gap: 15,
              borderRadius: 20,
              backgroundColor: tint === 'Night' ? '#12211f' : '#684735',
            }}
          >
            {photo(e) && <Picture e={e} height={270} radius={5} contain />}
            <T color="#fffdf5" size={15}>
              {pretty(e.date)}
            </T>
            <T serif size={22} color="white">
              {e.text}
            </T>
            {sound && playing && v && <Sound key={v.file + i} media={v} auto />}
          </Animated.View>
          <View style={s.between}>
            <Tool label="Back one" icon={ChevronLeft} disabled={!i} on={() => seek(i - 1)} />
            <Tool
              icon={playing ? Pause : Play}
              label={playing ? 'Pause' : 'Play'}
              on={() => {
                if (!playing && i === frames.length - 1) seek(0)
                play(!playing)
              }}
            />
            <T>
              {i + 1} / {frames.length}
            </T>
            <Tool icon={sound ? Volume2 : VolumeX} label="Voice audio" on={() => mute(!sound)} />
            <Tool
              icon={ChevronRight}
              label="Next"
              disabled={i >= frames.length - 1}
              on={() => seek(i + 1)}
            />
          </View>
        </>
      )}
      {scope !== 'One second a day' && (
        <>
          <Small>Seconds per moment</Small>
          <Choices options={['1', '2', '3', '5', '8']} value={seconds} set={time} />
        </>
      )}
      <Choices options={['Night', 'Sepia']} value={tint} set={color} />
      {Platform.OS === 'android' && nativeFilm && (
        <>
          <Button
            kind="soft"
            label={score ? 'Remove soundtrack' : 'Choose my own soundtrack'}
            on={() =>
              run(async () => {
                play(false)
                if (score) {
                  music('')
                  name('')
                  mute(false)
                  return
                }
                const pick = await getDocumentAsync({ type: 'audio/*', copyToCacheDirectory: true })
                if (pick.canceled) return
                const clip = await retain(pick.assets[0].uri, 'voice')
                music(clip.file)
                name(pick.assets[0].name)
                mute(true)
              })
            }
          />
          <Small>
            {score
              ? musicName + ' · Replaces voice notes for this film.'
              : 'Choose audio you own or have permission to share.'}
          </Small>
        </>
      )}
      <Small>
        {sound ? (score ? 'Soundtrack included' : 'Voice notes included') : 'Muted'} · Tap a date to
        exclude it.
      </Small>
      <View style={s.wrap}>
        {items.map((x) => (
          <Chip
            key={x.id}
            label={pretty(x.date, true)}
            active={!omit.includes(x.id)}
            on={() => {
              exclude(toggle(omit, x.id))
              seek(0)
            }}
          />
        ))}
      </View>
      {!!progress &&
        (busy ? (
          <VineProgress
            label={progress}
            percent={
              progress.startsWith('Preparing ')
                ? Math.floor(((+progress.split(' ')[1] - 1) * 100) / +progress.split(' ')[3])
                : undefined
            }
          />
        ) : (
          <Glass>
            <View style={{ padding: 14, gap: 9 }}>
              <T>{progress}</T>
              {!!nativeFilm && progress.startsWith('Couldn’t render') && (
                <Button label="Try again" on={movie} />
              )}
            </View>
          </Glass>
        ))}
      {nativeFilm || (j.id === 'personal' && configured && token()) ? (
        busy ? (
          <Button label="Cancel render" on={() => controller.current?.abort()} />
        ) : (
          <Button
            label={can('film') ? 'Render MP4' : 'Save the film · with Pro'}
            icon={can('film') ? undefined : Crown}
            disabled={!frames.length}
            on={() =>
              !can('film')
                ? go('Pro')
                : nativeFilm
                  ? movie()
                  : confirm(
                    'Send these moments for rendering?',
                    frames.length +
                      ' selected captions, dates and pictures' +
                      (sound ? ' and their voice recordings' : '') +
                      ' will go to the configured film server. Temporary files are deleted after rendering.',
                    movie,
                    'Render',
                  )
            }
          />
        )
      ) : (
        <Small>
          MP4 export requires a connected film server and account. Playback stays on this device.
        </Small>
      )}
      {!busy && !url && findPDF(ticket) && (
        <Button
          kind="soft"
          label="Review last saved film"
          on={() =>
            confirm(
              'Open the saved copy?',
              'Earlier exports may contain memories you later hid, edited or removed.',
              () => {
                const file = findPDF(ticket)
                if (file) finished(file)
              },
            )
          }
        />
      )}
      {!!url && (
        <>
          <Preview uri={url} />
          <Button label="Open or share film" on={() => run(() => send(url))} />
        </>
      )}
    </>
  )
}
