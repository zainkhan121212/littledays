import { useEffect, useState } from 'react'
import { View, Pressable, StyleSheet } from 'react-native'
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { CircleCheck, CircleAlert, Sparkles } from 'lucide-react-native'
import { feel } from '../feel/haptics'
import { sound } from '../feel/sound'
import { Crystal } from './Crystal'
import { T } from '../ui'

export type ToastKind = 'info' | 'success' | 'error'
type Note = { id: number; title: string; body: string; kind: ToastKind }
const listeners = new Set<(n: Note) => void>()
let next = 0
export const toastReady = () => listeners.size > 0

/** A small glass card that drops from the top, with its own sound and vibration. */
export function toast(title: string, body = '', kind: ToastKind = 'info') {
  const n = { id: ++next, title, body, kind }
  if (kind === 'error') {
    feel.reject()
    sound.soft()
  } else if (kind === 'success') {
    feel.confirm()
    sound.save()
  } else {
    feel.pop()
    sound.pop()
  }
  listeners.forEach((f) => f(n))
}

const icons = { info: Sparkles, success: CircleCheck, error: CircleAlert }
const tint = { info: '#cfe9ff', success: '#c9f2cf', error: '#ffd0c7' }

export function Toasts() {
  const [n, set] = useState<Note>()
  const top = useSafeAreaInsets().top
  useEffect(() => {
    listeners.add(set)
    return () => {
      listeners.delete(set)
    }
  }, [])
  useEffect(() => {
    if (!n) return
    const t = setTimeout(() => set(undefined), n.body.length > 60 ? 4600 : 3200)
    return () => clearTimeout(t)
  }, [n])
  if (!n) return null
  const Icon = icons[n.kind]
  return (
    <Animated.View
      key={n.id}
      entering={FadeInUp.springify().damping(16)}
      exiting={FadeOutUp.duration(220)}
      style={[styles.wrap, { top: top + 8 }]}
    >
      <Pressable
        accessibilityRole="alert"
        accessibilityLiveRegion="assertive"
        accessibilityLabel={n.title + '. ' + n.body}
        onPress={() => set(undefined)}
      >
        <Crystal radius={24} blur={30}>
          <View style={styles.row}>
            <Icon size={22} color={tint[n.kind]} />
            <View style={{ flex: 1, gap: 2 }}>
              <T bold size={15}>
                {n.title}
              </T>
              {!!n.body && <T size={13}>{n.body}</T>}
            </View>
          </View>
        </Crystal>
      </Pressable>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 12, right: 12, zIndex: 80 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
})
