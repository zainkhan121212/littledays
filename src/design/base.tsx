import React, { createContext, useContext, useEffect, useState } from 'react'
import Svg, { Path, Ellipse } from 'react-native-svg'
import {
  View,
  Pressable,
  Platform,
  StyleSheet,
  AccessibilityInfo,
  type ViewStyle,
  type PressableProps,
  type StyleProp,
} from 'react-native'
import { BlurView, BlurTargetView } from 'expo-blur'
import { LinearGradient } from 'expo-linear-gradient'
import Animated, {
  useReducedMotion,
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  FadeIn,
  FadeInDown,
  withRepeat,
  interpolate,
} from 'react-native-reanimated'
import { feel } from '../feel/haptics'
import { sound } from '../feel/sound'
import { ease, r, t, spring } from './tokens'
type Target = React.RefObject<React.ElementRef<typeof BlurTargetView> | null>
export const Design = createContext<{ dark: boolean; reduced: boolean; target?: Target }>({
  dark: false,
  reduced: false,
})
export const useDesign = () => useContext(Design)
export function useReduce(forced = false) {
  const nativePref = useReducedMotion()
  const [pref, set] = useState(() =>
    Platform.OS === 'web'
      ? !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      : nativePref,
  )
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(set)
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', set)
    return () => sub.remove()
  }, [])
  return forced || pref
}
export function Glass({
  children,
  style,
  radius = r.md,
  intensity,
  tint,
  live = false,
}: {
  children?: React.ReactNode
  style?: StyleProp<ViewStyle>
  radius?: number
  intensity?: number
  tint?: string
  live?: boolean
}) {
  const { dark, target } = useDesign()
  const film =
    tint ||
    (dark
      ? live
        ? 'rgba(15,28,23,.69)'
        : 'rgba(22,46,38,.91)'
      : live
        ? 'rgba(255,255,248,.70)'
        : 'rgba(255,255,250,.84)')
  const inner = <View style={{ position: 'relative' }}>{children}</View>
  const flat = StyleSheet.flatten(style) || {}
  return (
    <View
      style={[
        { borderRadius: radius, boxShadow: '0 7px 22px #0e302619' },
        style,
        { overflow: 'hidden', backgroundColor: undefined },
      ]}
    >
      {live && target && (
        <BlurView
          pointerEvents="none"
          style={StyleSheet.absoluteFill}
          blurTarget={target}
          blurMethod="dimezisBlurViewSdk31Plus"
          intensity={intensity ?? (dark ? 50 : 40)}
          tint={dark ? 'dark' : 'light'}
        />
      )}
      <View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { backgroundColor: flat.backgroundColor || film }]}
      />
      <LinearGradient
        pointerEvents="none"
        colors={
          dark ? ['#ffffff11', '#ffffff02', '#102d2408'] : ['#ffffff77', '#ffffff08', '#d3ead520']
        }
        style={[
          StyleSheet.absoluteFill,
          {
            borderRadius: radius,
            borderWidth: 1,
            borderColor: dark ? '#ffffff20' : '#ffffff8c',
            borderTopColor: dark ? '#ffffff39' : '#ffffffed',
          },
        ]}
      />
      {inner}
    </View>
  )
}
const Tap = Animated.createAnimatedComponent(Pressable)
export function Squish({
  style,
  feedback = 'tap',
  onPress,
  onPressIn,
  onPressOut,
  onLongPress,
  ...props
}: PressableProps & { feedback?: 'tap' | 'tick' | 'silent' }) {
  const { reduced } = useDesign(),
    value = useSharedValue(0)
  const motion = useAnimatedStyle(() => ({
    opacity: 1 - value.value * 0.14,
    transform: [{ scale: 1 - value.value * (reduced ? 0 : 0.04) }],
  }))
  const base = typeof style === 'function' ? style({ pressed: false }) : style
  const flat = StyleSheet.flatten(base)
  return (
    <Tap
      accessibilityRole="button"
      {...props}
      onPressIn={(e) => {
        value.value = withTiming(1, { duration: t.press })
        onPressIn?.(e)
      }}
      onPressOut={(e) => {
        value.value = withTiming(0, { duration: t.release, easing: ease.out })
        onPressOut?.(e)
      }}
      onLongPress={
        onLongPress
          ? (e) => {
              feel.longPress()
              onLongPress(e)
            }
          : undefined
      }
      onPress={(e) => {
        if (feedback !== 'silent') {
          feel[feedback]()
          if (feedback === 'tick') sound.tick()
          else sound.tap()
        }
        onPress?.(e)
      }}
      style={[base, motion, props.disabled && { opacity: flat?.opacity ?? 0.48 }]}
    />
  )
}
export function FadeInList({ children, index = 0 }: { children: React.ReactNode; index?: number }) {
  const { reduced } = useDesign()
  if (index >= 8) return <>{children}</>
  return (
    <Animated.View
      entering={
        reduced
          ? FadeIn.duration(150)
          : FadeInDown.withInitialValues({ transform: [{ translateY: 8 }] })
              .duration(260)
              .delay(index * t.stagger)
      }
    >
      {children}
    </Animated.View>
  )
}
export function Loader({ shimmer = false }: { shimmer?: boolean }) {
  const { reduced } = useDesign(),
    x = useSharedValue(0)
  useEffect(() => {
    x.value = reduced ? 0 : withRepeat(withTiming(1, { duration: shimmer ? 1400 : 800 }), -1, !shimmer)
  }, [reduced, shimmer])
  const motion = useAnimatedStyle(() => ({
    opacity: 0.65 + 0.35 * x.value,
    transform: [
      { translateX: shimmer ? interpolate(x.value, [0, 1], [-210, 210]) : 0 },
      { scale: shimmer ? 1 : 0.8 + 0.2 * x.value },
    ],
  }))
  return (
    <View
      accessibilityLabel="Loading"
      accessibilityRole="progressbar"
      style={{
        alignItems: 'center',
        alignSelf: 'stretch',
        justifyContent: 'center',
        minHeight: 64,
        borderRadius: 22,
        overflow: 'hidden',
        backgroundColor: shimmer ? '#ffffff55' : undefined,
      }}
    >
      <Animated.View style={motion}>
        {shimmer ? (
          <LinearGradient
            colors={['#ffffff00', '#ffffffcc', '#ffffff00']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={{ width: 130, height: 75 }}
          />
        ) : (
          <Svg width={48} height={55} viewBox="0 0 48 55">
            <Path
              d="M24 53Q19 27 24 21M24 46Q8 43 6 31Q19 31 24 46M24 50Q43 43 42 31Q30 33 24 50"
              stroke="#70a455"
              strokeWidth={2}
              fill="#8aba6d"
            />
            <Ellipse cx={24} cy={16} rx={9} ry={14} fill="#ffc461" />
            <Path d="M24 31 Q5 29 11 8 Q26 11 24 31 Q22 11 37 8 Q42 29 24 31" fill="#ee7634" />
          </Svg>
        )}
      </Animated.View>
    </View>
  )
}
export function SoftPhoto({ style, onLoad, ...props }: import('react-native').ImageProps) {
  const v = useSharedValue(0)
  const fade = useAnimatedStyle(() => ({ opacity: v.value }))
  return (
    <Animated.Image
      {...props}
      style={[style, fade]}
      onLoad={(e) => {
        v.value = withTiming(1, { duration: 200 })
        onLoad?.(e)
      }}
    />
  )
}
