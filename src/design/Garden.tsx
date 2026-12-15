import { Pressing } from './Pressing'
import { get, put } from '../store'
import React, { useEffect, useState } from 'react'
import { View, useWindowDimensions } from 'react-native'
import Svg, { Path, Ellipse } from 'react-native-svg'
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  withDelay,
  withSequence,
  FadeIn,
  FadeOut,
  FadeInDown,
  interpolate,
  cancelAnimation,
  withRepeat,
  Easing,
} from 'react-native-reanimated'
import { Mail, MoveUpRight, Paintbrush } from 'lucide-react-native'
import { T, s, useApp, useColor, Flower } from '../ui'
import { Planter } from './Planter'
import { streakOf, plus, at, cover, countDays, pad, pretty, quantity, month } from '../journal'
import { photo } from '../assets'
import { Crystal } from './Crystal'
import { Glass, Squish, useDesign } from './base'
import { useSky } from '../scene/Scene'
import { greeting } from '../scene/moment'
import { measured } from './DayCards'
import { ease } from './tokens'
import { feel } from '../feel/haptics'
import { sound } from '../feel/sound'
import { lookOf, chosen, THEMES } from '../month/look'
import { Vine } from '../month/Vine'
import { Fireflies } from '../month/Fireflies'
import { Tulips } from '../month/Tulips'
import { MonthPicture } from '../month/Picture'
const seen = new WeakSet<object>()
function Sprout({
  day,
  palette,
  grow,
  bud,
  size,
  sway = 0,
}: {
  day: number
  palette: string
  grow: boolean
  bud: boolean
  size: number
  sway?: number
}) {
  const { reduced } = useDesign(),
    v = useSharedValue(grow && !reduced ? 0 : 1),
    w = useSharedValue(0.5)
  // Wind: every flower sways from its stem on its own rhythm, harder in rain.
  useEffect(() => {
    if (!sway || reduced) {
      w.value = 0.5
      return
    }
    w.value = 0
    w.value = withDelay(
      (day * 137) % 900,
      withRepeat(
        withTiming(1, { duration: 1700 + (day % 5) * 240, easing: Easing.inOut(Easing.sin) }),
        -1,
        true,
      ),
    )
    return () => cancelAnimation(w)
  }, [sway, reduced, day])
  const wind = useAnimatedStyle(() => ({
    transform: [{ rotate: (w.value - 0.5) * 2 * sway + 'deg' }],
  }))
  useEffect(() => {
    if (grow && !reduced)
      v.value = withDelay(270, withTiming(1, { duration: 800, easing: ease.out }))
  }, [grow, reduced])
  const bloom = useAnimatedStyle(() => ({
    opacity: Math.min(1, v.value * 4),
    transform: [
      { translateY: (1 - v.value) * size * 0.65 },
      { scaleY: v.value },
      { scaleX: interpolate(v.value, [0, 0.55, 0.9, 1], [0.1, 0.16, 1.09, 1], 'clamp') },
    ],
  }))
  const petals = useAnimatedStyle(() => ({
    opacity: Math.sin(v.value * Math.PI),
    transform: [{ translateY: -v.value * size }, { rotate: v.value * 90 + 'deg' }],
  }))
  if (bud)
    return (
      <Animated.View style={[{ transformOrigin: '50% 100%' }, wind]}>
        <Svg width={size} height={size * 1.34} viewBox="0 0 40 55">
          <Path
            d="M21 53Q15 45 20 27M20 46Q4 46 5 35Q16 36 20 46"
            stroke="#355b38"
            fill="#6e9252"
            strokeWidth={2}
          />
          <Ellipse cx={20} cy={23} ry={9} rx={5} fill="#ecdaa0" />
          <Path d="M20 33Q10 29 12 21L20 28L28 19Q29 30 20 33" fill="#487441" />
        </Svg>
      </Animated.View>
    )
  return (
    <Animated.View style={[{ transformOrigin: '50% 100%' }, wind]}>
      <Animated.View style={bloom}>
        <Flower day={day} size={size} palette={palette} />
        {grow && !reduced && (
          <Animated.View style={[s.fill, petals]}>
            {[1, 2, 3, 4, 5].map((n) => (
              <View
                key={n}
                style={{
                  position: 'absolute',
                  left: n * 11 - 20,
                  top: (n % 2) * 15,
                  width: 7,
                  height: 10,
                  borderRadius: 5,
                  backgroundColor: n % 2 ? '#ffd37a' : '#f39b83',
                }}
              />
            ))}
          </Animated.View>
        )}
      </Animated.View>
    </Animated.View>
  )
}

