import { Platform } from 'react-native'
import { requireOptionalNativeModule } from 'expo'
import * as H from 'expo-haptics'
const A = H.AndroidHaptics
// Our own native module plays layered vibration patterns (click, rise, thud)
// on phones that support them, such as Pixels. Others fall back to expo-haptics.
const native = requireOptionalNativeModule<{ haptic: (pattern: string) => boolean }>('LittleFilm')
type Pattern =
  | 'tap'
  | 'tick'
  | 'pop'
  | 'confirm'
  | 'bloom'
  | 'reject'
  | 'toggleOn'
  | 'toggleOff'
  | 'longPress'
  | 'book'
  | 'page'
  | 'dragStart'
  | 'dragEnd'
const FALLBACK: Record<Pattern, H.AndroidHaptics> = {
  tap: A.Virtual_Key,
  tick: A.Segment_Tick,
  pop: A.Virtual_Key,
  confirm: A.Confirm,
  bloom: A.Confirm,
  reject: A.Reject,
  toggleOn: A.Toggle_On,
  toggleOff: A.Toggle_Off,
  longPress: A.Long_Press,
  book: A.Confirm,
  page: A.Segment_Tick,
  dragStart: A.Drag_Start,
  dragEnd: A.Gesture_End,
}
let last = 0,
  enabled = true
function play(pattern: Pattern) {
  if (!enabled || Platform.OS === 'web') return
  // Ticks may repeat quickly (sliding along the tab bar); everything else is spaced out.
  const gap = pattern === 'tick' ? 35 : 60
  if (Date.now() - last < gap) return
  last = Date.now()
  if (Platform.OS === 'android') {
    try {
      if (native?.haptic(pattern)) return
    } catch {
      /* fall back below */
    }
  }
  const action = FALLBACK[pattern]
  const job =
    Platform.OS === 'android'
      ? H.performAndroidHapticsAsync(action)
      : action === A.Confirm || action === A.Reject
        ? H.notificationAsync(
            action === A.Confirm
              ? H.NotificationFeedbackType.Success
              : H.NotificationFeedbackType.Error,
          )
        : action === A.Virtual_Key || action === A.Segment_Tick
          ? H.selectionAsync()
          : H.impactAsync(
              action === A.Long_Press ? H.ImpactFeedbackStyle.Medium : H.ImpactFeedbackStyle.Light,
            )
  void job.catch(() => {})
}
export const feel = {
  enable: (v: boolean) => {
    enabled = v
  },
  tap: () => play('tap'),
  tick: () => play('tick'),
  pop: () => play('pop'),
  confirm: () => play('confirm'),
  bloom: () => play('bloom'),
  reject: () => play('reject'),
  toggle: (on: boolean) => play(on ? 'toggleOn' : 'toggleOff'),
  longPress: () => play('longPress'),
  book: () => play('book'),
  page: () => play('page'),
  dragStart: () => play('dragStart'),
  dragEnd: () => play('dragEnd'),
}
