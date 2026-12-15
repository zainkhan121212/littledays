import React, { useState, useRef, useEffect } from 'react'
import { View, Switch, Linking } from 'react-native'
import { Cloud, CloudRain, CloudFog, CloudSnow, Sun, Music2 } from 'lucide-react-native'
import { T, H, Button, Small, Box, useApp, s, useColor, run, message, Field } from '../ui'
import { Squish, Glass } from '../design/base'
import { type Memory, pages, pretty } from '../journal'
import { type Weather } from './moment'
import { auto, choose, weatherOf, names, spotify } from './weather'
import { cityAt, locate, lookup, waitTime } from './service'
import { useSky } from './Scene'
import { feel } from '../feel/haptics'
import { sound } from '../feel/sound'
export function Consent({ setting = false }: { setting?: boolean }) {
  const { j, update } = useApp(),
    [busy, set] = useState(false),
    p = j.prefs
  const live = useRef(true),
    latest = useRef(j)
  latest.current = j
  useEffect(() => {
    live.current = true
    return () => {
      live.current = false
    }
  }, [])
  if (j.id === 'sample')
    return setting ? (
      <Box>
        <T bold>Local weather</T>
        <Small>Location stays off in the sample journal.</Small>
      </Box>
    ) : null
  if (!setting && p.weatherAsked) return null
  async function change(next: boolean) {
    set(true)
    const allowed = next && !!(await locate(true))
    if (!live.current) return
    set(false)
    feel.toggle(allowed)
    sound.toggle()
    const v = latest.current
    update({
      ...v,
      entries: allowed
        ? v.entries
        : v.entries.map((e) => (e.needsWeather ? { ...e, needsWeather: undefined } : e)),
      prefs: { ...v.prefs, localWeather: allowed, weatherAsked: true },
    })
    if (next && !allowed)
      message(
        'Location unavailable',
        'You can try again in You → Feel. The sky will follow the time of day.',
      )
  }
  return (
    <Box>
      <View style={s.between}>
        <T bold style={s.grow}>
          {setting ? 'Local weather' : 'Let the sky match your weather?'}
        </T>
        {setting && (
          <Switch
            disabled={busy}
            accessibilityLabel="Local weather"
            value={!!p.localWeather}
            onValueChange={change}
          />
        )}
      </View>
      <Small>
        While you use LittleDays, Open-Meteo receives your approximate location rounded to two
        decimals and the date. You can choose the weather yourself.
      </Small>
      {!setting && (
        <>
          <Button
            disabled={busy}
            label={busy ? 'Finding your sky…' : 'Use my location'}
            on={() => change(true)}
          />
          <Button disabled={busy} label="Not now" kind="link" on={() => change(false)} />
        </>
      )}
    </Box>
  )
}
type Props = { e: Memory; patch: (v: Partial<Memory>) => void }
export const icons = { clear: Sun, cloudy: Cloud, rain: CloudRain, mist: CloudFog, snow: CloudSnow }
export function WeatherRow({ e, patch }: Props) {
  const { j, today } = useApp(),
    c = useColor(),
    { moment } = useSky()
  const [searching, search] = useState(false),
    [hintText, note] = useState('')
  const latest = useRef(e)
  latest.current = e
  useEffect(() => note(''), [e.date, e.weatherKind])
  async function find() {
    search(true)
    try {
      const place = await locate()
      const result = place && (await lookup(e.date, today, place))
      if (latest.current.date !== e.date || latest.current.weatherSource === 'user') return
      if (!result) {
        note(
          waitTime() > 0
            ? 'Weather checks are a minute apart. You can save now and we’ll try in the background.'
            : 'No reading available. You can still save your memory.',
        )
        return
      }
      const { weather, weatherKind, weatherSource, tempC, isDay } = auto(latest.current, result)
      patch({ weather, weatherKind, weatherSource, tempC, isDay })
    } finally {
      search(false)
    }
  }
  const enabled = j.prefs.localWeather && j.id !== 'sample',
    manual = e.weatherSource === 'user',
    hint = e.weatherKind || (e.weather ? weatherOf(e) : enabled ? moment.weather : undefined)
  return (
    <Box>
      <View style={s.between}>
        <H size={20}>Weather</H>
        <Small>
          {manual || (e.weather && !e.weatherSource) ? e.weather : enabled ? 'Auto' : 'Optional'}
        </Small>
      </View>
      <View style={s.between}>
        {(Object.keys(icons) as Weather[]).map((k) => {
          const Icon = icons[k],
            active = manual && k === e.weatherKind,
            found = !manual && e.weatherSource === 'auto' && k === e.weatherKind
          return (
            <Squish
              feedback="tick"
              key={k}
              accessibilityLabel={names[k]}
              accessibilityState={{ selected: active || found }}
              style={[
                s.center,
                {
                  height: 48,
                  width: 48,
                  borderRadius: 24,
                  backgroundColor: active ? c.action : c.tint,
                  borderWidth: found ? 2 : 0,
                  borderColor: c.action,
                },
              ]}
              onPress={() => patch(choose(active ? undefined : k))}
            >
              <Icon size={23} color={active ? 'white' : c.ink} />
            </Squish>
          )
        })}
      </View>
      {enabled && !manual && (!e.weather || e.weatherSource === 'auto') && (
        <Button
          kind="link"
          disabled={searching}
          label={
            searching
              ? 'Looking up weather…'
              : e.weatherSource === 'auto'
                ? e.weather + ' · ' + (e.tempC ?? '–') + ' °C · Refresh'
                : 'Look up weather'
          }
          on={() => run(find)}
        />
      )}
      {!!hintText && <Small>{hintText}</Small>}
      <T bold>What song sounds like today?</T>
      <Small>
        {[hint ? names[hint] : '', e.mood?.toLowerCase()].filter(Boolean).join(' and ') ||
          'A sound to bring you back here'}
      </Small>
      <View style={s.row}>
        <Field
          style={s.grow}
          label="Song"
          value={e.songTitle ?? e.song}
          set={(songTitle) => patch({ songTitle, song: songTitle })}
        />
        <Field
          style={s.grow}
          label="Artist"
          value={e.songArtist}
          set={(songArtist) => patch({ songArtist })}
        />
      </View>
    </Box>
  )
}
export function Coordinates({ e, patch }: Props) {
  const { j, today } = useApp()
  const [busy, work] = useState(false),
    [note, status] = useState(''),
    [suggest, set] = useState<{ city: string; lat: number; lng: number }>()
  const seq = useRef(0)
  useEffect(() => {
    seq.current++
    work(false)
    set(undefined)
    status('')
    return () => {
      seq.current++
    }
  }, [e.place, e.date, e.lat, e.lng])
  async function find() {
    if (busy) return
    const ticket = ++seq.current
    work(true)
    status('')
    set(undefined)
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      const result = await Promise.race([
        (async () => {
          const p = await locate(true, true)
          if (!p) return 'nofix' as const
          if (ticket !== seq.current) return
          const city = await cityAt(p)
          if (city) return { city, lat: p.lat, lng: p.lon }
        })(),
        new Promise<undefined>((resolve) => {
          timer = setTimeout(() => resolve(undefined), 15000)
        }),
      ])
      if (ticket !== seq.current) return
      if (result === 'nofix')
        status('Location is off or unavailable. Type a place, or allow approximate location and retry.')
      else if (result) set(result)
      else status('No city found. Type a place or try again.')
    } catch {
      if (ticket === seq.current) status('City lookup unavailable. You can still type a place.')
    } finally {
      clearTimeout(timer)
      if (ticket === seq.current) work(false)
    }
  }
  if (j.id === 'sample') return <Small>Type a place in the sample journal.</Small>
  return (
    <>
      <Small>
        {e.date === today
          ? 'Use an approximate location to find your city.'
          : 'This looks up where you are now. Check the city before adding it to a past day.'}
      </Small>
      <Button
        kind="soft"
        disabled={busy}
        label={busy ? 'Finding city…' : note ? 'Retry city lookup' : 'Use current place'}
        on={find}
      />
      {!!note && <Small>{note}</Small>}
      {suggest && (
        <Box>
          <T bold>{suggest.city}</T>
          <Button
            label="Use city only"
            on={() => {
              patch({ place: suggest.city, lat: undefined, lng: undefined })
              set(undefined)
            }}
          />
          <Button
            kind="soft"
            label="Include approximate map pin"
            on={() => {
              patch({ place: suggest.city, lat: suggest.lat, lng: suggest.lng })
              set(undefined)
            }}
          />
          <Button kind="link" label="Cancel" on={() => set(undefined)} />
        </Box>
      )}
      {e.lat !== undefined && (
        <Button
          kind="link"
          label="Remove map pin"
          on={() => patch({ lat: undefined, lng: undefined })}
        />
      )}
      {!!e.place && (
        <Button
          kind="link"
          label="Remove place"
          on={() => patch({ place: '', lat: undefined, lng: undefined })}
        />
      )}
    </>
  )
}
export function Song({ e, month = false }: { e: Memory; month?: boolean }) {
  const c = useColor(),
    title = e.songTitle || e.song
  if (!title?.trim()) return null
  const q = spotify(title, e.songArtist)
  return (
    <Glass>
      <View style={{ gap: 7, padding: 15 }}>
        <View style={s.row}>
          <Music2 color={c.ink} size={18} />
          <T bold>{month ? pretty(e.date, true) : 'Song of the day'}</T>
        </View>
        <H size={21}>{[title, e.songArtist].filter(Boolean).join(' · ')}</H>
        <Button
          kind="soft"
          label="Listen on Spotify"
          on={() =>
            run(async () => {
              try {
                if (await Linking.canOpenURL(q.app)) {
                  await Linking.openURL(q.app)
                  return
                }
              } catch {}
              await Linking.openURL(q.web)
            })
          }
        />
      </View>
    </Glass>
  )
}
export function Playlist({ period }: { period: string }) {
  const { j, today } = useApp(),
    songs = pages(j, period, today).filter((e) => e.songTitle || e.song)
  return songs.length ? (
    <>
      <H size={24}>{pretty(period, true)} playlist</H>
      {songs.map((e) => (
        <Song key={e.id} e={e} month />
      ))}
    </>
  ) : null
}
