import { Platform } from 'react-native'
import { requireNativeModule } from 'expo-modules-core'
import { useSyncExternalStore } from 'react'

export const settings = () => ({
  client: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || '',
  key: process.env.EXPO_PUBLIC_REVENUECAT_TEST_KEY || '',
})
export function testStoreAllowed() {
  return Platform.OS === 'android' && requireNativeModule('LittleFilm').testStoreAllowed()
}
export type Buyer = { id: string; email: string; name: string | null; photo: string | null }
let current: Buyer | null = null
const listeners = new Set<() => void>()
export const buyer = () => current
export function publishBuyer(value: Buyer | null) {
  current = value
  for (const notify of listeners) notify()
}
export function subscribe(notify: () => void) {
  listeners.add(notify)
  return () => {
    listeners.delete(notify)
  }
}
export const useAccount = () => useSyncExternalStore(subscribe, buyer, buyer)
