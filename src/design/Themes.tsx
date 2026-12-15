/**
 * Themes: pick the painted backdrop for this journal.
 *
 * The whole visible app (dock included) is one surface. Opening the drawer
 * slides that surface aside, scales it down a touch and rounds its exposed
 * edge, while the panel of scenes appears behind it. One progress value (0
 * closed → 1 open) drives every part of the motion, so a drag, a tap, Back,
 * Apply and Cancel all move the same thing. Only translate, a small uniform
 * scale and corner radius are animated: text and photos never stretch.
 * Reduced motion swaps the slide for a short fade.
 */
import React, { useEffect, useRef, useState } from 'react'
import {
  View,
  Image,
  ScrollView,
  BackHandler,
  StyleSheet,
  useWindowDimensions,
  type LayoutChangeEvent,
} from 'react-native'
import Animated, {
  Easing,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import { Check, Palette, Sparkles } from 'lucide-react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { T, Button, Theme, useColor, dark as darkColors } from '../ui'
import { useDesign, Squish as Pressable } from './base'
import { SCENES, sceneInfo } from '../scene/moment'
import { scenes, thumbs } from '../scene/media'

/** Width of the app left visible at rest, in points. */
export const SLIVER = 68
const SCALE = 0.9
const RADIUS = 46

// ───────── opening from anywhere (header button, You → Appearance) ─────────
const openers = new Set<() => void>()
/** Opens the Themes drawer. Safe to call from any screen. */
export function openThemes() {
  openers.forEach((f) => f())
}

/** The small palette control for the top header. */
export function ThemesButton() {
  const c = useColor()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Background themes"
      accessibilityHint="Opens a panel of painted backgrounds"
      hitSlop={6}
      onPress={openThemes}
      style={{
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: c.dark ? '#ffffff1f' : '#ffffffb3',
        borderWidth: 1,
        borderColor: c.dark ? '#ffffff2e' : '#17402f1f',
      }}
    >
      <Palette size={21} color={c.ink} strokeWidth={1.85} />
    </Pressable>
  )
}

/**
 * Wraps the app. `value` is the saved choice ('auto' or a scene id);
 * `preview` is what the app shows right now; `onPreview` changes it while the
 * drawer is open, and `onApply` saves.
 */