export function Hero({ days, garden }: { days: string[]; garden: boolean }) {
  const { j, today, m, r, go, root } = useApp(),
    c = useColor(),
    { moment, still } = useSky(),
    { height, width } = useWindowDimensions(),
    { reduced } = useDesign()
  const [saved, show] = useState(
    () => r.newDay !== undefined && !seen.has(r) && r.date?.startsWith(m),
  )
  const [note] = useState(saved)
  useEffect(() => {
    if (saved) {
      seen.add(r)
      const id = setTimeout(() => show(false), 4850)
      return () => clearTimeout(id)
    }
  }, [saved])
  const list = garden
    ? Array.from({ length: countDays(m) }, (_, i) => m + '-' + pad(i + 1))
    : days
  const look = lookOf(j, m),
    theme = look.kind === 'theme' ? look.theme : 'garden',
    kept = new Set(days.map((d) => +d.slice(-2))),
    open = (d: string, ev: import('react-native').GestureResponderEvent) => {
      const e = cover(j, d)
      go(days.includes(d) ? 'Memories' : 'Add a memory', {
        date: d,
        origin: measured(ev, e ? photo(e)?.file : undefined),
      })
    },
    [asked, setAsked] = useState(() => !!get('look-asked/' + j.identity + '/' + m))
  const ask = garden && !asked && !chosen(j, m) && m === month(today) && !saved
  const token = 'pressed/' + j.identity + '/' + m
  const [ceremony] = useState(
    () => m + '-' + countDays(m) === today && !!days.length && !get(token),
  )
  useEffect(() => {
    if (ceremony) put(token, '1')
  }, [ceremony])
  const label = pretty(m).split(' ')[0],
    streak = garden ? streakOf(j.entries, today) : 0,
    columns = Math.max(3, Math.min(7, Math.floor((width - 64) / 48))),
    week = Array.from({ length: 7 }, (_, i) => plus(today, i - 6)),
    windy = still ? 0 : moment.weather === 'rain' || moment.weather === 'cloudy' ? 7 : 4
  return (
    <View
      style={{
        minHeight: garden
          ? 0
          : Math.max(
              150,
              Math.min(
                height * 0.27,
                height -
                  590 -
                  (j.id === 'sample' ? 34 : 0) -
                  (countDays(m) + ((at(m + '-01').getDay() + 6) % 7) > 35 ? 50 : 0),
                275,
              ),
            ),
        gap: 6,
      }}
    >
      <T
        serif
        size={garden ? 31 : 32}
        style={{ textShadowColor: c.dark ? '#0c1a18' : '#fff9dd', textShadowRadius: 12 }}
      >
        {garden ? label + ' garden' : greeting(moment.hour)}
      </T>
      {!garden && (
        <Squish
          accessibilityLabel="Open monthly garden"
          onPress={() => root('Garden')}
          style={{ alignSelf: 'flex-start' }}
        >
          <Glass radius={29}>
            <View style={[s.row, { paddingHorizontal: 14, minHeight: 46, gap: 6 }]}>
              <Flower size={17} day={3} />
              <Animated.View
                key={days.length}
                entering={reduced ? FadeIn.duration(150) : FadeInDown.duration(320)}
              >
                <T bold size={14}>
                  {quantity(days.length, 'flower')} in {label}
                </T>
              </Animated.View>
              {!garden && <MoveUpRight color={c.ink} size={15} />}
            </View>
          </Glass>
        </Squish>
      )}
      {garden && (
        <View style={[s.row, { gap: 8, marginTop: -2 }]}>
          <Squish accessibilityLabel={'Customise how ' + label + ' grows'} onPress={() => go('Customise month', { date: m + '-01' })}>
            <Glass radius={24}>
              <View style={[s.row, { paddingHorizontal: 14, minHeight: 44, gap: 7 }]}>
                <Paintbrush color={c.ink} size={16} />
                <T bold size={14}>
                  {look.kind === 'picture' ? 'Painting' : THEMES.find((t) => t.id === theme)!.title} · Customise
                </T>
              </View>
            </Glass>
          </Squish>
        </View>
      )}
      {ask && (
        <Animated.View entering={reduced ? FadeIn.duration(150) : FadeInDown.duration(420)}>
          <Crystal radius={24}>
            <View style={{ padding: 16, gap: 8 }}>
              <T serif size={22}>
                How should {label} grow?
              </T>
              <T size={14}>Paint a picture one piece a day, or pick a tulip field, a vine, fireflies or this garden.</T>
              <View style={[s.row, { gap: 8, flexWrap: 'wrap' }]}>
                <Squish accessibilityLabel="Choose how this month grows" onPress={() => go('Customise month', { date: m + '-01' })}>
                  <Glass radius={22}>
                    <T bold size={14} style={{ paddingHorizontal: 16, paddingVertical: 11 }}>
                      Choose
                    </T>
                  </Glass>
                </Squish>
                <Squish
                  accessibilityLabel="Keep the flower garden"
                  onPress={() => {
                    put('look-asked/' + j.identity + '/' + m, '1')
                    setAsked(true)
                  }}
                >
                  <T bold size={14} style={{ paddingHorizontal: 12, paddingVertical: 11 }}>
                    Keep the garden
                  </T>
                </Squish>
              </View>
            </View>
          </Crystal>
        </Animated.View>
      )}
      {note && (
        // Stays for this visit and keeps its place from the start, so nothing below jumps.
        <Animated.View
          entering={FadeIn.duration(290).delay(reduced ? 0 : 700)}
          style={{ alignSelf: 'flex-start' }}
        >
          <Squish
            accessibilityLabel="Open saved memory actions"
            onPress={() => go('Saved', { key: r.key, newDay: r.newDay })}
          >
            <Glass radius={30}>
              <T bold size={15} style={{ padding: 15 }}>
                {!r.newDay
                  ? 'Another moment saved'
                  : theme === 'vine'
                    ? 'The vine climbed to ' + pretty(r.date!, true)
                    : theme === 'fireflies'
                      ? 'A new firefly for ' + pretty(r.date!, true)
                      : theme === 'tulips'
                        ? 'A tulip turned orange for ' + pretty(r.date!, true)
                        : look.kind === 'picture'
                          ? 'A new piece painted for ' + pretty(r.date!, true)
                      : 'A new flower for ' + pretty(r.date!, true) + ' 🌼'}
              </T>
            </Glass>
          </Squish>
        </Animated.View>
      )}
      {garden && !saved && <MonthCues m={m} days={days} />}
      {garden ? (
        <View style={{ gap: 14, marginTop: 4, marginBottom: 14 }}>
          <Crystal radius={26}>
            <View style={{ padding: 16, gap: 10 }}>
              <View style={s.between}>
                <View>
                  <T bold size={12}>
                    Current streak
                  </T>
                  <T serif size={23}>
                    {streak ? quantity(streak, 'day') : 'Start today'}
                  </T>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <T bold size={12}>
                    {label}
                  </T>
                  <T bold size={15}>
                    {quantity(days.length, 'day')} kept
                  </T>
                </View>
              </View>
              <View accessibilityLabel="Last seven days" style={s.between}>
                {week.map((d) => {
                  const done = j.entries.some((e) => e.date === d)
                  return (
                    <View
                      key={d}
                      accessible
                      accessibilityLabel={pretty(d) + (done ? ', kept' : ', open')}
                      style={[s.center, { gap: 4 }]}
                    >
                      <View
                        style={[
                          s.center,
                          {
                            width: 30,
                            height: 30,
                            borderRadius: 15,
                            borderColor: d === today ? '#ffdf9e' : '#ffffff60',
                            borderWidth: 1.5,
                            backgroundColor: done ? '#fff1ce' : '#13231d45',
                          },
                        ]}
                      >
                        {done ? (
                          <Flower day={+d.slice(-2)} size={17} />
                        ) : (
                          <T size={12}>{+d.slice(-2)}</T>
                        )}
                      </View>
                      <T bold size={12}>
                        {['S', 'M', 'T', 'W', 'T', 'F', 'S'][at(d).getDay()]}
                      </T>
                    </View>
                  )
                })}
              </View>
            </View>
          </Crystal>
          {theme === 'vine' ? (
            <Vine m={m} today={today} kept={kept} grow={saved && r.newDay ? r.date : undefined} finale={ceremony} open={open} />
          ) : theme === 'fireflies' ? (
            <Fireflies m={m} today={today} kept={kept} grow={saved && r.newDay ? r.date : undefined} open={open} />
          ) : theme === 'tulips' ? (
            <Tulips m={m} today={today} kept={kept} grow={saved && r.newDay ? r.date : undefined} finale={ceremony} open={open} />
          ) : look.kind === 'picture' ? (
            <MonthPicture m={m} today={today} look={look} kept={kept} grow={saved && r.newDay ? r.date : undefined} finale={ceremony} open={open} />
          ) : (
          Array.from({ length: Math.ceil(list.length / columns) }, (_, row) => {
            const dates = list.slice(row * columns, (row + 1) * columns)
            return (
              <View key={dates[0]}>
                <PlanterRow
                  dates={dates}
                  grow={saved && r.newDay ? r.date : undefined}
                  days={days}
                  windy={windy}
                />
              </View>
            )
          }))}
          <View style={{ height: 10 }} />
        </View>
      ) : (
        <View style={{ flex: 1, minHeight: 94 }} />
      )}
      {ceremony && <Pressing period={m} days={days} auto />}
    </View>
  )
}
function TodayCue() {
  const { reduced } = useDesign(),
    v = useSharedValue(0)
  useEffect(() => {
    if (reduced) return
    v.value = withRepeat(withTiming(1, { duration: 1600, easing: Easing.inOut(Easing.sin) }), -1, true)
    return () => cancelAnimation(v)
  }, [reduced])
  const glow = useAnimatedStyle(() => ({ opacity: 0.25 + v.value * 0.45, transform: [{ scale: 0.9 + v.value * 0.15 }] }))
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        { position: 'absolute', bottom: -2, width: 44, height: 44, borderRadius: 22, backgroundColor: '#ffe7a3' },
        glow,
      ]}
    />
  )
}
function PlanterRow({
  dates,
  grow,
  days,
  windy,
}: {
  dates: string[]
  grow?: string
  days: string[]
  windy: number
}) {
  const { j, go, today } = useApp()
  return (
    <View
      style={{
        width: '100%',
        maxWidth: Math.max(142, dates.length * 70 + 24),
        alignSelf: 'center',
        height: 127,
      }}
    >
      <View style={{ position: 'absolute', top: 65, left: 0, right: 0 }}>
        <Planter />
      </View>
      <View style={{ flexDirection: 'row', paddingHorizontal: 12 }}>
        {dates.map((d) => {
          const n = +d.slice(-2),
            future = d > today,
            sealed = future && j.letters.some((l) => !l.replies.length && l.due.slice(0, 10) === d),
            bud = !days.includes(d),
            more = j.entries.filter((e) => e.date === d).length
          return (
            <Squish
              key={d}
              accessibilityLabel={
                (sealed ? 'A sealed letter opens on ' : future ? 'Write a letter for ' : bud ? 'Add a memory for ' : 'Open ') +
                pretty(d) +
                (more > 1 ? ', ' + quantity(more, 'moment') : '')
              }
              onPress={(ev) => {
                if (future) return go(sealed ? 'Time capsules' : 'Write a letter', { date: d })
                const e = cover(j, d)
                go(bud ? 'Add a memory' : 'Memories', {
                  date: d,
                  origin: measured(ev, e ? photo(e)?.file : undefined),
                })
              }}
              style={{ flex: 1, alignItems: 'center' }}
            >
              <View style={{ height: 74, justifyContent: 'flex-end', alignItems: 'center' }}>
                {bud && d === today && <TodayCue />}
                {future ? (
                  sealed ? (
                    <View style={{ marginBottom: 2, width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f6e7c8', borderWidth: 1, borderColor: '#b7863f' }}>
                      <Mail size={14} color="#7a4b14" strokeWidth={2.2} />
                    </View>
                  ) : (
                    <View style={{ width: 22, height: 7, borderRadius: 4, marginBottom: 2, backgroundColor: '#5b3a2655' }} />
                  )
                ) : (
                <Sprout
                  day={n}
                  bud={bud}
                  grow={d === grow}
                  palette={j.prefs.palette}
                  sway={windy}
                  size={bud ? 34 : 38 + ((n * 7) % 10)}
                />
                )}
              </View>
              <View
                style={[
                  s.center,
                  {
                    marginTop: 13,
                    minWidth: 27,
                    height: 27,
                    borderRadius: 14,
                    backgroundColor: d === today ? '#ffedb7' : bud ? '#67322099' : '#592c20',
                  },
                ]}
              >
                <T bold size={14} color={d === today ? '#512b1c' : '#fff7e3'}>
                  {n}
                </T>
                {more > 1 && (
                  // A second moment adds a glint, never a second flower.
                  <View
                    style={{
                      position: 'absolute',
                      top: -9,
                      right: -10,
                      minWidth: 17,
                      height: 17,
                      borderRadius: 9,
                      backgroundColor: '#ffd56b',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <T bold size={10} color="#4a2a10">
                      {'✦' + more}
                    </T>
                  </View>
                )}
              </View>
            </Squish>
          )
        })}
      </View>
    </View>
  )
}
export function SlimBar() {
  const { y } = useSky(),
    c = useColor()
  const motion = useAnimatedStyle(() => ({
    opacity: interpolate(y?.value || 0, [0, 78], [0, 1], 'clamp'),
  }))
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        s.fill,
        { backgroundColor: c.dark ? '#10251ff2' : '#fffef4ef', borderRadius: 28 },
        motion,
      ]}
    />
  )
}
export function Sheet({ children }: { children: React.ReactNode }) {
  const { reduced, dark } = useDesign()
  return (
    <Animated.View
      entering={reduced ? FadeIn.duration(150) : FadeInDown.duration(420).easing(ease.out)}
      style={{ marginHorizontal: -12 }}
    >
      <Crystal radius={34}>
        <View style={{ paddingHorizontal: 12, paddingTop: 8, paddingBottom: 22, gap: 11 }}>
          {children}
        </View>
      </Crystal>
    </Animated.View>
  )
}

/** Small nudges under the month title: a missed yesterday, a letter to the month's end, its film. */
function MonthCues({ m, days }: { m: string; days: string[] }) {
  const { j, today, go } = useApp(),
    c = useColor(),
    last = m + '-' + pad(countDays(m)),
    yesterday = plus(today, -1),
    now = m === month(today),
    cues: [string, () => void][] = []
  if (now && yesterday.startsWith(m) && !days.includes(yesterday))
    cues.push(['Yesterday is still open · add it', () => go('Add a memory', { date: yesterday })])
  const letter = j.letters.some((l) => l.due.startsWith(last) && l.written.startsWith(m))
  if (now && !letter && +today.slice(-2) <= 3 && today < last)
    cues.push([`Write a note to open on ${pretty(last, true)}`, () => go('Write a letter', { date: last })])
  if ((today >= last || !now) && days.length >= 3 && m < month(today, 1))
    cues.push([`Watch ${pretty(m).split(' ')[0]}’s film`, () => go('Film', { key: m })])
  if (!cues.length) return null
  return (
    <View style={[s.row, { gap: 8, flexWrap: 'wrap' }]}>
      {cues.map(([label, on]) => (
        <Squish key={label} accessibilityLabel={label} onPress={on}>
          <Glass radius={22}>
            <T bold size={13} style={{ paddingHorizontal: 14, paddingVertical: 10 }} color={c.ink}>
              {label}
            </T>
          </Glass>
        </Squish>
      ))}
    </View>
  )
}
