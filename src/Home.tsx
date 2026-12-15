import { Playlist } from './scene/WeatherUI'
import { sound } from './feel/sound'
import { googleReady, signIn, signInError, useAccount } from './account'
import { toast } from './design/Toast'
import { Hero, Sheet } from './design/Garden'
import { useCrystalInk } from './design/Crystal'
import { Results } from './ui'
import { feel } from './feel/haptics'
import { measured } from './design/DayCards'
import { Glass, SoftPhoto, Squish as Pressable, useDesign } from './design/base'
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated'
import { Consent } from './scene/WeatherUI'
import { quantity } from './journal'
import React, { useEffect, useState } from 'react'
import { Platform, View, Image, useWindowDimensions } from 'react-native'
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  BookOpen,
  Mail,
  Images,
  Plus,
  Sprout,
  CalendarDays,
  FolderOpen,
  Bell,
  Cloud,
  Send,
} from 'lucide-react-native'
import {
  T,
  H,
  Small,
  Button,
  Tool,
  Row,
  Flower,
  Meadow,
  s,
  useApp,
  useColor,
  Swipe,
  Picture,
  Chip,
} from './ui'
import {
  pretty,
  dates,
  at,
  month,
  countDays,
  pad,
  cover,
  available,
  visible,
  pages,
  unique,
} from './journal'
import { examples, photo } from './assets'
import { source } from './store'
import { startImport } from './compose'
import { DaySheet, DayUndo } from './design/DaySheet'
import { get, put } from './store'
export function Logo({ large = false }: { large?: boolean }) {
  return (
    <View style={[s.row, { gap: 4 }]}>
      <Flower size={large ? 32 : 24} />
      <T serif size={large ? 36 : 28} style={{ letterSpacing: large ? -1.9 : -1.3 }}>
        LittleDays
      </T>
    </View>
  )
}
export function Welcome() {
  const account = useAccount()
  const a = useApp(),
    { width, height } = useWindowDimensions(),
    h = Math.min(300, width * 0.7, height * 0.34),
    c = useColor()
  return (
    <View style={{ gap: height < 735 ? 12 : 18, paddingTop: 9 }}>
      <View style={s.center}>
        <Logo large />
      </View>
      {/* Two keepsake photos float over the living scene, like prints on the grass. */}
      <View style={{ height: h }}>
        {[0, 1].map((i) => (
          <Keepsake key={i} i={i} h={h} />
        ))}
      </View>
      <Glass radius={32} tint={c.dark ? '#10241bcc' : '#fffdf3d4'}>
        <View style={{ padding: 20, gap: 16 }}>
          <View style={{ gap: 8 }}>
            <T
              serif
              size={Math.min(41, width * 0.102)}
              style={{ lineHeight: Math.min(45, width * 0.112) }}
            >
              Keep the little{'\n'}things close.
            </T>
            <T muted size={17}>
              Save a photo or a line a day. Grow a garden and turn your month into a book.
            </T>
          </View>
          <View style={{ gap: 10 }}>
            <Button
              label="Plant my first day"
              icon={Sprout}
              on={() => {
                a.mode('personal')
                if (!a.j.entries.length) a.go('Add a memory', { date: a.today })
              }}
            />
            {Platform.OS !== 'web' && (
              <Button
                kind="link"
                label={googleReady && !account ? 'Continue with Google' : 'Account and profile'}
                on={() => {
                  if (googleReady && !account) {
                    void signIn()
                      .then((v) => {
                        if (v) a.mode('personal')
                      })
                      .catch((e) => toast('Couldn’t sign in', signInError(e), 'error'))
                  } else {
                    a.mode('personal')
                    a.go('Account and export')
                  }
                }}
              />
            )}
            <Button kind="soft" label="Look around a sample month" on={() => a.mode('sample')} />
          </View>
          <View style={[s.row, { justifyContent: 'center', gap: 18 }]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Make a book from photos"
              hitSlop={10}
              onPress={() => startImport(a)}
            >
              <Small>Book from photos</Small>
            </Pressable>
            <Small>·</Small>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Restore journal"
              hitSlop={10}
              onPress={() => a.go('Account and export')}
            >
              <Small>Restore a journal</Small>
            </Pressable>
          </View>
        </View>
      </Glass>
    </View>
  )
}
function Keepsake({ i, h }: { i: number; h: number }) {
  const { reduced } = useDesign(),
    v = useSharedValue(0)
  useEffect(() => {
    if (reduced) return
    v.value = withDelay(
      i * 900,
      withRepeat(withTiming(1, { duration: 4200, easing: Easing.inOut(Easing.sin) }), -1, true),
    )
  }, [reduced])
  const tilt = i ? 9 : -8
  const motion = useAnimatedStyle(() => ({
    transform: [
      { translateY: -6 * v.value },
      { rotate: tilt + (i ? -1.5 : 1.5) * v.value + 'deg' },
    ],
  }))
  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          left: i ? '46%' : '10%',
          top: i ? '20%' : '4%',
          width: '42%',
          backgroundColor: '#fffdf5',
          padding: 7,
          paddingBottom: 26,
          borderRadius: 4,
          boxShadow: '0 10px 24px #12291055',
        },
        motion,
      ]}
    >
      <Image
        source={examples[i]}
        accessibilityIgnoresInvertColors
        style={{ width: '100%', height: h * 0.52 }}
      />
    </Animated.View>
  )
}
export function MonthBar() {
  const { today, m, setM, go } = useApp(),
    c = useColor(),
    { width } = useWindowDimensions()
  return (
    <View style={s.between}>
      <Pressable
        style={[s.row, { gap: 3, flexShrink: 1 }]}
        accessibilityLabel={'Choose month, ' + pretty(m)}
        onPress={() => go('Garden archive')}
      >
        <H size={width < 355 ? 20 : 23}>
          {width < 355 ? pretty(m, true) + ' ' + m.slice(0, 4) : pretty(m)}
        </H>
        <ChevronDown size={17} color={c.ink} />
      </Pressable>
      <View style={s.row}>
        <Tool label="Previous month" icon={ChevronLeft} on={() => setM(month(m, -1))} />
        <Tool label="Next month" icon={ChevronRight} on={() => setM(month(m, 1))} />
      </View>
    </View>
  )
}
export function Home({ garden = false }: { garden?: boolean }) {
  const { today, now, m, setM, j, go, root, r } = useApp(),
    // Everything below sits on the crystal sheet, so it uses its light ink.
    c = useCrystalInk()
  const [sheet, openSheet] = useState('')
  const [futureHint, seeHint] = useState(() => !get('hint/future'))
  const [gardenHint, seeGardenHint] = useState(() => !get('hint/garden'))
  const [list, showList] = useState(false)
  const saved = r.key && r.newDay !== undefined ? r.date : undefined
  const days = dates(j.entries, m),
    start = (at(m + '-01').getDay() + 6) % 7,
    count = countDays(m)
  const letter = available(j, visible(j, today)).find((l) => l.due <= now && !l.replies.length)
  const goto = (d: string) => go('Memories', { date: d })
  const issue = pages(j, m, today).length ? m : month(m, -1)
  const recent = visible(j, today)
    .filter((e) => e.date.startsWith(m))
    .slice(-3)
    .reverse()
  return (
    <View style={{ gap: 4 }}>
      <Hero days={days} garden={garden} />
      <Sheet>
        <MonthBar />
        {m !== month(today) && (
          <View style={s.wrap}>
            <Chip label="Today" on={() => setM(month(today))} />
          </View>
        )}
        <Swipe
          change={(n) => {
            feel.tick()
            sound.tick()
            setM(month(m, n))
          }}
        >
          {garden ? (
            <View style={s.stack}>
              {gardenHint && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Got it. Tap a day to add or revisit it."
                  onPress={() => {
                    put('hint/garden', '1')
                    seeGardenHint(false)
                  }}
                >
                  <Small>
                    Every kept day grows something. Tap a day to add or revisit it. ✕
                  </Small>
                </Pressable>
              )}
              <Chip
                label={list ? 'Hide date list' : 'Show dates as a list'}
                active={list}
                on={() => showList(!list)}
              />
              {list && (
                <View style={s.wrap}>
                  {days.map((d) => (
                    <Pressable
                      accessibilityLabel={pretty(d)}
                      key={d}
                      style={[
                        s.center,
                        { width: 54, padding: 7, borderRadius: 14, backgroundColor: c.tile },
                      ]}
                      onPress={() => goto(d)}
                    >
                      <Flower day={+d.slice(-2)} size={25} palette={j.prefs.palette} />
                      <T bold size={14}>
                        {+d.slice(-2)}
                      </T>
                    </Pressable>
                  ))}
                </View>
              )}
              {!!pages(j, m, today).length && (
                <Row
                  label="Read this month’s book"
                  icon={BookOpen}
                  on={() => go('Reader', { key: m })}
                />
              )}
              <Row label="Garden archive" icon={CalendarDays} on={() => go('Garden archive')} />
            </View>
          ) : (
            <View>
              <View style={{ flexDirection: 'row', marginBottom: 5 }}>
                {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((x) => (
                  <T key={x} size={12} muted bold style={{ flex: 1, textAlign: 'center' }}>
                    {x}
                  </T>
                ))}
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                {Array.from({ length: start + count }, (_, i) => {
                  const n = i - start + 1,
                    d = m + '-' + pad(n),
                    e = cover(j, d),
                    num = j.entries.filter((x) => x.date === d).length,
                    current = d === today,
                    future = d > today,
                    sealed = j.letters.some((l) => !l.replies.length && l.due.slice(0, 10) === d && l.due > now),
                    justSaved = d === saved,
                    p = e && photo(e)
                  return (
                    <View
                      key={i}
                      style={{ width: '14.2857%', padding: 2, minHeight: 48, aspectRatio: 1 }}
                    >
                      {n >= 1 && (
                        <Pressable
                          accessibilityLabel={
                            pretty(d) +
                            ', ' +
                            (num
                              ? num + (num === 1 ? ' memory' : ' memories')
                              : sealed
                                ? 'a sealed letter opens'
                                : future
                                  ? 'Write a letter'
                                  : 'Add a memory')
                          }
                          accessibilityRole="button"
                          accessibilityHint={
                            num && !j.sensitive.includes(d) ? 'Long press for day options' : undefined
                          }
                          delayLongPress={450}
                          onLongPress={
                            num && !future && !j.sensitive.includes(d)
                              ? () => {
                                  feel.longPress()
                                  openSheet(d)
                                }
                              : undefined
                          }
                          onPress={(ev) =>
                            go(e ? 'Memories' : sealed ? 'Time capsules' : future ? 'Write a letter' : 'Add a memory', {
                              date: d,
                              origin: measured(ev, p?.file),
                            })
                          }
                          style={[
                            s.grow,
                            s.center,
                            {
                              overflow: 'hidden',
                              borderRadius: 50,
                              boxShadow: justSaved
                                ? '0 0 12px #f0b54acc'
                                : current
                                  ? '0 0 9px #c1a3479a'
                                  : undefined,
                              borderWidth: current || justSaved ? 2 : 0,
                              borderColor: justSaved ? '#f6c460' : '#ffffffd9',
                              // Future dates are letters, not empty days: dim them clearly.
                              opacity: future && !sealed ? 0.42 : 1,
                              backgroundColor: e || current ? c.tint : 'transparent',
                            },
                          ]}
                        >
                          {p ? (
                            <SoftPhoto
                              source={source(p.file)}
                              style={[s.fill, { width: '100%', height: '100%' }]}
                            />
                          ) : e ? (
                            <View style={s.fill}>
                              <Picture e={e} height={40} />
                            </View>
                          ) : null}
                          {(j.prefs.labels || current || num > 1) && (
                            <View
                              style={
                                e
                                  ? {
                                      position: 'absolute',
                                      alignSelf: 'center',
                                      bottom: 2,
                                      borderRadius: 7,
                                      paddingHorizontal: 4,
                                      backgroundColor: '#102a24b3',
                                    }
                                  : undefined
                              }
                            >
                              <T
                                size={e ? 11 : 14}
                                bold={current || !!e}
                                color={e ? 'white' : future ? c.sub : c.ink}
                              >
                                {j.prefs.labels || current ? n : ''}
                                {num > 1 ? ' ·' + num : current && !e ? ' +' : ''}
                              </T>
                              {future && !sealed && n % 7 === 0 && (
                                <Mail size={9} color={c.sub} style={{ alignSelf: 'center' }} />
                              )}
                            </View>
                          )}
                          {sealed && (
                            <View
                              pointerEvents="none"
                              style={{
                                position: 'absolute',
                                bottom: 3,
                                alignSelf: 'center',
                                width: 17,
                                height: 17,
                                borderRadius: 9,
                                alignItems: 'center',
                                justifyContent: 'center',
                                backgroundColor: '#f6e7c8',
                                borderWidth: 1,
                                borderColor: '#b7863f',
                              }}
                            >
                              <Mail size={10} color="#7a4b14" strokeWidth={2.2} />
                            </View>
                          )}
                        </Pressable>
                      )}
                    </View>
                  )
                })}
              </View>
            </View>
          )}
        </Swipe>
        {sheet && <DaySheet date={sheet} close={() => openSheet('')} />}
        <DayUndo />
        {!garden && futureHint && m === month(today) && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Dismiss hint: tap a future date to write a letter to yourself"
            onPress={() => {
              put('hint/future', '1')
              seeHint(false)
            }}
          >
            <Small>
              Faded dates are still to come. Tap one to write a letter to your future self. ✕
            </Small>
          </Pressable>
        )}
        <Button
          icon={Plus}
          label="Save today’s memory"
          on={() => go('Add a memory', { date: today })}
        />
        {!garden && <Consent />}
        {garden && (
          <T size={14} bold>
            {quantity(days.length, 'day')} kept
          </T>
        )}
        {garden && <Playlist period={m} />}
        {garden && !days.length && (
          <Button kind="soft" icon={Images} label="Bring in photos" on={() => go('Photo import')} />
        )}
        {garden && (
          <View>
            {letter && (
              <Row
                icon={Mail}
                label="A letter from your past"
                hint={pretty(letter.written) + '  ·  Ready to open'}
                on={() => go('Open a letter', { key: letter.id })}
              />
            )}
            {!!pages(j, issue, today).length && (
              <Row
                icon={BookOpen}
                label={'Open your ' + pretty(issue).split(' ')[0] + ' book'}
                hint={quantity(dates(pages(j, issue, today)).length, 'day') + ' inside'}
                on={() => go('Reader', { key: issue })}
              />
            )}
            {!days.length && !!dates(j.entries, month(m, -1)).length && (
              <Row
                icon={Sprout}
                label="Last month’s garden"
                on={() => {
                  setM(month(m, -1))
                  root('Garden')
                }}
              />
            )}
          </View>
        )}
      </Sheet>
    </View>
  )
}
export function Archive() {
  const { m, j, setM, root } = useApp(),
    [year, set] = useState(+m.slice(0, 4))
  return (
    <>
      <View style={s.between}>
        <Tool icon={ArrowLeft} label="Previous year" on={() => set(year - 1)} />
        <H>{year}</H>
        <Tool icon={ArrowRight} label="Next year" on={() => set(year + 1)} />
      </View>
      <View style={[s.wrap, { justifyContent: 'space-between', rowGap: 20 }]}>
        {Array.from({ length: 12 }, (_, i) => {
          const k = year + '-' + pad(i + 1),
            days = dates(j.entries, k)
          return (
            <Pressable
              key={k}
              accessibilityLabel={pretty(k) + ' garden'}
              style={{ width: '48%', gap: 4 }}
              onPress={() => {
                setM(k)
                root('Garden')
              }}
            >
              <Meadow days={days} height={90} art />
              <T bold>
                {pretty(k, true)} · {days.length}
              </T>
            </Pressable>
          )
        })}
      </View>
    </>
  )
}
export function Saved() {
  const { j, r, go, root, setM } = useApp(),
    e = j.entries.find((x) => x.id === r.key)
  if (!e) return null
  const m = month(e.date)
  return (
    <>
      <H size={33}>{r.newDay ? 'A new flower!' : 'Another moment saved'}</H>
      <Small>
        {pretty(e.date)} ·{' '}
        {r.newDay
          ? 'Your garden has grown by one day.'
          : 'One flower holds every moment from this day.'}
      </Small>
      <Meadow
        days={dates(j.entries, m)}
        period={m}
        grow={r.newDay ? e.date : undefined}
        open={() => {
          setM(m)
          root('Garden')
        }}
      />
      <View>
        <Row
          icon={FolderOpen}
          label="Read this day"
          hint={e.text}
          on={() => go('Memories', { date: e.date })}
        />
        <Row
          icon={Send}
          label="Bring this back to me"
          on={() => go('Write a letter', { key: e.id })}
        />
        <Row icon={Bell} label="Set a gentle reminder" on={() => go('Reminders')} />
        <Row icon={Cloud} label="Keep a backup" on={() => go('Account and export')} />
      </View>
      <Button
        label="Return home"
        on={() => {
          setM(m)
          root('Home')
        }}
      />
    </>
  )
}
