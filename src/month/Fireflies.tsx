/**
 * Fireflies: a summer night over a meadow. Every kept day is one firefly that
 * drifts and glows on its own rhythm; the night fills up as the month does.
 * A newly kept day rises out of the grass to its place. Tap a firefly to open
 * its day. On a finished month they all pulse together.
 */
import { useEffect, useMemo, useState } from 'react'
import { View, type GestureResponderEvent } from 'react-native'
import Svg, { Path, Circle } from 'react-native-svg'
import { LinearGradient } from 'expo-linear-gradient'
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated'
import { T } from '../ui'
import { pretty, countDays, pad, quantity } from '../journal'
import { useDesign, Squish } from '../design/base'

const H = 430

function spot(m: string, d: number, W: number) {
  let s = [...(m + d)].reduce((a, c) => (a * 33 + c.charCodeAt(0)) >>> 0, 5381)
  const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296)
  // Spread across the sky in loose bands so fireflies rarely overlap.
  const band = (d * 7) % 31
  return { x: 26 + r() * (W - 52), y: 60 + (band / 31) * (H - 170) + r() * 24 }
}

function Fly({
  x,
  y,
  day,
  date,
  rise,
  together,
  open,
}: {
  x: number
  y: number
  day: number
  date: string
  rise: boolean
  together: boolean
  open: (date: string, ev: GestureResponderEvent) => void
}) {
  const { reduced } = useDesign(),
    up = useSharedValue(rise && !reduced ? 0 : 1),
    a = useSharedValue(0),
    b = useSharedValue(0),
    glow = useSharedValue(0.5)
  useEffect(() => {
    if (rise && !reduced)
      up.value = withDelay(500, withTiming(1, { duration: 2400, easing: Easing.out(Easing.cubic) }))
  }, [rise, reduced])
  useEffect(() => {
    if (reduced) return
    a.value = withRepeat(withTiming(1, { duration: 3200 + (day % 5) * 700, easing: Easing.inOut(Easing.sin) }), -1, true)
    b.value = withDelay(
      (day * 173) % 1400,
      withRepeat(withTiming(1, { duration: 2500 + (day % 3) * 900, easing: Easing.inOut(Easing.sin) }), -1, true),
    )
    glow.value = together
      ? withRepeat(withSequence(withTiming(1, { duration: 900 }), withTiming(0.35, { duration: 900 })), -1)
      : withDelay(
          (day * 97) % 2000,
          withRepeat(withTiming(1, { duration: 1300 + (day % 4) * 500, easing: Easing.inOut(Easing.quad) }), -1, true),
        )
    return () => {
      cancelAnimation(a)
      cancelAnimation(b)
      cancelAnimation(glow)
    }
  }, [reduced, day, together])
  const move = useAnimatedStyle(() => ({
    transform: [
      { translateX: (a.value - 0.5) * 22 },
      { translateY: (b.value - 0.5) * 16 + (1 - up.value) * (H - 40 - y) },
      { scale: 0.6 + up.value * 0.4 },
    ],
  }))
  const halo = useAnimatedStyle(() => ({ opacity: 0.25 + glow.value * 0.75 * Math.min(1, up.value * 2) }))
  return (
    <Animated.View style={[{ position: 'absolute', left: x - 22, top: y - 22 }, move]}>
      <Squish
        accessibilityLabel={'Open ' + pretty(date)}
        onPress={(ev) => open(date, ev)}
        style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
      >
        <Animated.View
          style={[
            {
              position: 'absolute',
              width: 30,
              height: 30,
              borderRadius: 15,
              backgroundColor: '#f6ff9a33',
              boxShadow: '0 0 16px 8px #eaff7a55',
            },
            halo,
          ]}
        />
        <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: '#fbffd0' }} />
      </Squish>
    </Animated.View>
  )
}

export function Fireflies({
  m,
  today,
  kept,
  grow,
  open,
}: {
  m: string
  today: string
  kept: Set<number>
  grow?: string
  open: (date: string, ev: GestureResponderEvent) => void
}) {
  const [W, setW] = useState(0),
    n = countDays(m),
    done = today >= m + '-' + pad(n),
    growDay = grow?.startsWith(m) ? +grow.slice(-2) : 0,
    flies = useMemo(() => (W ? [...kept].sort((p, q) => p - q).map((d) => ({ d, ...spot(m, d, W) })) : []), [W, kept, m])
  const stars = useMemo(
    () =>
      W
        ? Array.from({ length: 26 }, (_, i) => ({
            x: ((i * 97) % 100) / 100 * W,
            y: ((i * 61) % 47) + ((i * 13) % 5) * 9 + 8,
            r: i % 4 ? 0.8 : 1.4,
          }))
        : [],
    [W],
  )
  return (
    <View
      onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))}
      style={{ height: H, borderRadius: 28, overflow: 'hidden' }}
      accessibilityLabel={`${quantity(kept.size, 'firefly', 'fireflies')} in ${pretty(m)}`}
    >
      <LinearGradient colors={['#0b1626', '#13263a', '#1d3a3a']} style={{ position: 'absolute', inset: 0 }} />
      {W > 0 && (
        <Svg width={W} height={H} style={{ position: 'absolute' }}>
          {stars.map((s, i) => (
            <Circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#fffbe6" opacity={0.55} />
          ))}
          <Circle cx={W - 54} cy={52} r={17} fill="#fff6d8" opacity={0.92} />
          <Circle cx={W - 47} cy={47} r={15} fill="#13263a" />
          <Path
            d={`M0 ${H - 95} C${W * 0.2} ${H - 130} ${W * 0.35} ${H - 100} ${W * 0.55} ${H - 118} S${W * 0.85} ${H - 98} ${W} ${H - 120} V${H} H0Z`}
            fill="#16302a"
          />
          <Path
            d={`M0 ${H - 55} C${W * 0.25} ${H - 80} ${W * 0.6} ${H - 50} ${W} ${H - 72} V${H} H0Z`}
            fill="#0f231d"
          />
          {Array.from({ length: Math.floor(W / 7) }, (_, i) => {
            const x = i * 7 + 2,
              h = 14 + ((i * 37) % 19)
            return (
              <Path
                key={i}
                d={`M${x} ${H} Q${x + 2} ${H - h / 2} ${x + 4 + ((i % 3) - 1) * 3} ${H - h}`}
                stroke="#0a1a14"
                strokeWidth={2}
                fill="none"
              />
            )
          })}
        </Svg>
      )}
      {flies.map((f) => (
        <Fly
          key={f.d}
          x={f.x}
          y={f.y}
          day={f.d}
          date={m + '-' + pad(f.d)}
          rise={f.d === growDay}
          together={done && kept.size > 0}
          open={open}
        />
      ))}
      <View pointerEvents="none" style={{ position: 'absolute', left: 18, top: 16 }}>
        <T bold size={13} color="#fff7e3cc">
          {done ? 'A full summer night' : `${kept.size} of ${n} nights glowing`}
        </T>
      </View>
    </View>
  )
}
