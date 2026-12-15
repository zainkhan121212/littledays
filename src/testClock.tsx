/**
 * TEST COPY ONLY: "pretend today is another day", to see the last-day moments
 * (tulip wave, vine light, painting light sweep, Surprise reveal) without
 * waiting for the 31st.
 *
 * It can never run in the real app, because of two separate locks:
 * 1. This file is only loaded when the build sets EXPO_PUBLIC_LD_TEST_CLOCK=1,
 *    which only tools\build230.ps1 -Review does. Any other build leaves this
 *    whole file out of the app (App.tsx and Settings.tsx load it conditionally).
 * 2. Even if it were loaded, it does nothing unless the app is running as the
 *    side-by-side copy app.littledays.journal.review.
 */
import { useSyncExternalStore } from 'react'
import { View } from 'react-native'
import { Paths } from 'expo-file-system'
import { get, put } from './store'
import { Box, Button, H, Small, T, useApp } from './ui'
import { countDays, month, pad, pretty } from './journal'

const KEY = 'test-clock/today'
export const on = Paths.document.uri.includes('/app.littledays.journal.review/')
let day = on ? get(KEY) : ''
const listeners = new Set<() => void>()
function set(d: string) {
  if (!on) return
  day = d
  put(KEY, d)
  listeners.forEach((l) => l())
}
/** The pretend date ("2026-12-31"), or '' for the real date. */
export function useTestDay() {
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => void listeners.delete(l)),
    () => day,
  )
}

/** The small "Test copy" card on the You screen. */
export function TestClockCard() {
  const { j, today, root } = useApp(),
    pretend = useTestDay()
  if (!on) return null
  const m = month(pretend || today),
    last = m + '-' + pad(countDays(m))
  return (
    <Box>
      <H size={20}>Test copy · pretend date</H>
      <T>{pretend ? 'Pretending today is ' + pretty(pretend, true) : 'Using the real date'}</T>
      <Small>Only in LittleDays TEST. Each tap on "Pretend it is…" also lets the last-day moment play again.</Small>
      <View style={{ gap: 8 }}>
        <Button
          label={'Pretend it is ' + pretty(last, true)}
          on={() => {
            put('pressed/' + j.identity + '/' + m, '')
            set(last)
            root('Garden')
          }}
        />
        {!!pretend && <Button kind="soft" label="Back to the real date" on={() => set('')} />}
      </View>
    </Box>
  )
}
