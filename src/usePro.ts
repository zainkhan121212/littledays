/**
 * One Pro plan unlocks everything (rules in access.ts). The sample journal shows
 * every feature so people can see what Pro does before they pay.
 */
import { useApp } from './ui'
import { useMembership } from './membership'
import { allowed, entitlementsOf } from './access'

export function usePro() {
  const { j } = useApp(),
    member = useMembership(),
    pro = j.id === 'sample' || !!member
  return { pro, can: (feature: string) => pro || allowed(feature, entitlementsOf(member)) }
}
