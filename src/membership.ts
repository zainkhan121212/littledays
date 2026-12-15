import { useEffect, useSyncExternalStore } from 'react'
import { AppState } from 'react-native'
import { useAccount } from './providers'
import { active, enabled, refresh, snapshot, subscribeMembership } from './billing'
export function useMembership() {
  const account = useAccount()
  const info = useSyncExternalStore(subscribeMembership, snapshot, snapshot)
  useEffect(() => {
    if (!enabled || !account) return
    const update = () => void refresh().catch(() => {})
    update()
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') update()
    })
    return () => sub.remove()
  }, [account])
  return active(info)
}
