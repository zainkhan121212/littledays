import { useRef } from 'react'
import { Bell } from 'lucide-react-native'
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated'
import { Squish, useDesign } from './base'
import { useColor, s } from '../ui'
import { feel } from '../feel/haptics'
import { sound } from '../feel/sound'

export function ReminderBell({ open }: { open: () => void }) {
  const c = useColor(),
    { reduced } = useDesign(),
    angle = useSharedValue(0),
    last = useRef(0)
  const motion = useAnimatedStyle(() => ({ transform: [{ rotate: angle.value + 'deg' }] }))
  return (
    <Squish
      feedback="silent"
      accessibilityLabel="Reminders"
      style={[s.center, { width: 48, height: 48, borderRadius: 24 }]}
      onPressIn={() => {
        if (!reduced)
          angle.value = withSequence(
            withTiming(-15, { duration: 48 }),
            withTiming(12, { duration: 72 }),
            withTiming(-5, { duration: 62 }),
            withTiming(0, { duration: 78 }),
          )
      }}
      onPress={() => {
        if (Date.now() - last.current < 550) return
        last.current = Date.now()
        sound.chime()
        feel.tick()
        open()
      }}
    >
      <Animated.View style={motion}>
        <Bell size={22} color={c.ink} strokeWidth={1.85} />
      </Animated.View>
    </Squish>
  )
}
