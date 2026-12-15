import { useEffect, useState } from 'react'
import { Pressable, View, StyleSheet } from 'react-native'
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated'
import { Planter } from './Planter'
import { Flower, T, useApp } from '../ui'
import { pretty } from '../journal'
import { useDesign } from './base'

const PETALS = [
  '#f6b3c4',
  '#ffd98a',
  '#c9b8f2',
  '#ffffff',
  '#f7a58c',
  '#bfe3c0',
  '#ffd0e0',
  '#fff2b3',
]

function Petal({ i, p }: { i: number; p: SharedValue<number> }) {
  const angle = (i / PETALS.length) * Math.PI * 2 + 0.3
  const style = useAnimatedStyle(() => ({
    opacity: p.value < 0.85 ? Math.min(1, p.value * 3) : (1 - p.value) * 6.6,
    transform: [
      { translateX: Math.cos(angle) * 120 * p.value },
      { translateY: Math.sin(angle) * 120 * p.value + 40 * p.value * p.value },
      { rotate: `${p.value * 220 + i * 40}deg` },
      { scale: 1 - p.value * 0.35 },
    ],
  }))
  return (
    <Animated.View
      style={[
        { position: 'absolute', width: 14, height: 9, borderRadius: 7, backgroundColor: PETALS[i] },
        style,
      ]}
    />
  )
}

/**
 * The moment a new day is kept: a flower grows in the middle of the screen,
 * petals burst around it, then it settles away into the garden.
 * Shown once per new day; tap anywhere to close it early.
 */
const celebrated = new WeakSet<object>()
export function Celebrate() {
  const { r, j } = useApp(),
    { reduced } = useDesign(),
    [day, setDay] = useState<string | undefined>()
  const grow = useSharedValue(0),
    burst = useSharedValue(0)

  useEffect(() => {
    const key = r.key as string | undefined
    if (r.name !== 'Home' || r.newDay === undefined || !key || !r.date || celebrated.has(r)) {
      setDay(undefined)
      return
    }
    celebrated.add(r)
    setDay(r.date as string)
    grow.value = 0
    burst.value = 0
    grow.value = reduced
      ? withTiming(1, { duration: 200 })
      : withDelay(150, withSpring(1, { damping: 9, stiffness: 110 }))
    if (!reduced)
      burst.value = withDelay(
        330,
        withTiming(1, { duration: 1300, easing: Easing.out(Easing.cubic) }),
      )
    const t = setTimeout(() => setDay(undefined), reduced ? 1350 : 1950)
    return () => clearTimeout(t)
  }, [r, reduced, grow, burst])

  const flower = useAnimatedStyle(() => ({
    transform: [{ scale: 0.2 + grow.value * 0.8 }, { translateY: (1 - grow.value) * 40 }],
  }))
  const glow = useAnimatedStyle(() => ({
    opacity: grow.value * 0.9,
    transform: [{ scale: 0.6 + grow.value * 0.6 }],
  }))

  if (!day) return null
  const month = day.slice(0, 7),
    count = new Set(j.entries.filter((e) => e.date.startsWith(month)).map((e) => e.date)).size,
    monthName = pretty(month).split(' ')[0]
  return (
    <Animated.View
      entering={FadeIn.duration(reduced ? 120 : 350)}
      exiting={FadeOut.duration(reduced ? 120 : 260)}
      style={[StyleSheet.absoluteFill, { zIndex: 50 }]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLiveRegion="polite"
        accessibilityLabel={`${r.newDay ? 'A new flower' : 'Another moment saved'} for ${pretty(day)}. ${count} flowers in ${monthName}. Tap to close.`}
        onPress={() => setDay(undefined)}
        style={[StyleSheet.absoluteFill, styles.center, { backgroundColor: '#0b1a12b3' }]}
      >
        <View style={[styles.center, { width: 260, height: 260 }]}>
          <Animated.View style={[styles.glow, glow]} />
          {!reduced && PETALS.map((_, i) => <Petal key={i} i={i} p={burst} />)}
          <Animated.View
            style={[{ transformOrigin: '50% 100%', marginBottom: -11, zIndex: 1 }, flower]}
          >
            <Flower day={Number(day.slice(8))} size={112} palette={j.prefs.palette} />
          </Animated.View>
          <Planter single />
        </View>
        <View style={{ alignItems: 'center', gap: 6, paddingHorizontal: 32 }}>
          <T serif size={34} color="#fffaf0" style={{ textAlign: 'center' }}>
            {r.newDay ? 'A new flower' : 'Another moment saved'}
          </T>
          <T size={16} color="#fffaf0cc" style={{ textAlign: 'center' }}>
            {pretty(day)} is in your garden.{'\n'}
            {!r.newDay
              ? 'One bloom holds the whole day.'
              : count === 1
                ? `Your first flower in ${monthName}.`
                : `${count} flowers in ${monthName}.`}
          </T>
        </View>
      </Pressable>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  glow: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: '#fff3c466',
    boxShadow: '0 0 60px 30px #fff3c455',
  },
})
