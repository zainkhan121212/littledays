import React, { useState, useEffect, useCallback } from 'react'
import { AppState, View, Text, Pressable, StyleSheet, useWindowDimensions } from 'react-native'
import Svg, { Path, Circle, G } from 'react-native-svg'
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  useAnimatedProps,
  withTiming,
  Easing,
  interpolate,
  runOnJS,
  ReduceMotion,
  type SharedValue,
} from 'react-native-reanimated'
import { feel } from '../feel/haptics'
import { sound } from '../feel/sound'
import { useDesign } from './base'
const brand = 'LittleDays',
  cream = '#F6EEDC'
const Stroke = Animated.createAnimatedComponent(Path)
const vines = [
  'M84 122C63 123 31 108 57 74S125 78 130 48 Q137 20 116 27 Q105 34 117 38',
  'M108 104Q84 92 91 62 Q100 37 72 36',
  'M176 102C154 71 215 60 194 44 Q178 30 167 52',
  'M235 111 C216 80 252 56 270 75S299 118 309 83Q320 54 302 51',
  'M290 119C321 138 255 181 207 154S169 204 134 178Q116 161 137 155',
  'M149 131C111 164 78 119 55 148Q36 175 75 182',
]
const leaves = [
  [60, 71, -54],
  [86, 58, 28],
  [100, 62, -72],
  [128, 50, -16],
  [154, 83, -30],
  [184, 73, 53],
  [194, 66, 18],
  [232, 88, -34],
  [257, 67, -15],
  [279, 83, 78],
  [308, 76, 35],
  [305, 93, 110],
  [265, 152, 120],
  [244, 159, 162],
  [206, 154, -20],
  [165, 181, 160],
  [123, 168, 210],
  [101, 140, 178],
  [65, 139, -23],
  [53, 168, 142],
  [44, 106, -82],
]
const flowers = [
  [67, 69, 65],
  [43, 136, 39],
  [122, 34, 32],
  [184, 59, 40],
  [247, 71, 23],
  [306, 60, 34],
  [284, 148, 30],
  [194, 161, 40],
  [142, 184, 22],
  [83, 175, 26],
]
function Vine({ d, t }: { d: string; t: SharedValue<number> }) {
  const motion = useAnimatedProps(() => ({
    strokeDashoffset: interpolate(t.value, [190, 790], [285, 0], 'clamp'),
  }))
  return (
    <Stroke
      d={d}
      animatedProps={motion}
      fill="none"
      stroke="#91ae58"
      strokeWidth={2}
      strokeLinecap="round"
      strokeDasharray={[285, 285]}
    />
  )
}
export function Bloom() {
  return (
    <Svg viewBox="-32 -32 64 64" height="100%" width="100%">
      {Array.from({ length: 7 }, (_, i) => (
        <G key={i} rotation={(i * 360) / 7}>
          <Path
            d="M0 2 C-17 -10 -15 -30 -4 -30 Q8 -34 12 -19 Q14 -8 0 2"
            fill={i % 2 ? '#f97a31' : '#ff8c37'}
          />
          <Path
            d="M0 -4 C-10 -14 -8 -23 -3 -24 Q5 -26 6 -18 Q7 -11 0 -10 Q-5 -13 -1 -18"
            stroke={cream}
            strokeWidth={1.35}
            fill="none"
            strokeLinecap="round"
          />
        </G>
      ))}
      <Circle r={6} fill="#ffdb77" />
      <Circle r={2.8} fill="#943f24" />
    </Svg>
  )
}
function Sprig({
  t,
  item,
  i,
  leaf = false,
  short = false,
}: {
  t: SharedValue<number>
  item: number[]
  i: number
  leaf?: boolean
  short?: boolean
}) {
  const [x, y, a] = item,
    d = leaf ? 21 : a,
    start = short ? 5 : leaf ? 250 + i * 21 : 640 + i * 38
  const motion = useAnimatedStyle(() => {
    const b = interpolate(t.value, [start, start + 230, start + 350], [0, 1.08, 1], 'clamp')
    const f = interpolate(t.value, [1490 + (i % 4) * 28, 2000], [0, 1], 'clamp')
    return {
      opacity: Math.min(b * 3, 1) * (1 - f),
      transform: [
        { translateX: (x - 175) * 0.5 * f },
        { translateY: -f * (150 + (i % 6) * 27) },
        { rotate: (leaf ? a : 0) + 45 * (b - 1) + f * (i % 2 ? 85 : -90) + 'deg' },
        { scale: b * (1 - 0.8 * f) },
      ],
    }
  })
  return (
    <Animated.View
      style={[{ position: 'absolute', left: x - d / 2, top: y - d / 2, width: d, height: d }, motion]}
    >
      {leaf ? (
        <Svg viewBox="0 0 22 22">
          <Path
            d="M11 22 Q-3 13 11 0 Q25 13 11 22"
            fill={i % 3 === 0 ? cream : i % 2 ? '#bbcc70' : '#749c51'}
          />
          <Path d="M11 22L11 6" stroke={i % 3 === 0 ? '#c9b48a' : '#466a36'} />
        </Svg>
      ) : (
        <Bloom />
      )}
    </Animated.View>
  )
}
// The launcher mark (assets/brand/icon.svg): an open journal whose two pages are
// leaves, a small sun rising in the gutter and one coral bookmark. Drawn at the
// same size and place as the native splash image so the hand-off is seamless.
const PAGE = 'M0 52 L0 178 C78 182 236 150 288 -116 C214 -104 96 -60 0 52 Z'
const STACK = 'M0 178 C78 182 236 150 288 -116 L302 -98 C254 172 86 206 0 202 Z'
const COVER = 'M0 196 C86 200 248 168 302 -98 L316 -80 C266 190 92 228 0 226 Z'
const VEIN = 'M14 150 C90 140 190 90 246 -70'
const MARK = 200 // dp, matches expo-splash-screen imageWidth
// Mirror a path of absolute "x y" pairs for the left page.
const flip = (d: string) => d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x: string, y: string) => -x + ' ' + y)
function Half({ side }: { side: 1 | -1 }) {
  const f = side > 0 ? (d: string) => d : flip
  return (
    <Svg viewBox="-512 -512 1024 1024" width={MARK} height={MARK}>
      <G scale={1.05}>
        <G y={-92}>
          <Path d={f(COVER)} fill="#9C7E52" />
          <Path d={f(STACK)} fill="#C9B48A" />
          <Path d={f(PAGE)} fill={side > 0 ? '#F4EBD6' : '#ECE0C4'} />
          <Path d={f(VEIN)} fill="none" stroke="#D6C49E" strokeWidth={7} strokeLinecap="round" />
        </G>
      </G>
    </Svg>
  )
}
function usePageTilt(t: SharedValue<number>, still: boolean, side: number) {
  return useAnimatedStyle(() => ({
    transform: [
      { rotate: (still ? 0 : side * interpolate(t.value, [0, 220, 420], [0, -7, 0], 'clamp')) + 'deg' },
    ],
  }))
}
function Journal({ t, still }: { t: SharedValue<number>; still: boolean }) {
  // 0-420: pages lift like leaves and the sun rises; 420-700: the mark gives way to the garden.
  const away = useAnimatedStyle(() =>
    still
      ? {}
      : {
          opacity: interpolate(t.value, [440, 700], [1, 0], 'clamp'),
          transform: [
            { translateY: interpolate(t.value, [420, 700], [0, -36], 'clamp') },
            { scale: interpolate(t.value, [420, 700], [1, 0.72], 'clamp') },
          ],
        },
  )
  const right = usePageTilt(t, still, 1),
    left = usePageTilt(t, still, -1)
  const sun = useAnimatedStyle(() => ({
    transform: [
      { translateY: still ? 0 : interpolate(t.value, [0, 420], [0, -7], 'clamp') },
      { scale: still ? 1 : interpolate(t.value, [0, 420], [1, 1.07], 'clamp') },
    ],
  }))
  const origin = { transformOrigin: '50% 59%' } as const
  return (
    <Animated.View pointerEvents="none" style={[{ width: MARK, height: MARK, position: 'absolute' }, away]}>
      <Svg viewBox="-512 -512 1024 1024" width={MARK} height={MARK} style={StyleSheet.absoluteFill}>
        <G scale={1.05}>
          <G y={-92}>
            <Path d="M-26 160 L26 160 L26 318 L0 290 L-26 318 Z" fill="#EF6F55" />
          </G>
        </G>
      </Svg>
      <Animated.View style={[StyleSheet.absoluteFill, sun]}>
        <Svg viewBox="-512 -512 1024 1024" width={MARK} height={MARK}>
          <G scale={1.05}>
            <Circle cx={0} cy={-122} r={84} fill="#F6B847" />
            <Circle cx={-14} cy={-136} r={52} fill="#FFD36F" opacity={0.45} />
          </G>
        </Svg>
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, origin, left]}>
        <Half side={-1} />
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, origin, right]}>
        <Half side={1} />
      </Animated.View>
    </Animated.View>
  )
}
function Opening({ short, close }: { short: boolean; close: () => void }) {
  const { reduced } = useDesign(),
    { width } = useWindowDimensions(),
    t = useSharedValue(0),
    // Cold launch about two seconds; resume is a brief, non-blocking fade; reduced motion is a quick still fade.
    duration = short ? 380 : reduced ? 520 : 2000
  useEffect(() => {
    t.value = withTiming(
      duration,
      { duration, easing: Easing.linear, reduceMotion: ReduceMotion.Never },
      (done) => {
        if (done) runOnJS(close)()
      },
    )
    const id = setTimeout(
      () => {
        if (!short) {
          feel.bloom()
          sound.bloom()
        }
      },
      reduced ? 120 : 800,
    )
    return () => clearTimeout(id)
  }, [duration, close])
  const bg = useAnimatedStyle(() => ({
    opacity: short
      ? interpolate(t.value, [0, duration], [0.85, 0], 'clamp')
      : interpolate(t.value, [reduced ? 200 : 1520, duration], [1, 0], 'clamp'),
  }))
  const title = useAnimatedStyle(() => ({
    opacity: interpolate(t.value, [380, 620, 1480, 1800], [0, 1, 1, 0], 'clamp'),
  }))
  const word = {
    fontFamily: 'Fraunces',
    color: cream,
    fontSize: 50,
    letterSpacing: -2.3,
    textAlign: 'center',
    width: 350,
    // No text shadow: on Android a shadowed text fading in draws as a grey box.
  } as const
  if (short)
    // Resume: no waiting and no blocked taps, just a quick bloom over the app as it returns.
    return (
      <View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', zIndex: 50 }]}
      >
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#0F1912' }, bg]} />
        {!reduced && (
          <Animated.View
            style={[{ width: 350, height: 220, transform: [{ scale: Math.min(1.4, width / 385) }] }, bg]}
          >
            <Sprig t={t} item={[175, 110, 68]} i={0} short />
          </Animated.View>
        )}
      </View>
    )
  return (
    <Pressable
      accessibilityLabel="Skip introduction"
      onPress={close}
      style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', zIndex: 50 }]}
    >
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#0F1912' }, bg]} />
      {reduced ? (
        // Reduced motion: the still mark and wordmark, then a short fade. No movement.
        <Animated.View pointerEvents="none" style={[{ alignItems: 'center' }, bg]}>
          <View style={{ width: MARK, height: MARK }}>
            <Journal t={t} still />
          </View>
          <Text allowFontScaling={false} style={[word, { marginTop: -24 }]}>
            {brand}
          </Text>
        </Animated.View>
      ) : (
        <>
          <Journal t={t} still={false} />
          <View
            pointerEvents="none"
            style={{ width: 350, height: 220, transform: [{ scale: Math.min(1.4, width / 385) }] }}
          >
            <Animated.View style={[StyleSheet.absoluteFill, title]}>
              <Svg viewBox="0 0 350 220">
                {vines.map((d) => (
                  <Vine key={d} d={d} t={t} />
                ))}
              </Svg>
            </Animated.View>
            {leaves.map((l, i) => (
              <Sprig key={'l' + i} t={t} item={l} i={i} leaf />
            ))}
            {flowers.map((f, i) => (
              <Sprig key={i} t={t} item={f} i={i} />
            ))}
            <Animated.Text
              allowFontScaling={false}
              style={[word, { position: 'absolute', top: 80 }, title]}
            >
              {brand}
            </Animated.Text>
          </View>
        </>
      )}
    </Pressable>
  )
}
export function Intro() {
  const [mode, set] = useState<'cold' | 'warm' | null>('cold'),
    close = useCallback(() => set(null), [])
  useEffect(() => {
    let away = false
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'background') away = true
      else if (s === 'active' && away) {
        away = false
        set('warm')
      }
    })
    return () => sub.remove()
  }, [])
  return mode ? <Opening key={mode} short={mode === 'warm'} close={close} /> : null
}
