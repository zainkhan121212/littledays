import { useSky } from './context'
export { useSky, Sky } from './context'
import React, { useState, useEffect, useCallback, useRef } from 'react'
import { View, Image, AppState, StyleSheet, useWindowDimensions, Platform } from 'react-native'
import { useLowPowerMode } from 'expo-battery'
import { LinearGradient } from 'expo-linear-gradient'
import { VideoView, useVideoPlayer } from 'expo-video'
import Animated, {
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  cancelAnimation,
  withRepeat,
  withTiming,
  Easing,
} from 'react-native-reanimated'
import { sceneOf, backdropOf, SCENES, type Moment } from './moment'
import { scenes } from './media'
import { useDesign } from '../design/base'
export const useSaver = Platform.OS === 'web' ? () => false : useLowPowerMode
const fill = StyleSheet.absoluteFill
const base: Record<string, string> = {
  hero_day_summer: '#2E6C36',
  sunset_summer: '#6f7a3c',
  rain_evening: '#444e44',
  night_stars: '#142d32',
  autumn_golden: '#7C682E',
  winter_misty: '#7d8e73',
  ...Object.fromEntries(SCENES.map((x) => [x.art, x.base])),
}
/** Development only: force one scene to preview new art. Leave as undefined. */
const DEV_SCENE: ReturnType<typeof sceneOf> | undefined = undefined
/** Scenes that have real painted art; others fall back to the painted day (night keeps its own). */
const PAINTED = new Set(['hero_day_summer', 'sunset_summer', 'rain_evening', ...SCENES.map((x) => x.art)])
function Loop({ file }: { file: number }) {
  const player = useVideoPlayer(file, (p) => {
    p.muted = true
    p.loop = true
    p.play()
  })
  return (
    <VideoView
      style={fill}
      nativeControls={false}
      contentFit="cover"
      player={player}
      surfaceType="textureView"
    />
  )
}
export function WeatherFX({ kind, header = false }: { kind: Moment['weather']; header?: boolean }) {
  const t = useSharedValue(0),
    { reduced } = useDesign(),
    { width } = useWindowDimensions()
  const rain = kind === 'rain',
    snow = kind === 'snow',
    mist = kind === 'mist'
  useEffect(() => {
    if (reduced) return
    t.value = withRepeat(
      withTiming(1, {
        duration: rain ? 1900 : snow ? 7200 : header ? 1700 : 12000,
        easing: Easing.linear,
      }),
      header && !rain && !snow ? 1 : -1,
      !rain && !snow && !header,
    )
    return () => cancelAnimation(t)
  }, [reduced, kind, header])
  const motion = useAnimatedStyle(() => ({
    opacity: header && !snow && !rain ? Math.sin(t.value * Math.PI) * 0.65 : 1,
    transform: [
      {
        translateX:
          (header && !snow && !rain ? -width : 0) +
          t.value * (rain ? -21 : snow ? 38 : header ? width * 2 : 74),
      },
      { translateY: rain || snow ? t.value * (header ? 110 : 600) : 0 },
    ],
  }))
  if (reduced) return null
  const period = header ? 110 : 600
  return (
    <Animated.View pointerEvents="none" style={[fill, motion]}>
      {header && !rain && !snow ? (
        <LinearGradient
          style={[fill, { width: 120, transform: [{ skewX: '-24deg' }] }]}
          colors={['#ffffff00', '#ffe4a8aa', '#ffffff00']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
        />
      ) : mist ? (
        <LinearGradient
          colors={['#ffffff00', '#ffffff88', '#ffffff00']}
          style={{
            position: 'absolute',
            left: -160,
            top: '25%',
            height: '45%',
            width: '110%',
            borderRadius: 300,
            transform: [{ rotate: '-7deg' }],
          }}
        />
      ) : (
        Array.from({ length: header ? 6 : rain || snow ? 28 : 10 }, (_, i) =>
          [0, 1, 2, 3].slice(0, header ? 2 : 3).map((k) => (
            <View
              key={i + '-' + k}
              style={{
                position: 'absolute',
                left: (((i * 39.1) % 117) - 8 + '%') as any,
                top: ((i * 89.3) % period) + (k - 1) * period,
                width: rain ? (header ? 3 : 1) : 3 + (i % 4),
                height: rain ? 12 + (i % 14) : 3 + (i % 4),
                backgroundColor: snow || rain ? '#fff' : '#fff8b8',
                borderRadius: 9,
                opacity: rain ? 0.28 : snow ? 0.78 : 0.4,
                transform: [{ rotate: '3deg' }],
              }}
            />
          )),
        )
      )}
    </Animated.View>
  )
}
export function useActivity() {
  const [active, set] = useState(true),
    [idle, rest] = useState(false),
    [paused, count] = useState(0),
    last = useRef(Date.now())
  const pause = useCallback((on: boolean) => count((n) => Math.max(0, n + (on ? 1 : -1))), [])
  const touch = useCallback(() => {
    last.current = Date.now()
    rest(false)
  }, [])
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      set(s === 'active')
      if (s === 'active') touch()
    })
    const timer = setInterval(() => {
      if (Date.now() - last.current >= 120000) rest(true)
    }, 5000)
    return () => {
      clearInterval(timer)
      sub.remove()
    }
  }, [])
  return { pause, touch, active, still: !active || paused > 0 || idle }
}
const STARS = Array.from({ length: 34 }, (_, i) => ({
  x: (i * 37.7) % 100,
  y: ((i * 53.3) % 38) + 1,
  r: i % 5 === 0 ? 2.2 : i % 3 === 0 ? 1.6 : 1.1,
  o: 0.45 + ((i * 7) % 5) / 10,
}))
/** Moonlight over the painted meadow: deep blue wash, a soft moon and stars. */
function NightGrade() {
  return (
    <View style={fill} pointerEvents="none">
      <LinearGradient
        style={fill}
        colors={['#040b22f2', '#0a1636d9', '#0b1d2ec4', '#08140fcc']}
        locations={[0, 0.35, 0.6, 1]}
      />
      {STARS.map((st, i) => (
        <View
          key={i}
          style={{
            position: 'absolute',
            left: (st.x + '%') as any,
            top: (st.y + '%') as any,
            width: st.r * 2,
            height: st.r * 2,
            borderRadius: st.r,
            backgroundColor: '#fffbea',
            opacity: st.o,
          }}
        />
      ))}
      <View
        style={{
          position: 'absolute',
          top: '9%',
          right: '10%',
          width: 54,
          height: 54,
          borderRadius: 27,
          backgroundColor: '#fff6d8',
          boxShadow: '0 0 40px 14px #fff3c455',
        }}
      />
    </View>
  )
}
/** A painting that breathes: a very slow drift and zoom, like a camera resting on it. */
function Drift({ on, children }: { on: boolean; children: React.ReactNode }) {
  const t = useSharedValue(0)
  useEffect(() => {
    t.value = on
      ? withRepeat(withTiming(1, { duration: 26000, easing: Easing.inOut(Easing.sin) }), -1, true)
      : withTiming(0, { duration: 600 })
  }, [on, t])
  const style = useAnimatedStyle(() => ({
    transform: [
      { scale: 1.03 + t.value * 0.05 },
      { translateX: (t.value - 0.5) * 14 },
      { translateY: -t.value * 6 },
    ],
  }))
  return <Animated.View style={[fill, style]}>{children}</Animated.View>
}
export function SceneBackground({
  name,
  still,
  scene,
}: {
  name: string
  still: boolean
  /** A picked backdrop id (Themes), or 'auto'/undefined to follow the sky. */
  scene?: string
}) {
  const { moment, y } = useSky(),
    { dark, reduced } = useDesign(),
    { height, width } = useWindowDimensions()
  const drop = backdropOf(moment, DEV_SCENE ? undefined : scene),
    wanted = DEV_SCENE ?? drop.art,
    // Night uses the same painted meadow, graded to moonlight (no drawn scene).
    night = DEV_SCENE ? DEV_SCENE === 'night_stars' : drop.moonlight,
    key = PAINTED.has(wanted) ? wanted : 'hero_day_summer',
    asset = scenes[key],
    // A painted scene (one with a real video loop) fills the whole screen;
    // the older code-drawn stills keep their short band at the top.
    painted = PAINTED.has(key),
    // Wide screens (tablets) get one full-screen painting; phones get the framed
    // view on Home plus the painting's grass continued behind the calendar.
    wide = width > 710,
    freeze = reduced || still || !['Home', 'Garden', 'Monthly garden'].includes(name)
  const scroll = useAnimatedStyle(() => ({
    transform: [{ translateY: reduced ? 0 : -Math.min(180, Math.max(0, y?.value || 0) * 0.3) }],
  }))
  const exposed = name === 'Home' || name === 'Monthly garden' || name === 'Garden',
    editor = /memory|Write a letter/.test(name)
  const h = painted
    ? // One painting fills the whole screen; the crystal glass blurs its lower part.
      height + 185
    : name === 'Home'
      ? Math.max(340, Math.min(height * 0.46, 460))
      : name === 'Monthly garden' || name === 'Garden'
        ? Math.max(525, height * 0.75)
        : Math.min(850, height)
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={drop.label}
      pointerEvents="none"
      style={[fill, { backgroundColor: dark ? '#0e241e' : '#b2cbb7', overflow: 'hidden' }]}
    >
      <Animated.View style={[fill, { bottom: -185 }, scroll]}>
        <Animated.View
          key={key}
          entering={FadeIn.duration(reduced ? 150 : 1500)}
          exiting={FadeOut.duration(reduced ? 150 : 1500)}
          style={[fill, { backgroundColor: base[key] }]}
        >
          <View
            style={
              // In the garden the painting rises so its meadow sits under the flowers.
              painted && /garden/i.test(name)
                ? { height: h + height * 0.55, marginTop: -height * 0.55 }
                : { height: h }
            }
          >
            <Drift on={painted && !freeze && (!asset.loop || night)}>
              <Image
                style={[fill, { width: '100%', height: '100%' }]}
                resizeMode={painted || width > 710 ? 'cover' : 'stretch'}
                source={asset.poster}
              />
            </Drift>
            {!freeze && !night && asset.loop && Platform.OS !== 'web' && <Loop file={asset.loop} />}
            {night && <NightGrade />}
            {!painted && (
              <LinearGradient
                colors={['transparent', base[key]]}
                style={{ position: 'absolute', bottom: -1, height: 100, width: '100%' }}
              />
            )}
          </View>
          {/* A picked scene keeps its own light: no live cloud or dawn grade over it. */}
          {!drop.manual && moment.weather === 'cloudy' && (
            <View style={[fill, { backgroundColor: '#6c768426' }]} />
          )}
          {!drop.manual && moment.phase === 'dawn' && (
            <LinearGradient style={fill} colors={['#96c9ff70', '#efabbc40']} />
          )}
          {!freeze && drop.fx && <WeatherFX kind={drop.fx} />}
        </Animated.View>
      </Animated.View>
      <LinearGradient
        colors={
          painted
            ? dark
              ? ['#061912ae', '#06191249', '#0c1a144d']
              : ['#fffceeca', '#fffcee10', '#0c1a1433']
            : dark
              ? ['#061d26bb', '#10251f22', '#0c302bc4']
              : ['#fffff5cc', '#fff8d508', '#e6eedbae']
        }
        locations={[0, 0.28, 1]}
        style={fill}
      />
      {!exposed && (
        <View
          style={[
            fill,
            {
              backgroundColor: painted
                ? dark
                  ? '#081e1bba'
                  : '#fffbeecc'
                : dark
                  ? '#0c211d94'
                  : name === 'Memories'
                    ? '#fff9eb50'
                    : '#fffdf1a8',
            },
          ]}
        />
      )}
      {editor && <View style={[fill, { backgroundColor: dark ? '#0000004d' : '#fdf8ed4d' }]} />}
    </View>
  )
}
