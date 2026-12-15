import React, { createContext, useContext, useEffect, useRef, type ReactNode } from 'react'
import {
  Text,
  View,
  TextInput,
  StyleSheet,
  Image,
  Animated,
  AccessibilityInfo,
  PanResponder,
  Alert,
  Platform,
  type TextStyle,
  type ViewStyle,
  type TextInputInstance,
} from 'react-native'
import {
  ChevronRight,
  ArrowUpRight,
  AudioLines,
  Video,
  NotebookPen,
  Check,
  type LucideIcon,
} from 'lucide-react-native'
import Svg, { Path, Ellipse, Circle } from 'react-native-svg'
import { dates, slot, pretty, type Memory, type Journal, type Filter } from './journal'
import { useDesign, SoftPhoto, Squish as Pressable, Glass, FadeInList } from './design/base'
import { feel } from './feel/haptics'
import { sound } from './feel/sound'
import { landscape, photo } from './assets'
import { source } from './store'
export const light = {
  bg: '#fffefa',
  ink: '#173e34',
  sub: '#425f54',
  action: '#186248',
  tint: '#e7f0e6',
  line: '#dce6dc',
  tile: '#ffffff99',
  font: 'Fraunces',
  dark: false,
}
export const dark = {
  ...light,
  bg: '#10251f',
  ink: '#f5f4e8',
  sub: '#b8cdc2',
  tint: '#244339',
  line: '#345248',
  tile: '#244339ba',
  dark: true,
}
export type Route = {
  origin?: { x: number; y: number; width: number; height: number; file?: string }
  name: string
  key?: string
  date?: string
  entry?: Memory
  list?: Memory[]
  filter?: Filter
  newDay?: boolean
}
export type Control = {
  j: Journal
  today: string
  now: string
  r: Route
  m: string
  setM: (m: string) => void
  update: (j: Journal) => void
  go: (name: string, data?: Omit<Route, 'name'>, replace?: boolean) => void
  root: (name: string, data?: Omit<Route, 'name'>) => void
  back: () => void
  signOut: () => void
  mode: (name: string) => void
  guard: (fn?: () => void) => void
  open: (e: Memory) => void
}
export const State = createContext<Control>(null!)
export const useApp = () => useContext(State)
export const Theme = createContext(light)
export const useColor = () => useContext(Theme)
export const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  stack: { gap: 14 },
  grow: { flex: 1 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 },
  center: { alignItems: 'center', justifyContent: 'center' },
  fill: StyleSheet.absoluteFill,
})
import { toast, toastReady } from './design/Toast'
export const message = (title: string, body = '') =>
  toastReady()
    ? toast(
        title,
        body,
        /could.n.t|couldn.t|unavailable|fail|error|wrong|incorrect/i.test(title) ? 'error' : 'info',
      )
    : Platform.OS === 'web'
      ? window.alert([title, body].join('\n'))
      : Alert.alert(title, body)
