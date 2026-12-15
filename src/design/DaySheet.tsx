import React, { useEffect, useRef, useState } from 'react'
import { AppState, Modal, Pressable, View, AccessibilityInfo } from 'react-native'
import Animated, {
  cancelAnimation,
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated'
import { Trash2 } from 'lucide-react-native'
import { Glass, useDesign } from './base'
import { T, H, Small, Button, useApp, useColor, s, confirm } from '../ui'
import { dayImpact, removeDay, restoreDay, pretty, quantity, type DayRemoval } from '../journal'
import { feel } from '../feel/haptics'
import { sound } from '../feel/sound'
import { toast } from './Toast'

const HOLD = 2500

/** Undo for the last day deletion, shared by the calendar and the day page. */
let pendingUndo: { undo: DayRemoval; until: number } | undefined
const undoListeners = new Set<() => void>()
export function useDayUndo() {
  const [, tick] = useState(0)
  useEffect(() => {
    const f = () => tick((n) => n + 1)
    undoListeners.add(f)
    return () => {
      undoListeners.delete(f)
    }
  }, [])
  return pendingUndo && pendingUndo.until > Date.now() ? pendingUndo.undo : undefined
}
function setUndo(v?: { undo: DayRemoval; until: number }) {
  pendingUndo = v
  undoListeners.forEach((f) => f())
}

/** A bottom sheet for one date. Deleting needs a fresh 2.5 s hold on its own control. */
export function DaySheet({ date, close }: { date: string; close: () => void }) {
  const { j, update } = useApp()
  const impact = dayImpact(j, date)
  const [arming, arm] = useState(false),
    [deleted, setDeleted] = useState(false)
  const count = useRef(impact.ids.length)
  if (impact.ids.length) count.current = impact.ids.length
  // After a delete the sheet stays until the finger lifts: closing an Android
  // Modal under an active touch swallows the next tap (the Undo tap).
  if (!impact.ids.length && !deleted) return null
  const n = count.current
  const linked =
    impact.letters || impact.children
      ? [
          impact.letters
            ? quantity(impact.letters, 'letter') +
              (impact.replies ? ' with ' + quantity(impact.replies, 'reply', 'replies') : '') +
              ' will stay, no longer linked to this day.'
            : '',
          impact.children
            ? quantity(impact.children, 'moment') + ' on other dates will stay.'
            : '',
        ]
          .filter(Boolean)
          .join(' ')
      : ''
  function commit() {
    try {
      // Recheck the journal and the exact moments the person saw.
      const { next, undo } = removeDay(j, date, impact.ids)
      setDeleted(true)
      update(next)
      feel.confirm()
      sound.soft()
      const until = Date.now() + 9000
      setUndo({ undo, until })
      setTimeout(() => {
        if (pendingUndo?.until === until) setUndo(undefined)
      }, 9100)
      toast('Day deleted', pretty(date) + ' · ' + quantity(n, 'moment') + '. Undo on the calendar.')
      AccessibilityInfo.announceForAccessibility?.('Deleted ' + quantity(n, 'moment') + ' from ' + pretty(date))
    } catch (e) {
      if ((e as Error).message === 'changed') {
        toast('This day changed', 'Check it again before deleting.', 'error')
        arm(false)
      } else toast('Couldn’t delete', 'Nothing was removed.', 'error')
    }
  }
  return (
    <Modal transparent animationType="fade" statusBarTranslucent onRequestClose={close}>
      <Pressable
        accessibilityLabel="Close"
        onPress={close}
        style={{ flex: 1, backgroundColor: '#0b1a1466', justifyContent: 'flex-end' }}
      >
        <Pressable onPress={() => {}} accessible={false}>
          <Glass radius={30} style={{ margin: 10 }}>
            <View style={{ padding: 22, gap: 14 }}>
              <H size={24}>{pretty(date)}</H>
              <Small>{quantity(n, 'moment')} on this day</Small>
              {!arming ? (
                <>
                  <Button
                    kind="danger"
                    icon={Trash2}
                    label="Delete all moments for this day"
                    on={() => arm(true)}
                  />
                  <Button kind="soft" label="Cancel" on={close} />
                </>
              ) : (
                <>
                  <Small>
                    {'This removes ' +
                      quantity(n, 'moment') +
                      ' from ' +
                      pretty(date) +
                      ' and ' + (n === 1 ? 'its' : 'their') + ' photos from this journal. Other days, drafts and the originals in your gallery stay. Copies you already exported or shared cannot be recalled.'}
                    {linked ? ' ' + linked : ''}
                  </Small>
                  <HoldToDelete
                    label={deleted ? 'Deleted' : 'Hold to delete ' + quantity(n, 'moment')}
                    a11y={'Delete ' + quantity(n, 'moment') + ' from ' + pretty(date)}
                    done={commit}
                    after={close}
                  />
                  <Button kind="soft" label="Keep this day" on={close} />
                </>
              )}
            </View>
          </Glass>
        </Pressable>
      </Pressable>
    </Modal>
  )
}

/** Press and keep holding for 2.5 s. Releasing, leaving or backgrounding resets with zero writes. */
export function HoldToDelete({
  label,
  a11y,
  done,
  after = () => {},
}: {
  label: string
  a11y: string
  done: () => void
  /** Runs once the finger has lifted after a completed delete. */
  after?: () => void
}) {
  const c = useColor(),
    { reduced } = useDesign(),
    fill = useSharedValue(0),
    finished = useRef(false),
    [holding, hold] = useState(false)
  const reset = () => {
    cancelAnimation(fill)
    fill.value = withTiming(0, { duration: reduced ? 0 : 160 })
    hold(false)
  }
  useEffect(() => {
    const sub = AppState.addEventListener('change', (v) => v !== 'active' && reset())
    return () => {
      sub.remove()
      // Leaving the sheet (Back, focus loss) must never complete a delete.
      finished.current = true
      cancelAnimation(fill)
    }
  }, [])
  const pressing = useRef(false)
  const finish = () => {
    if (finished.current) return
    finished.current = true
    hold(false)
    done()
    if (!pressing.current) after()
  }
  const bar = useAnimatedStyle(() => ({ width: fill.value * 100 + '%' }))
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      accessibilityHint="Press and hold for about three seconds. Or use the accessibility action to confirm."
      accessibilityActions={[{ name: 'activate', label: a11y }]}
      onAccessibilityAction={() =>
        confirm(a11y + '?', 'This cannot be undone after a few seconds.', finish, 'Delete')
      }
      onPressIn={() => {
        pressing.current = true
        if (finished.current) return
        hold(true)
        feel.longPress()
        fill.value = 0
        fill.value = withTiming(1, { duration: HOLD, easing: Easing.linear }, (ok) => {
          if (ok) runOnJS(finish)()
        })
      }}
      onPressOut={() => {
        pressing.current = false
        if (!finished.current) reset()
        else after()
      }}
      // Moving off the control cancels the press (Pressable's own retention rules).
      pressRetentionOffset={{ top: 0, left: 0, right: 0, bottom: 0 }}
      style={{
        minHeight: 56,
        borderRadius: 28,
        overflow: 'hidden',
        backgroundColor: c.dark ? '#3a1d1a' : '#fbe4df',
        justifyContent: 'center',
      }}
    >
      <Animated.View
        style={[{ position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: '#c8453a' }, bar]}
      />
      <View style={[s.row, { justifyContent: 'center', gap: 8 }]}>
        <Trash2 size={18} color={holding ? 'white' : '#b23a30'} />
        <T bold color={holding ? 'white' : '#9b2f26'}>
          {holding ? 'Keep holding…' : label}
        </T>
      </View>
    </Pressable>
  )
}

/** A visible Undo for ~9 s after a day deletion. */
export function DayUndo() {
  const { j, update } = useApp()
  const undo = useDayUndo()
  if (!undo || undo.identity !== j.identity) return null
  return (
    <Button
      kind="soft"
      label={'Undo · restore ' + pretty(undo.date, true)}
      on={() => {
        try {
          update(restoreDay(j, undo))
          setUndo(undefined)
          feel.confirm()
        } catch {
          toast('Couldn’t undo', 'The day is still deleted.', 'error')
        }
      }}
    />
  )
}