export function ThemeStage({
  value,
  preview,
  onPreview,
  onApply,
  disabled,
  children,
}: {
  value: string
  preview: string | undefined
  onPreview: (id: string | undefined) => void
  onApply: (id: string) => void
  disabled?: boolean
  children: React.ReactNode
}) {
  const { reduced } = useDesign(),
    { bg } = useColor(),
    { width } = useWindowDimensions(),
    p = useSharedValue(0),
    [open, setOpen] = useState(false),
    // The panel stays mounted until the surface has fully come back.
    [shown, setShown] = useState(false),
    reducedV = useSharedValue(reduced ? 1 : 0)
  reducedV.value = reduced ? 1 : 0
  // Where the surface's left edge rests: SLIVER points from the right.
  const travel = width - SLIVER - (width * (1 - SCALE)) / 2
  const animate = (to: 0 | 1, after?: () => void) => {
    const done = (ok?: boolean) => {
      'worklet'
      if (ok && after) runOnJS(after)()
    }
    p.value = reduced
      ? withTiming(to, { duration: 180, easing: Easing.out(Easing.quad) }, done)
      : withSpring(to, { duration: 380, dampingRatio: 0.92 }, done)
  }
  const show = () => {
    if (disabled) return
    setShown(true)
    setOpen(true)
    onPreview(value)
    animate(1)
  }
  const close = (keep: boolean) => {
    setOpen(false)
    // Cancel restores exactly what was saved before the drawer opened.
    if (!keep) onPreview(undefined)
    animate(0, () => setShown(false))
  }
  const latest = useRef({ show, close })
  latest.current = { show, close }
  useEffect(() => {
    const f = () => latest.current.show()
    openers.add(f)
    return () => {
      openers.delete(f)
    }
  }, [])
  // Android Back closes the drawer first (registered last, so it runs first).
  useEffect(() => {
    if (!open) return
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      latest.current.close(false)
      return true
    })
    return () => sub.remove()
  }, [open])
  const apply = () => {
    const id = preview ?? value
    onApply(id)
    close(true)
    // The saved value now equals the preview; let the app read it from prefs.
    setTimeout(() => onPreview(undefined), 420)
  }
  // Drag the sliver back towards the middle to close; tap it to close.
  const pan = Gesture.Pan()
    .activeOffsetX([-12, 12])
    .failOffsetY([-24, 24])
    .onUpdate((e) => {
      if (reducedV.value) return
      p.value = Math.max(0, Math.min(1, 1 + e.translationX / travel))
    })
    .onEnd((e) => {
      if (reducedV.value) return
      if (p.value < 0.72 || e.velocityX < -600) runOnJS(close)(false)
      else p.value = withSpring(1, { duration: 300, dampingRatio: 0.92 })
    })
  const tap = Gesture.Tap().onEnd((_e, ok) => {
    if (ok) runOnJS(close)(false)
  })
  const surface = useAnimatedStyle(() => {
    const v = p.value
    if (reducedV.value) {
      // A short fade: out where it was, in where it rests. No sliding.
      return {
        opacity: v < 0.5 ? 1 - v * 2 : (v - 0.5) * 2,
        transform: [{ translateX: v < 0.5 ? 0 : travel }, { scale: v < 0.5 ? 1 : SCALE }],
        borderRadius: v < 0.5 ? 0 : RADIUS,
      }
    }
    // Corners round early, so the edge is already curved while it moves.
    const curve = interpolate(v, [0, 0.35, 1], [0, RADIUS * 0.8, RADIUS], 'clamp')
    return {
      opacity: 1,
      transform: [{ translateX: v * travel }, { scale: 1 - (1 - SCALE) * v }],
      borderTopLeftRadius: curve,
      borderBottomLeftRadius: curve,
      borderTopRightRadius: curve * 0.6,
      borderBottomRightRadius: curve * 0.6,
    }
  })
  const shade = useAnimatedStyle(() => ({ opacity: p.value * 0.18 }))
  return (
    <View style={{ flex: 1 }}>
      {shown && (
        <Panel
          p={p}
          width={width}
          value={value}
          current={preview ?? value}
          pick={onPreview}
          apply={apply}
          cancel={() => close(false)}
        />
      )}
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          {
            overflow: 'hidden',
            backgroundColor: bg,
            boxShadow: shown ? '-18px 0 44px #00000059' : undefined,
          },
          surface,
        ]}
        accessibilityElementsHidden={open}
        importantForAccessibility={open ? 'no-hide-descendants' : 'auto'}
      >
        {children}
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: '#000' }, shade]}
        />
        {open && (
          <GestureDetector gesture={Gesture.Exclusive(pan, tap)}>
            <View
              style={StyleSheet.absoluteFill}
              accessible
              accessibilityRole="button"
              accessibilityLabel="Close backgrounds without saving"
              onAccessibilityTap={() => close(false)}
            />
          </GestureDetector>
        )}
      </Animated.View>
    </View>
  )
}

