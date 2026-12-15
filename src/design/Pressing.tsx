import React, { useEffect, useState } from 'react'
import { View } from 'react-native'
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  interpolate,
  FadeIn,
  FadeOut,
  type SharedValue,
} from 'react-native-reanimated'
import { Flower, T, useApp, s, useColor } from '../ui'
import { pretty, slot } from '../journal'
import { Glass, useDesign } from './base'
import { sound } from '../feel/sound'
import { feel } from '../feel/haptics'
import { PRESS_MS } from '../month/timing'
const pending = new Set<string>()
export function pressBook(key: string) {
  pending.add(key)
}
function Petal({ day, t }: { day: number; t: SharedValue<number> }) {
  const { x, y } = slot(day)
  const style = useAnimatedStyle(() => {
    const v = interpolate(t.value, [0.05 + (day % 4) * 0.045, 0.64], [0, 1], 'clamp')
    return {
      left: (x + (49 - x) * v + '%') as any,
      opacity: interpolate(t.value, [0.55, 0.72], [1, 0], 'clamp'),
      transform: [
        { translateY: (y * 3 - 80) * (1 - v) - v * 45 },
        { scale: 1 - v * 0.55 },
        { rotate: v * 120 + 'deg' },
      ],
    }
  })
  return (
    <Animated.View style={[{ position: 'absolute', top: '50%', marginLeft: -13 }, style]}>
      <Flower day={day} size={26} />
    </Animated.View>
  )
}
export function Pressing({
  period,
  days,
  auto = false,
}: {
  period: string
  days: string[]
  auto?: boolean
}) {
  const { reduced } = useDesign(),
    { j } = useApp(),
    t = useSharedValue(0),
    [active, set] = useState(() => !!days.length && (auto || pending.has(period)))
  useEffect(() => {
    if (!active) return
    pending.delete(period)
    if (!reduced) t.value = withTiming(1, { duration: 1750 })
    const chime = setTimeout(
      () => {
        sound.book()
        feel.book()
      },
      reduced ? 140 : 1120,
    )
    const timer = setTimeout(() => set(false), reduced ? 350 : PRESS_MS)
    return () => {
      clearTimeout(timer)
      clearTimeout(chime)
    }
  }, [active, reduced])
  const motion = useAnimatedStyle(() => ({
    transform: [
      { perspective: 620 },
      { rotateY: (reduced ? 0 : interpolate(t.value, [0.35, 0.81], [-85, 0], 'clamp')) + 'deg' },
    ],
  }))
  if (!active) return null
  return (
    <Animated.View
      style={[s.fill, s.center, { zIndex: 8, backgroundColor: '#143027b5', borderRadius: 20 }]}
      entering={FadeIn.duration(200)}
      exiting={FadeOut.duration(220)}
      pointerEvents="none"
    >
      <View style={{ backgroundColor: '#fffae3', height: 205, width: 150, borderRadius: 9 }}>
        <Animated.View
          style={[
            s.fill,
            s.center,
            {
              backgroundColor: '#276451',
              gap: 15,
              borderRadius: 9,
              borderLeftWidth: 6,
              borderColor: '#183f33',
              transformOrigin: 'left center',
            },
            motion,
          ]}
        >
          <Flower size={40} palette={j.prefs.palette} />
          <T serif color="#fff9d9" size={19}>
            {pretty(period, true)}
          </T>
        </Animated.View>
      </View>
      {!reduced && days.map((d) => <Petal key={d} t={t} day={+d.slice(-2)} />)}
    </Animated.View>
  )
}
export function VineProgress({ label, percent }: { label: string; percent?: number }) {
  const { reduced } = useDesign(),
    c = useColor(),
    v = useSharedValue(0),
    p = percent ?? Number(label.match(/(\d+)%/)?.[1] || 0)
  useEffect(() => {
    v.value = reduced ? p : withTiming(p, { duration: 290 })
  }, [p, reduced])
  const style = useAnimatedStyle(() => ({ width: (v.value + '%') as any }))
  return (
    <Glass>
      <View
        style={{ padding: 18, gap: 10 }}
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: 100, now: p }}
      >
        <T bold>
          {label}
          {percent !== undefined ? ' · ' + p + '%' : ''}
        </T>
        <View style={{ backgroundColor: c.line, height: 5, borderRadius: 4, margin: 10 }}>
          <Animated.View style={[style, { backgroundColor: c.action, height: 5, borderRadius: 4 }]}>
            <View style={{ position: 'absolute', right: -9, top: -17 }}>
              <Flower day={5} size={18} />
            </View>
          </Animated.View>
        </View>
      </View>
    </Glass>
  )
}
