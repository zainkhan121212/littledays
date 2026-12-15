import React, { useRef } from 'react'
import { View, useWindowDimensions } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, {
  cancelAnimation,
  Easing,
  interpolate,
  runOnJS,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated'
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg'
import { useDesign } from './base'
import { feel } from '../feel/haptics'

const ARM = 72
const AnimatedPath = Animated.createAnimatedComponent(Path)

/**
 * Jelly pull-to-refresh. Pull down at the very top of the page: a soft jelly
 * drop hangs from the top edge and stretches with the finger. Past ~72 dp it
 * turns into a sprout with one haptic. On release it wobbles while the page
 * reloads, then springs back with a small bounce. A short pull springs back
 * and does nothing. Horizontal movement fails the gesture, so month swipes
 * and page turns still win.
 */
export function PullRefresh({
  enabled,
  top,
  refresh,
  children,
}: {
  enabled: boolean
  /** Current scroll offset of the page (0 at the top). */
  top: SharedValue<number>
  refresh: () => Promise<unknown> | unknown
  /** The page's react-native ScrollView. */
  children: React.ReactElement
}) {
  const { reduced } = useDesign(),
    { width } = useWindowDimensions(),
    pull = useSharedValue(0),
    armed = useSharedValue(0),
    wob = useSharedValue(0),
    busy = useRef(false)
  const settle = () => {
    cancelAnimation(wob)
    wob.value = withTiming(0, { duration: 160 })
    // Jelly: drops a little, then springs home with a soft overshoot.
    pull.value = reduced
      ? withTiming(0, { duration: 160 })
      : withSequence(
          withTiming(ARM * 0.95, { duration: 110, easing: Easing.out(Easing.quad) }),
          withSpring(0, { damping: 7, stiffness: 170, mass: 0.8 }),
        )
    armed.value = 0
  }
  const run = async () => {
    if (busy.current) return settle()
    busy.current = true
    if (!reduced)
      wob.value = withRepeat(withTiming(1, { duration: 520, easing: Easing.inOut(Easing.sin) }), -1, true)
    try {
      await Promise.all([refresh(), new Promise((r) => setTimeout(r, reduced ? 200 : 650))])
    } finally {
      busy.current = false
      feel.tick()
      settle()
    }
  }
  const tick = () => feel.tick()
  // The page's own scroll view must keep scrolling while the pull is tracked,
  // so the pull is linked to a Native gesture placed on that scroll view.
  const native = Gesture.Native()
  const pan = Gesture.Pan()
    .enabled(enabled)
    .simultaneousWithExternalGesture(native)
    .activeOffsetY(14)
    .failOffsetX([-18, 18])
    .onStart(() => {
      armed.value = 0
    })
    .onUpdate((e) => {
      if (top.value > 2 || e.translationY <= 0) {
        pull.value = 0
        return
      }
      // Rubber band: the jelly resists more the further it goes.
      const t = e.translationY
      pull.value = 140 * (1 - Math.exp(-t / 190))
      if (pull.value >= ARM && !armed.value) {
        armed.value = 1
        runOnJS(tick)()
      } else if (pull.value < ARM - 8 && armed.value) armed.value = 0
    })
    .onEnd(() => {
      if (armed.value && top.value <= 2) {
        pull.value = withSpring(ARM * 0.82, { damping: 9, stiffness: 200 })
        runOnJS(run)()
      } else pull.value = withSpring(0, { damping: 8, stiffness: 200 })
    })
  // The jelly body: hangs from the top edge, wider and rounder as it stretches,
  // and breathes sideways while the page reloads.
  const body = useAnimatedProps(() => {
    const p = Math.max(0, pull.value),
      cx = width / 2,
      h = p * 0.95,
      w = 46 + p * 0.55 + wob.value * 14,
      lean = (wob.value - 0.5) * 6,
      neck = w * (0.32 - Math.min(0.12, p / 900))
    return {
      d:
        `M${cx - w * 0.9} -3` +
        ` C${cx - neck} 0 ${cx - w / 2 + lean} ${h * 0.35} ${cx - w / 2 + lean} ${h * 0.62}` +
        ` C${cx - w / 2 + lean} ${h * 0.9} ${cx - w * 0.22} ${h + wob.value * 4} ${cx} ${h + wob.value * 4}` +
        ` C${cx + w * 0.22} ${h + wob.value * 4} ${cx + w / 2 + lean} ${h * 0.9} ${cx + w / 2 + lean} ${h * 0.62}` +
        ` C${cx + w / 2 + lean} ${h * 0.35} ${cx + neck} -3 ${cx + w * 0.9} -3Z`,
    }
  })
  const shine = useAnimatedProps(() => {
    const p = Math.max(0, pull.value),
      cx = width / 2,
      h = p * 0.95,
      w = 46 + p * 0.55
    return {
      d: `M${cx - w * 0.3} ${h * 0.45} Q${cx - w * 0.34} ${h * 0.72} ${cx - w * 0.16} ${h * 0.86}`,
      opacity: interpolate(p, [20, 60], [0, 0.9], 'clamp'),
    }
  })
  const layer = useAnimatedStyle(() => ({ opacity: interpolate(pull.value, [0, 10, 30], [0, 0.7, 1], 'clamp') }))
  const icon = useAnimatedStyle(() => ({
    opacity: interpolate(pull.value, [24, 50], [0, 1], 'clamp'),
    transform: [
      { translateY: Math.max(0, pull.value) * 0.95 * 0.5 - 15 },
      { scale: interpolate(pull.value, [24, ARM, 140], [0.5, 1, 1.12], 'clamp') + wob.value * 0.08 },
      { rotate: (wob.value - 0.5) * 16 + 'deg' },
    ],
  }))
  const sprout = useAnimatedStyle(() => ({ opacity: armed.value ? 1 : 0 }))
  const water = useAnimatedStyle(() => ({ opacity: armed.value ? 0 : 1 }))
  const shift = useAnimatedStyle(() => ({ transform: [{ translateY: Math.max(-6, pull.value * 0.6) }] }))
  return (
    <GestureDetector gesture={pan}>
      <View style={{ flex: 1 }}>
        <Animated.View
          pointerEvents="none"
          style={[{ position: 'absolute', top: 0, left: 0, right: 0, height: 150, zIndex: 3 }, layer]}
        >
          <Svg width={width} height={150}>
            <Defs>
              <LinearGradient id="jelly" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#bfe8d6" stopOpacity="0.55" />
                <Stop offset="1" stopColor="#7cc3a5" stopOpacity="0.92" />
              </LinearGradient>
            </Defs>
            <AnimatedPath animatedProps={body} fill="url(#jelly)" stroke="#3d7e64" strokeWidth={1.2} />
            <AnimatedPath animatedProps={shine} stroke="#ffffff" strokeWidth={3} strokeLinecap="round" fill="none" />
          </Svg>
          <Animated.View style={[{ position: 'absolute', top: 0, alignSelf: 'center' }, icon]}>
            <Animated.View style={water}>
              <Svg width={30} height={30} viewBox="0 0 30 38">
                <Path d="M15 6C15 6 6 18 6 25a9 9 0 0 0 18 0C24 18 15 6 15 6Z" fill="#e9fbf2" opacity={0.9} />
              </Svg>
            </Animated.View>
            <Animated.View style={[{ position: 'absolute', top: 0, left: 0 }, sprout]}>
              <Svg width={30} height={30} viewBox="0 0 30 38">
                <Path
                  d="M15 36V18M15 24C7 24 5 16 5 12c6 0 10 4 10 12Zm0-4c0-7 4-12 11-12 0 6-4 12-11 12Z"
                  fill="#5f9a4f"
                  stroke="#2f5d33"
                  strokeWidth={1.5}
                />
              </Svg>
            </Animated.View>
          </Animated.View>
        </Animated.View>
        <Animated.View style={[{ flex: 1 }, shift]}>
          <GestureDetector gesture={native}>{children}</GestureDetector>
        </Animated.View>
      </View>
    </GestureDetector>
  )
}