function Panel({
  p,
  width,
  value,
  current,
  pick,
  apply,
  cancel,
}: {
  p: SharedValue<number>
  width: number
  value: string
  current: string
  pick: (id: string) => void
  apply: () => void
  cancel: () => void
}) {
  const c = useColor()
  const ink = { ...darkColors, action: c.action, font: c.font, bg: c.bg }
  const [inner, setInner] = useState(width - SLIVER - 12)
  const fade = useAnimatedStyle(() => ({
    opacity: interpolate(p.value, [0, 0.4, 1], [0, 0.55, 1], 'clamp'),
    transform: [{ translateX: interpolate(p.value, [0, 1], [-24, 0], 'clamp') }],
  }))
  const art = sceneInfo(current)?.art
  const gap = 10,
    tile = Math.floor((inner - gap) / 2)
  return (
    <View
      style={StyleSheet.absoluteFill}
      accessibilityViewIsModal
      importantForAccessibility="yes"
    >
      {/* The chosen painting fills the room behind the app: a full-screen preview. */}
      <Animated.View style={[StyleSheet.absoluteFill, fade]}>
        <View style={[StyleSheet.absoluteFill, { backgroundColor: '#0d1f19' }]} />
        {art && (
          <Image
            source={scenes[art]?.poster}
            style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]}
            resizeMode="cover"
          />
        )}
        <LinearGradient
          style={StyleSheet.absoluteFill}
          colors={['#071711e6', '#071711b3', '#071711d9']}
          locations={[0, 0.5, 1]}
        />
      </Animated.View>
      <Theme.Provider value={ink}>
        <Animated.View
          style={[{ flex: 1, width: width - SLIVER, paddingTop: 44 }, fade]}
          onLayout={(e: LayoutChangeEvent) =>
            setInner(Math.max(200, e.nativeEvent.layout.width - 36))
          }
        >
          <View style={{ paddingHorizontal: 18, paddingBottom: 10, gap: 2 }}>
            <View accessibilityRole="header">
              <T size={27} serif>
                Background
              </T>
            </View>
            <T size={14} muted>
              Only the backdrop changes. Your memories keep their own weather and time of day.
            </T>
          </View>
          <ScrollView
            contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 18, gap }}
            showsVerticalScrollIndicator={false}
          >
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ selected: current === 'auto' }}
              accessibilityLabel="Automatic"
              accessibilityHint="Follows time of day, weather and moonlight"
              onPress={() => pick('auto')}
              style={[
                styles.auto,
                {
                  borderColor: current === 'auto' ? '#ffffff' : '#ffffff33',
                  backgroundColor: current === 'auto' ? '#ffffff2e' : '#ffffff14',
                },
              ]}
            >
              <Sparkles size={22} color="#fff6d8" strokeWidth={1.8} />
              <View style={{ flex: 1 }}>
                <T bold size={16}>
                  Automatic
                </T>
                <T size={13} muted>
                  Day, sunset, weather and moonlight
                </T>
              </View>
              {current === 'auto' && <Mark />}
            </Pressable>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap }}>
              {SCENES.map((x) => {
                const on = current === x.id
                return (
                  <Pressable
                    key={x.id}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                    accessibilityLabel={x.name + (value === x.id ? ', saved' : '')}
                    onPress={() => pick(x.id)}
                    style={{ width: tile, gap: 5 }}
                  >
                    <View
                      style={{
                        width: tile,
                        height: Math.round(tile * 1.12),
                        borderRadius: 18,
                        overflow: 'hidden',
                        borderWidth: on ? 3 : 1,
                        borderColor: on ? '#ffffff' : '#ffffff40',
                      }}
                    >
                      <Image
                        source={thumbs[x.id]}
                        style={{ width: '100%', height: '100%' }}
                        resizeMode="cover"
                      />
                      {on && (
                        <View style={{ position: 'absolute', top: 7, right: 7 }}>
                          <Mark />
                        </View>
                      )}
                    </View>
                    <T bold={on} size={14} lines={1}>
                      {x.name}
                    </T>
                  </Pressable>
                )
              })}
            </View>
          </ScrollView>
          <View style={{ flexDirection: 'row', gap: 10, padding: 16, paddingBottom: 28 }}>
            <Button kind="soft" flex label="Cancel" on={cancel} />
            <Button flex label="Apply" on={apply} />
          </View>
        </Animated.View>
      </Theme.Provider>
    </View>
  )
}

function Mark() {
  return (
    <View
      style={{
        width: 26,
        height: 26,
        borderRadius: 13,
        backgroundColor: '#ffffff',
        alignItems: 'center',
        justifyContent: 'center',
        boxShadow: '0 2px 6px #0000004d',
      }}
    >
      <Check size={16} color="#173e34" strokeWidth={3} />
    </View>
  )
}

const styles = StyleSheet.create({
  auto: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 20,
    borderWidth: 1.5,
  },
})
