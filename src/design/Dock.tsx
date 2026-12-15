import React, { useEffect, useState, useRef } from 'react'
import { View, Platform } from 'react-native'
import { House, Sprout, BookOpen, UserRound, Plus } from 'lucide-react-native'
import { LinearGradient } from 'expo-linear-gradient'
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSequence,
  withTiming,
  withDelay,
  withSpring,
  runOnJS,
  FadeIn,
} from 'react-native-reanimated'
import { GestureDetector, Gesture } from 'react-native-gesture-handler'
import { Design, Squish, useDesign } from './base'
import { Crystal } from './Crystal'
import { s, T, Theme, useColor, dark as darkColors } from '../ui'
import { ease } from './tokens'
import { feel } from '../feel/haptics'
import { sound } from '../feel/sound'
export const tabs = ['Home', 'Garden', 'Add', 'Books', 'You']
function Item({ i, on, selected }: { i: number; on: () => void; selected: boolean }) {
  const c = useColor(),
    { reduced } = useDesign(),
    Icon = [House, Sprout, Plus, BookOpen, UserRound][i],
    v = useSharedValue(1)
  useEffect(() => {
    if (selected && !reduced)
      v.value = withSequence(
        withTiming(1.12, { duration: 120 }),
        withSpring(1, { damping: 12, stiffness: 195 }),
      )
  }, [selected, reduced])
  const bounce = useAnimatedStyle(() => ({ transform: [{ scale: v.value }] }))
  const color = selected ? (c.dark ? '#f5ffdf' : '#0c4b35') : c.dark ? '#c4daca' : '#3c564d'
  return (
    <Squish
      feedback="silent"
      accessibilityRole={i === 2 ? 'button' : 'tab'}
      accessibilityLabel={i === 2 ? 'Add a memory' : tabs[i]}
      accessibilityState={{ selected }}
      onPress={on}
      style={[s.grow, s.center, { height: 62, gap: 2 }]}
    >
      {i === 2 ? (
        <LinearGradient
          colors={['#70b898', c.action, '#104736']}
          style={[
            s.center,
            {
              width: 58,
              height: 58,
              borderWidth: 1.5,
              borderColor: '#ffffffac',
              borderRadius: 30,
              marginTop: -33,
              boxShadow: '0 5px 10px #0c3e3645',
            },
          ]}
        >
          <View
            style={{
              position: 'absolute',
              top: 2,
              left: 8,
              right: 8,
              height: 22,
              borderRadius: 20,
              backgroundColor: '#ffffff29',
              borderTopWidth: 1,
              borderColor: '#ffffffaa',
            }}
          />
          <Plus color="white" size={30} />
        </LinearGradient>
      ) : (
        <>
          <Animated.View style={bounce}>
            <Icon color={color} strokeWidth={selected ? 2.45 : 1.75} size={22} />
          </Animated.View>
          <T bold={selected} size={11.5} color={color}>
            {tabs[i]}
          </T>
        </>
      )}
    </Squish>
  )
}
/** The bottom bar sits on crystal glass, so it always reads in light ink. */
export function Dock(props: { name: string; tab: (s: string) => void }) {
  const design = useDesign(),
    c = useColor()
  return (
    <Design.Provider value={{ ...design, dark: true }}>
      <Theme.Provider value={{ ...darkColors, action: c.action, font: c.font, bg: c.bg }}>
        <DockBody {...props} />
      </Theme.Provider>
    </Design.Provider>
  )
}
function DockBody({ name, tab }: { name: string; tab: (s: string) => void }) {
  const { dark, reduced } = useDesign(),
    index = tabs.indexOf(name),
    [w, set] = useState(0),
    step = w / 5,
    L = useSharedValue(index),
    R = useSharedValue(index + 1),
    squash = useSharedValue(1),
    previous = useRef(index)
  function move(n: number) {
    const forward = n > previous.current
    previous.current = n
    if (reduced) {
      L.value = n
      R.value = n + 1
      return
    }
    const lead = (x: number) =>
      withSequence(
        withTiming(x + (forward ? 0.045 : -0.045), { duration: 220, easing: ease.out }),
        withSpring(x, { duration: 140, dampingRatio: 0.7 }),
      )
    const trail = (x: number) =>
      withDelay(
        60,
        withSequence(
          withTiming(x + (forward ? 0.03 : -0.03), { duration: 210, easing: ease.out }),
          withSpring(x, { duration: 90, dampingRatio: 0.75 }),
        ),
      )
    L.value = forward ? trail(n) : lead(n)
    R.value = forward ? lead(n + 1) : trail(n + 1)
    squash.value = withSequence(
      withTiming(0.92, { duration: 135 }),
      withTiming(1, { duration: 225, easing: ease.out }),
    )
  }
  useEffect(() => {
    if (previous.current !== index) move(index)
  }, [index, reduced])
  function select(i: number) {
    if (i === 2) {
      feel.pop()
      sound.pop()
      tab('Add')
      return
    }
    move(i)
    if (i !== index) {
      feel.pop()
      sound.pop()
      tab(tabs[i])
    }
  }
  const bar = useRef<React.ElementRef<typeof View>>(null),
    block = useRef(0)
  useEffect(() => {
    if (Platform.OS !== 'web' || !bar.current || !step) return
    const el = bar.current as unknown as HTMLElement
    let start: number | undefined,
      dragged = false
    const down = (e: PointerEvent) => {
      if (e.isPrimary) {
        start = e.clientX
        dragged = false
      }
    }
    const cursor = (e: PointerEvent) =>
      Math.max(0, Math.min(4, (e.clientX - el.getBoundingClientRect().left - 5) / step - 0.5))
    const movePointer = (e: PointerEvent) => {
      if (start === undefined || (Math.abs(e.clientX - start) < 7 && !dragged)) return
      dragged = true
      block.current = Date.now() + 300
      if (!reduced) {
        const x = cursor(e)
        L.value = x
        R.value = x + 1
      }
    }
    const up = (e: PointerEvent) => {
      if (start === undefined) return
      start = undefined
      if (dragged) {
        block.current = Date.now() + 310
        const x = cursor(e),
          i = Math.round(x)
        select(i === 2 ? (x < 2 ? 1 : 3) : i)
      }
    }
    const cancel = () => {
      start = undefined
      move(index)
    }
    el.addEventListener('pointerdown', down)
    window.addEventListener('pointermove', movePointer)
    window.addEventListener('pointerup', up, true)
    window.addEventListener('pointercancel', cancel)
    return () => {
      el.removeEventListener('pointerdown', down)
      window.removeEventListener('pointermove', movePointer)
      window.removeEventListener('pointerup', up, true)
      window.removeEventListener('pointercancel', cancel)
    }
  }, [step, index, reduced])
  const startDrag = () => feel.dragStart()
  // A light tick each time the dragged bubble slides over another tab.
  const slot = useSharedValue(-1)
  const cross = () => {
    feel.tick()
    sound.tick()
  }
  const endDrag = (i: number) => {
    select(i)
    setTimeout(() => feel.dragEnd(), 80)
  }
  const drag = Gesture.Pan()
    .enabled(Platform.OS !== 'web')
    .activeOffsetX([-7, 7])
    .onStart(() => {
      runOnJS(startDrag)()
    })
    .onUpdate((e) => {
      if (reduced || !step) return
      const x = Math.max(0, Math.min(4, (e.x - 5) / step - 0.5))
      const near = Math.round(x)
      if (slot.value !== -1 && near !== slot.value) runOnJS(cross)()
      slot.value = near
      L.value = x
      R.value = x + 1
    })
    .onFinalize((e, ok) => {
      slot.value = -1
      if (!ok || !step) {
        if (!reduced) {
          L.value = withTiming(index)
          R.value = withTiming(index + 1)
        }
        return
      }
      const i = Math.max(0, Math.min(4, Math.floor((e.x - 5) / step)))
      runOnJS(endDrag)(i === 2 ? (e.x - 5 < step * 2.5 ? 1 : 3) : i)
    })
  const bubble = useAnimatedStyle(() => ({
    left: step * L.value + 1,
    width: Math.max(1, step * (R.value - L.value) - 2),
    transform: [{ scaleY: squash.value }],
  }))
  return (
    <GestureDetector gesture={drag}>
      <Animated.View
        ref={bar}
        style={{
          position: 'absolute',
          bottom: 12,
          left: 16,
          right: 16,
          borderRadius: 42,
        }}
      >
        <View pointerEvents="none" style={s.fill}>
          <Crystal radius={42} blur={30} style={{ height: 72 }} />
        </View>
        <View
          style={{ margin: 5, flexDirection: 'row', alignItems: 'center' }}
          onLayout={(e) => set(e.nativeEvent.layout.width)}
        >
          {!!w && (
            <Animated.View
              key={reduced ? name : 'lens'}
              entering={FadeIn.duration(150)}
              pointerEvents="none"
              style={[
                {
                  position: 'absolute',
                  height: 58,
                  top: 2,
                  borderRadius: 32,
                  borderWidth: 1,
                  borderColor: '#ffffffb3',
                  boxShadow: 'inset 1.5px 1.5px 0 #ffffff, 0 6px 14px #0000002e',
                },
                bubble,
              ]}
            >
              <LinearGradient
                style={[s.fill, { borderRadius: 32 }]}
                colors={['#ffffff6b', '#ffffff1f', '#ffffff40']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
              />
              <View
                style={{
                  position: 'absolute',
                  left: 9,
                  right: 9,
                  top: 1,
                  borderRadius: 25,
                  height: 22,
                  borderTopWidth: 2,
                  borderTopColor: '#fffffff0',
                  backgroundColor: '#ffffff25',
                }}
              />
            </Animated.View>
          )}
          {tabs.map((t, i) => (
            <Item
              key={t}
              i={i}
              selected={index === i}
              on={() => {
                if (Date.now() >= block.current) select(i)
              }}
            />
          ))}
        </View>
      </Animated.View>
    </GestureDetector>
  )
}
