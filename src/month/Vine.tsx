/**
 * Climbing vine: one knot per day of the month, from the pot at the bottom
 * to the top of the trellis. Kept days carry a leaf and a small flower; the
 * current run of kept days glows gold. The stem is drawn up to the last kept
 * day; the rest of the trellis is a faint twine. A newly kept day draws the
 * stem up to it and unfurls its leaf.
 */
import { useEffect, useMemo, useState } from 'react'
import { View, type GestureResponderEvent } from 'react-native'
import Svg, { Path, Circle, Defs, LinearGradient, Stop } from 'react-native-svg'
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSpring,
  withTiming,
} from 'react-native-reanimated'
import { T, Flower } from '../ui'
import { pretty, countDays, pad } from '../journal'
import { useDesign } from '../design/base'
import { Squish } from '../design/base'
import { AFTER_PRESS_MS } from './timing'
import { runTo } from './look'

const AnimatedPath = Animated.createAnimatedComponent(Path)
type P = { x: number; y: number }

function layout(n: number, W: number, H: number) {
  const pts: P[] = [{ x: W / 2, y: H - 10 }]
  for (let i = 1; i <= n; i++)
    pts.push({
      x: W / 2 + Math.sin(i * 0.62 + 0.4) * W * 0.27,
      y: H - 34 - ((i - 0.4) * (H - 64)) / n,
    })
  // Catmull-Rom → cubic segments, with the length of the stem up to every knot.
  let d = `M${pts[0].x} ${pts[0].y}`
  const lengths = [0]
  let total = 0
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)],
      p1 = pts[i],
      p2 = pts[i + 1],
      p3 = pts[Math.min(pts.length - 1, i + 2)]
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 },
      c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 }
    d += ` C${c1.x} ${c1.y} ${c2.x} ${c2.y} ${p2.x} ${p2.y}`
    let prev = p1
    for (let k = 1; k <= 12; k++) {
      const t = k / 12,
        u = 1 - t,
        q = {
          x: u * u * u * p1.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * p2.x,
          y: u * u * u * p1.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * p2.y,
        }
      total += Math.hypot(q.x - prev.x, q.y - prev.y)
      prev = q
    }
    lengths.push(total)
  }
  return { pts, d, lengths, total }
}

function Leaf({ x, y, left, gold, grow, day }: { x: number; y: number; left: boolean; gold: boolean; grow: boolean; day: number }) {
  const { reduced } = useDesign(),
    v = useSharedValue(grow && !reduced ? 0 : 1),
    w = useSharedValue(0.5)
  useEffect(() => {
    if (grow && !reduced) v.value = withDelay(1500, withSpring(1, { damping: 8, stiffness: 120 }))
  }, [grow, reduced])
  useEffect(() => {
    if (reduced) return
    w.value = withDelay(
      (day * 211) % 1200,
      withRepeat(withTiming(1, { duration: 2100 + (day % 4) * 300, easing: Easing.inOut(Easing.sin) }), -1, true),
    )
    return () => cancelAnimation(w)
  }, [reduced, day])
  const style = useAnimatedStyle(() => ({
    opacity: Math.min(1, v.value * 3),
    transform: [
      { scale: v.value },
      { rotate: (left ? -1 : 1) * (8 + (w.value - 0.5) * 12) + 'deg' },
    ],
  }))
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: 'absolute',
          left: left ? x - 52 : x,
          top: y - 27,
          width: 52,
          height: 39,
          transformOrigin: left ? '100% 70%' : '0% 70%',
        },
        style,
      ]}
    >
      <Svg width={52} height={39} viewBox="0 0 40 30">
        <Path
          d={left ? 'M40 21C30 25 8 26 2 10C16 4 34 10 40 21Z' : 'M0 21C10 25 32 26 38 10C24 4 6 10 0 21Z'}
          fill={gold ? '#8fb04a' : '#5f8f4a'}
          stroke={gold ? '#e8c45a' : '#2f5a33'}
          strokeWidth={1.4}
        />
        <Path d={left ? 'M38 20Q22 18 8 12' : 'M2 20Q18 18 32 12'} stroke="#2f5a3399" strokeWidth={1} fill="none" />
      </Svg>
      <View style={{ position: 'absolute', top: -8, left: left ? -4 : 34 }}>
        <Flower day={day} size={22} />
      </View>
    </Animated.View>
  )
}

