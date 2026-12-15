import React, { useLayoutEffect, useEffect, useRef, useState, type ReactNode } from 'react'
import { View, StyleSheet, Image, useWindowDimensions } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  runOnJS,
  interpolate,
} from 'react-native-reanimated'
import { State, useApp, useColor, type Control, type Route } from '../ui'
import { useSky } from '../scene/Scene'
import { useDesign } from './base'
import { sound } from '../feel/sound'
import { ease } from './tokens'
import { source } from '../store'
type Shot = { control: Control; children: ReactNode; depth: number; id: number }
type Motion = { pop: boolean; sheet: boolean; tab: boolean; origin?: Route['origin']; duration: number }
const initial = { pop: false, sheet: false, tab: false, duration: 0 }
function Layer({ item, out, motion }: { item: Shot; out: boolean; motion: Motion }) {
  const { width, height } = useWindowDimensions(),
    { reduced } = useDesign(),
    c = useColor()
  const { pop, sheet, tab, duration, origin } = motion,
    front = pop === out
  const t = useSharedValue(out || !duration ? 1 : 0)
  useLayoutEffect(() => {
    t.value = withTiming(out ? 0 : 1, { duration, easing: ease.out })
  }, [out, duration])
  const style = useAnimatedStyle(() => {
    const v = t.value,
      u = 1 - v
    if (reduced || tab) return { opacity: v }
    if (origin && front) {
      const x = origin.x + origin.width / 2 - width / 2,
        dy = origin.y + origin.height / 2 - height / 2
      return {
        opacity: Math.min(1, v * 5),
        borderRadius: u * 70,
        transform: [
          { translateX: x * u },
          { translateY: dy * u },
          { scaleX: v + (u * origin.width) / Math.min(620, width) },
          { scaleY: v + (u * origin.height) / height },
        ],
      }
    }
    if (sheet || origin)
      return {
        opacity: front ? Math.min(1, v * 3) : v,
        transform: [{ translateY: front ? height * u : 0 }, { scale: front ? 1 : 1 - 0.04 * u }],
      }
    return {
      opacity: front ? v : interpolate(v, [0, 0.22, 1], [0, 0.85, 1]),
      transform: [{ translateX: Math.min(620, width) * (front ? 0.12 : -0.06) * u }],
    }
  })
  const pic = useAnimatedStyle(() => ({
    opacity: interpolate(t.value, [0, 0.42, 0.92], [1, 0.94, 0], 'clamp'),
  }))
  return (
    <Animated.View
      pointerEvents={out ? 'none' : 'auto'}
      accessibilityElementsHidden={out}
      importantForAccessibility={out ? 'no-hide-descendants' : 'auto'}
      style={[
        StyleSheet.absoluteFill,
        {
          overflow: 'hidden',
          zIndex: front ? 2 : 1,
          backgroundColor: front && sheet ? (c.dark ? '#10251f73' : '#fdf9ed80') : undefined,
          borderTopLeftRadius: sheet ? 28 : 0,
          borderTopRightRadius: sheet ? 28 : 0,
        },
        style,
      ]}
    >
      <State.Provider value={item.control}>{item.children}</State.Provider>
      {!!origin && front && !reduced && (
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: c.bg }, pic]}
        >
          {origin.file && (
            <Image source={source(origin.file)} style={{ height: '100%', width: '100%' }} />
          )}
        </Animated.View>
      )}
    </Animated.View>
  )
}
export function Flow({ depth, children }: { depth: number; children: ReactNode }) {
  const a = useApp(),
    { reduced } = useDesign(),
    { y } = useSky(),
    [state, change] = useState<{ id: number; previous?: Shot; motion: Motion }>({
      id: 0,
      motion: initial,
    })
  const item = { control: a, depth, children, id: state.id },
    ref = useRef<Shot>(item)
  const before = ref.current
  if (before.control.r !== a.r) {
    const same = before.control.j.identity === a.j.identity,
      pop = depth < before.depth || a.r.newDay !== undefined,
      detail = pop ? before.control.r : a.r,
      origin = detail.origin
    const tab = !pop && depth === 1 && before.depth === 1,
      sheet = /memory|Photo import|Write a letter/.test(detail.name)
    const duration = reduced ? (origin ? 250 : 150) : tab ? 200 : origin || sheet ? 420 : 320
    const next = {
      id: state.id + 1,
      previous: same ? before : undefined,
      motion: { pop, sheet, origin, tab, duration },
    }
    ref.current = { ...item, id: next.id }
    change(next)
  } else ref.current = item
  const { previous, motion } = state
  useEffect(() => {
    if (!previous) return
    if (!motion.tab) sound.page()
    const id = setTimeout(
      () => change((old) => (old.id === state.id ? { ...old, previous: undefined } : old)),
      motion.duration + 25,
    )
    return () => clearTimeout(id)
  }, [state.id])
  const back = a.back,
    enabled = depth > 1
  const edge = Gesture.Pan()
    .enabled(enabled)
    .hitSlop({ left: 0, width: 25 })
    .activeOffsetX(15)
    .failOffsetY([-22, 22])
    .onEnd((e) => {
      if (e.translationX > 52 || e.velocityX > 550) runOnJS(back)()
    })
  const down = Gesture.Pan()
    .enabled(enabled && /Memories|memory|Write a letter|Photo import/.test(a.r.name))
    .activeOffsetY(24)
    .failOffsetX([-30, 30])
    .onEnd((e) => {
      if ((!y || y.value <= 2) && (e.translationY > 86 || e.velocityY > 720)) runOnJS(back)()
    })
  return (
    <GestureDetector gesture={Gesture.Race(edge, down)}>
      <View style={{ flex: 1 }} collapsable={false}>
        {previous && <Layer key={previous.id} item={previous} out motion={motion} />}
        <Layer key={state.id} item={item} out={false} motion={motion} />
      </View>
    </GestureDetector>
  )
}