export function confirm(title: string, body: string, action: () => void, label = 'Continue') {
  if (Platform.OS === 'web') {
    if (window.confirm(title + '\n' + body)) action()
    return
  }
  Alert.alert(title, body, [
    { text: 'Cancel', style: 'cancel' },
    { text: label, onPress: action },
  ])
}
export const run = async (fn: () => Promise<unknown>) => {
  try {
    await fn()
  } catch {
    feel.reject()
    sound.soft()
    message(
      'That didn’t work',
      'Check access, storage or your connection and try again. Your saved journal is still here.',
    )
  }
}
type Children = { children?: ReactNode }
export function T({
  children,
  size = 16,
  bold,
  muted,
  style,
  lines,
  color,
  serif,
  selectable,
}: Children & {
  size?: number
  bold?: boolean
  muted?: boolean
  style?: TextStyle
  lines?: number
  color?: string
  serif?: boolean
  selectable?: boolean
}) {
  const c = useColor()
  return (
    <Text
      selectable={selectable}
      numberOfLines={lines}
      style={{
        fontFamily: serif ? c.font : bold ? 'Bold' : 'Body',
        fontSize: size,
        lineHeight: Math.ceil(size * (serif ? 1.19 : 1.38)),
        letterSpacing: serif ? -size * 0.035 : 0,
        color: color || (muted ? c.sub : c.ink),
        ...style,
      }}
    >
      {children}
    </Text>
  )
}
export const H = ({ children, size = 27 }: Children & { size?: number }) => (
  <T size={size} serif>
    {children}
  </T>
)
export const Small = ({ children }: Children) => (
  <T size={14} muted>
    {children}
  </T>
)
type Action = { label: string; on: () => void; icon?: LucideIcon; disabled?: boolean }
export function Button({
  label,
  on,
  icon: Icon,
  kind = 'main',
  disabled,
  flex,
}: Action & { kind?: 'main' | 'soft' | 'link' | 'danger'; flex?: boolean }) {
  const c = useColor(),
    // Android can ignore opacity on a shadowed view, so disabled also mutes colours.
    off = !!disabled,
    color = off
      ? c.dark
        ? '#ffffff80'
        : '#1f3d3199'
      : kind === 'main'
        ? 'white'
        : kind === 'danger'
          ? c.dark
            ? '#ffac9f'
            : '#b34233'
          : c.dark
            ? c.ink
            : c.action
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={on}
      style={({ pressed }) => [
        s.row,
        s.center,
        {
          flex: flex ? 1 : undefined,
          borderRadius: 26,
          borderWidth: kind === 'link' || kind === 'danger' ? 0 : 1,
          borderColor: '#ffffff65',
          boxShadow: kind === 'main' && !off ? '0 4px 10px #12483520' : undefined,
          backgroundColor: off && kind === 'main'
            ? c.dark
              ? '#ffffff1f'
              : '#1f3d311f'
            : kind === 'main'
              ? c.action
              : kind === 'soft'
                ? c.tint
                : 'transparent',
          minHeight: kind === 'link' ? 48 : 54,
          paddingHorizontal: 12,
          paddingVertical: 9,
          opacity: disabled ? 0.46 : pressed ? 0.7 : 1,
        },
      ]}
    >
      {Icon && <Icon size={20} color={color} />}
      <T bold size={16} color={color} style={{ textAlign: 'center', flexShrink: 1 }}>
        {label}
      </T>
    </Pressable>
  )
}
export function Tool({
  label,
  on,
  icon: Icon,
  active,
  disabled,
}: Action & { icon: LucideIcon; active?: boolean }) {
  const c = useColor()
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      disabled={disabled}
      onPress={on}
      style={({ pressed }) => [
        s.center,
        {
          width: 48,
          height: 48,
          borderRadius: 22,
          opacity: disabled ? 0.3 : 1,
          backgroundColor: pressed || active ? c.tint : 'transparent',
        },
      ]}
    >
      <Icon size={22} color={c.ink} strokeWidth={1.85} />
    </Pressable>
  )
}
export function Row({
  label,
  on,
  icon: Icon,
  hint,
  thumb,
}: Action & { hint?: string; thumb?: ReactNode }) {
  const c = useColor()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={on}
      style={({ pressed }) => [
        s.row,
        {
          opacity: pressed ? 0.6 : 1,
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderColor: c.line,
          minHeight: 62,
          paddingVertical: 10,
          gap: 13,
        },
      ]}
    >
      {thumb ||
        (Icon && (
          <View
            style={[s.center, { backgroundColor: c.tint, width: 41, height: 41, borderRadius: 14 }]}
          >
            <Icon size={21} color={c.ink} />
          </View>
        ))}
      <View style={s.grow}>
        <T bold>{label}</T>
        {!!hint && (
          <T muted size={13} lines={2}>
            {hint}
          </T>
        )}
      </View>
      <ChevronRight size={19} color={c.sub} />
    </Pressable>
  )
}
export function Chip({
  label,
  on,
  active = false,
  color,
}: Action & { active?: boolean; color?: string }) {
  const c = useColor()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      feedback="tick"
      accessibilityState={{ selected: active }}
      onPress={on}
      style={[
        s.row,
        {
          backgroundColor: active ? c.action : c.tile,
          gap: 5,
          minHeight: 48,
          borderRadius: 25,
          borderWidth: 1,
          borderColor: c.line,
          maxWidth: '100%',
          paddingHorizontal: 13,
          paddingVertical: 7,
        },
      ]}
    >
      {color && <View style={{ backgroundColor: color, width: 12, height: 12, borderRadius: 8 }} />}
      {active && <Check size={14} color="white" />}
      <T bold size={14} style={{ flexShrink: 1 }} color={active ? 'white' : c.ink}>
        {label}
      </T>
    </Pressable>
  )
}
export function Choices({
  options,
  value,
  set,
}: {
  options: string[]
  value?: string
  set: (v: string) => void
}) {
  return (
    <View style={s.wrap}>
      {options.map((x) => (
        <Chip key={x} label={x} active={x === value} on={() => set(x)} />
      ))}
    </View>
  )
}
export function Field({
  label,
  value = '',
  set,
  multi = false,
  secure = false,
  email = false,
  placeholder,
  hideLabel = false,
  style,
  inputRef,
  onSelectionChange,
}: {
  label: string
  value?: string
  set: (v: string) => void
  multi?: boolean
  secure?: boolean
  email?: boolean
  hideLabel?: boolean
  placeholder?: string
  style?: ViewStyle
  /** Optional access to the TextInput, e.g. to place the cursor. */
  inputRef?: React.Ref<TextInputInstance>
  /** Optional cursor tracking; Field stays uncontrolled for selection. */
  onSelectionChange?: (selection: { start: number; end: number }) => void
}) {
  const c = useColor()
  return (
    <View style={[{ gap: 6 }, style]}>
      {!hideLabel && (
        <T bold size={14}>
          {label}
        </T>
      )}
      <TextInput
        accessibilityLabel={label}
        placeholder={placeholder}
        placeholderTextColor={c.sub}
        keyboardType={email ? 'email-address' : 'default'}
        autoCapitalize={email || secure ? 'none' : 'sentences'}
        autoCorrect={email || secure ? false : undefined}
        secureTextEntry={secure}
        multiline={multi}
        textAlignVertical={multi ? 'top' : 'center'}
        value={value}
        onChangeText={set}
        ref={inputRef}
        onSelectionChange={
          onSelectionChange ? (e) => onSelectionChange(e.nativeEvent.selection) : undefined
        }
        style={{
          padding: 13,
          borderWidth: 1,
          borderRadius: 14,
          borderColor: c.line,
          color: c.ink,
          fontSize: 17,
          fontFamily: 'Body',
          minHeight: multi ? 112 : 49,
          backgroundColor: c.tile,
        }}
      />
    </View>
  )
}
export function Box({ children, style }: Children & { style?: ViewStyle }) {
  const c = useColor()
  return (
    <Glass style={style}>
      <View style={[s.stack, { padding: 16 }]}>{children}</View>
    </Glass>
  )
}
export function Swipe({ children, change }: Children & { change: (n: number) => void }) {
  const pan = PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) =>
      Math.abs(g.dx) > 24 && Math.abs(g.dx) > Math.abs(g.dy) * 2,
    onPanResponderRelease: (_, g) => {
      if (Math.abs(g.dx) > 44) change(g.dx < 0 ? 1 : -1)
    },
  })
  return <View {...pan.panHandlers}>{children}</View>
}
export const flowers = ['#ff8762', '#fffdf0', '#ffbf31', '#faa0bb', '#bcb2ff', '#ff6049']
export function Flower({
  day = 1,
  size = 34,
  palette,
}: {
  day?: number
  size?: number
  palette?: string
}) {
  const petals = day % 3 === 0 ? 9 : day % 2 === 0 ? 6 : 5,
    fill = flowers[(day - 1 + (palette === 'Sunset' ? 2 : palette === 'Lilac' ? 4 : 0)) % 6]
  return (
    <Svg width={size} height={size * 1.46} viewBox="0 0 40 60">
      <Path d="M21 58 Q16 39 20 19" stroke="#184b32" strokeWidth={3} fill="none" />
      <Path d="M19 48 Q4 47 2 33 Q16 32 19 48 M19 54 Q38 52 38 36 Q22 37 19 54" fill="#20623d" />
      <Path d="M19 52 Q25 38 37 37 Q27 42 19 52" fill="#afcf70" />
      {Array.from({ length: petals }, (_, i) => (
        <Ellipse
          key={i}
          cx={20}
          cy={10}
          rx={petals === 9 ? 3.7 : 7.2}
          ry={9}
          fill={fill}
          transform={'rotate(' + ((i * 360) / petals + day * 8) + ' 20 20)'}
        />
      ))}
      <Circle cx={20} cy={20} r={6.5} fill={fill === '#ffbf31' ? '#924927' : '#fba82e'} />
      <Circle cx={19} cy={19} r={2.6} fill="#ffe898" />
    </Svg>
  )
}
function Bloom({ children, animate }: Children & { animate: boolean }) {
  const { reduced } = useDesign()
  const zoom = useRef(new Animated.Value(1)).current
  useEffect(() => {
    if (animate && !reduced)
      AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
        if (!reduce) {
          zoom.setValue(0.15)
          Animated.spring(zoom, { toValue: 1, useNativeDriver: true, friction: 6 }).start()
        }
      })
  }, [animate])
  return <Animated.View style={{ transform: [{ scale: zoom }] }}>{children}</Animated.View>
}
export function Meadow({
  days,
  period,
  open,
  tap,
  grow,
  art = false,
  height = 168,
  children,
}: Children & {
  days: string[]
  period?: string
  open?: () => void
  tap?: (d: string) => void
  grow?: string
  art?: boolean
  height?: number
}) {
  const { j } = useApp(),
    [width, set] = React.useState(350)
  const size = Math.min(39, width * 0.096, height * 0.212)
  return (
    <View
      onLayout={(e) => set(e.nativeEvent.layout.width)}
      style={{ height, borderRadius: art ? 6 : 24, overflow: 'hidden', backgroundColor: '#d1ede9' }}
    >
      <Image source={landscape} resizeMode="stretch" style={{ width: '100%', height: '100%' }} />
      {period && (
        <View style={{ position: 'absolute', top: 14, left: 17 }}>
          <T color="#174537" bold size={14}>
            {pretty(period).split(' ')[0]} garden
          </T>
          <T color="#123c33" serif size={27}>
            {days.length} {days.length === 1 ? 'day' : 'days'} kept
          </T>
        </View>
      )}
      {open && (
        <Pressable
          accessibilityLabel="Open monthly garden"
          accessibilityRole="button"
          style={s.fill}
          onPress={open}
        >
          <View
            style={[
              s.center,
              {
                position: 'absolute',
                right: 12,
                top: 12,
                backgroundColor: '#ffffffe0',
                width: 36,
                height: 36,
                borderRadius: 20,
              },
            ]}
          >
            <ArrowUpRight color="#184b35" size={21} />
          </View>
        </Pressable>
      )}
      {days.map((d) => {
        const day = Number(d.slice(-2)),
          { x, y } = slot(day)
        return (
          <Pressable
            pointerEvents={tap ? 'auto' : 'none'}
            accessible={!!tap}
            accessibilityLabel={'Open ' + pretty(d)}
            key={d}
            disabled={!tap && !open}
            onPress={() => (tap ? tap(d) : open?.())}
            style={{
              position: 'absolute',
              left: (x * width) / 100 - size / 2,
              top: (y * height) / 100 - size * 0.49,
              transform: [{ rotate: ((day * 17) % 26) - 13 + 'deg' }],
            }}
          >
            <Bloom animate={grow === d}>
              <Flower size={size} day={day} palette={j.prefs.palette} />
            </Bloom>
          </Pressable>
        )
      })}
      {children}
    </View>
  )
}
export function Picture({
  e,
  height = 200,
  radius = 16,
  blur = false,
  contain = false,
}: {
  e: Memory
  height?: number
  radius?: number
  blur?: boolean
  contain?: boolean
}) {
  const c = useColor(),
    p = photo(e),
    Icon = e.media.some((m) => m.kind === 'voice')
      ? AudioLines
      : e.media.length
        ? Video
        : NotebookPen
  const [failed, set] = React.useState(false)
  return (
    <View
      style={[
        s.center,
        { height, borderRadius: radius, overflow: 'hidden', backgroundColor: c.tint },
      ]}
    >
      {p && !failed ? (
        <SoftPhoto
          source={source(p.file)}
          onError={() => set(true)}
          blurRadius={blur ? 35 : 0}
          resizeMode={contain ? 'contain' : 'cover'}
          style={{ width: '100%', height: '100%' }}
        />
      ) : (
        <>
          <Icon color={c.ink} size={height > 80 ? 32 : 19} />
          {height > 80 && (
            <Small>
              {p
                ? 'Photo unavailable'
                : e.media.length
                  ? 'Listen or watch in your journal'
                  : 'A written memory'}
            </Small>
          )}
        </>
      )}
    </View>
  )
}
export function Results({ items, on }: { items: Memory[]; on?: (e: Memory) => void }) {
  const a = useApp()
  return (
    <View>
      {items.length ? (
        items.map((e, i) => (
          <FadeInList index={i} key={e.id}>
            <Row
              key={e.id}
              label={pretty(e.date) + (e.fav ? '  ♥' : '')}
              thumb={
                <View style={{ width: 52 }}>
                  <Picture e={e} height={52} radius={12} />
                </View>
              }
              hint={e.text || e.title || e.media[0]?.kind}
              on={() => (on ? on(e) : a.open(e))}
            />
          </FadeInList>
        ))
      ) : (
        <Small>No memories here yet.</Small>
      )}
    </View>
  )
}