export function Vine({
  m,
  today,
  kept,
  grow,
  finale,
  open,
}: {
  m: string
  today: string
  kept: Set<number>
  grow?: string
  /** Last day of the month: a warm light climbs the whole vine once. */
  finale?: boolean
  open: (date: string, ev: GestureResponderEvent) => void
}) {
  const { reduced } = useDesign(),
    [W, setW] = useState(0),
    n = countDays(m),
    H = 110 + n * 15,
    g = useMemo(() => (W ? layout(n, W, H) : undefined), [W, n, H])
  const isNow = today.startsWith(m),
    last = isNow ? +today.slice(-2) : n,
    growDay = grow?.startsWith(m) ? +grow.slice(-2) : 0,
    top = Math.max(0, ...[...kept].filter((d) => d <= last)),
    streakEnd = kept.has(last) ? last : last - 1,
    streak = runTo(kept, streakEnd),
    goldFrom = streak >= 2 ? streakEnd - streak + 1 : 99
  const reach = useSharedValue(0),
    shine = useSharedValue(0),
    climb = useSharedValue(-1)
  useEffect(() => {
    if (!g || !finale || reduced) return
    climb.value = withDelay(AFTER_PRESS_MS + 900, withTiming(g.lengths[top] + 80, { duration: 2400, easing: Easing.inOut(Easing.quad) }))
  }, [g, finale, reduced])
  const light = useAnimatedProps(() => ({
    strokeDashoffset: 70 - climb.value,
    opacity: climb.value < 0 || !g ? 0 : Math.min(1, (g.lengths[top] + 80 - climb.value) / 60),
  }))
  useEffect(() => {
    if (!g) return
    const before = growDay ? Math.max(0, ...[...kept].filter((d) => d < growDay)) : top
    reach.value = g.lengths[before]
    reach.value = reduced
      ? g.lengths[top]
      : withDelay(450, withTiming(g.lengths[top], { duration: growDay ? 1100 : 0, easing: Easing.inOut(Easing.cubic) }))
  }, [g, top, growDay, reduced])
  useEffect(() => {
    if (reduced || streak < 2) return
    shine.value = withRepeat(withTiming(1, { duration: 2600, easing: Easing.inOut(Easing.sin) }), -1, true)
    return () => cancelAnimation(shine)
  }, [reduced, streak])
  const stem = useAnimatedProps(() => ({
    strokeDashoffset: g ? g.total - reach.value : 0,
  }))
  const glow = useAnimatedProps(() => ({ opacity: 0.35 + shine.value * 0.45 }))
  const fullDash = g ? `${g.total} ${g.total}` : undefined
  const goldPath = g && streak >= 2 ? `${g.lengths[goldFrom] - g.lengths[0]}` : '0'
  return (
    <View
      onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))}
      style={{ height: H, borderRadius: 28, overflow: 'hidden', backgroundColor: '#efe6cf' }}
    >
      {g && (
        <>
          <Svg width={W} height={H} style={{ position: 'absolute' }}>
            <Defs>
              <LinearGradient id="wall" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#f6efdc" />
                <Stop offset="0.7" stopColor="#e9e0c4" />
                <Stop offset="1" stopColor="#d9cfae" />
              </LinearGradient>
              <LinearGradient id="pot" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#c7744f" />
                <Stop offset="1" stopColor="#8f4a33" />
              </LinearGradient>
            </Defs>
            <Path d={`M0 0H${W}V${H}H0Z`} fill="url(#wall)" />
            {/* A wooden trellis behind the vine. */}
            {Array.from({ length: Math.ceil((W + H) / 46) }, (_, i) => (
              <Path
                key={'a' + i}
                d={`M${i * 46 - H} ${H} L${i * 46} 0 M${i * 46} ${H} L${i * 46 - H} 0`}
                stroke="#b89a6e"
                strokeOpacity={0.28}
                strokeWidth={3}
              />
            ))}
            {/* Twine to the top of the month. */}
            <Path d={g.d} stroke="#8a6a44" strokeOpacity={0.45} strokeWidth={1.5} strokeDasharray="3 7" fill="none" />
            {streak >= 2 && (
              <AnimatedPath
                animatedProps={glow}
                d={g.d}
                stroke="#ffd76a"
                strokeWidth={11}
                strokeLinecap="round"
                fill="none"
                strokeDasharray={`0 ${goldPath} ${g.lengths[streakEnd] - g.lengths[goldFrom]} ${g.total}`}
              />
            )}
            {finale && (
              <AnimatedPath
                animatedProps={light}
                d={g.d}
                stroke="#ffe08a"
                strokeWidth={12}
                strokeLinecap="round"
                fill="none"
                strokeDasharray={`70 ${g.total * 2}`}
              />
            )}
            <AnimatedPath
              animatedProps={stem}
              d={g.d}
              stroke="#3d6b3a"
              strokeWidth={5}
              strokeLinecap="round"
              fill="none"
              strokeDasharray={fullDash}
            />
            {g.pts.slice(1).map((p, i) => {
              const d = i + 1
              // A missed day keeps a small pale bud on the stem: the vine still grew past it.
              return d > top || kept.has(d) ? null : (
                <Path
                  key={d}
                  d={d % 2 ? `M${p.x} ${p.y} q9 -9 16 -3 q-8 7 -16 3Z` : `M${p.x} ${p.y} q-9 -9 -16 -3 q8 7 16 3Z`}
                  fill="#a9c08a"
                  stroke="#6d8a55"
                  strokeWidth={1}
                />
              )
            })}
            <Path
              d={`M${W / 2 - 34} ${H - 22} L${W / 2 + 34} ${H - 22} L${W / 2 + 26} ${H} L${W / 2 - 26} ${H}Z`}
              fill="url(#pot)"
            />
            <Path d={`M${W / 2 - 38} ${H - 26} h76 v6 h-76Z`} fill="#b5603f" />
          </Svg>
          {g.pts.slice(1).map((p, i) => {
            const d = i + 1
            return kept.has(d) ? (
              <Leaf
                key={'l' + d}
                x={p.x}
                y={p.y}
                left={d % 2 === 0}
                gold={d >= goldFrom && d <= streakEnd}
                grow={d === growDay}
                day={d}
              />
            ) : null
          })}
          {g.pts.slice(1).map((p, i) => {
            const d = i + 1,
              date = m + '-' + pad(d),
              future = d > last,
              has = kept.has(d)
            return (
              <Squish
                key={'t' + d}
                disabled={future}
                accessibilityLabel={(has ? 'Open ' : future ? '' : 'Add a memory for ') + pretty(date)}
                onPress={(ev) => open(date, ev)}
                style={{
                  position: 'absolute',
                  left: p.x - 22,
                  top: p.y - 22,
                  width: 44,
                  height: 44,
                  alignItems: d % 2 === 0 ? 'flex-start' : 'flex-end',
                  justifyContent: 'center',
                }}
              >
                <View
                  style={{
                    marginHorizontal: -16,
                    paddingHorizontal: 4,
                    borderRadius: 8,
                    backgroundColor: date === today ? '#ffedb7' : 'transparent',
                  }}
                >
                  <T bold size={11} color={date === today ? '#512b1c' : future ? '#7a6248' : '#4a3520'}>
                    {d}
                  </T>
                </View>
              </Squish>
            )
          })}
        </>
      )}
    </View>
  )
}
