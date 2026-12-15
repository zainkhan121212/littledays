export type Receipt = { transactionIdentifier: string; productIdentifier: string }
export type Ledger = {
  assigned: Record<string, string>
  pending?: { ticket: string; product: string; prior: string[] }
}
export function begin(
  ledger: Ledger,
  ticket: string,
  product: string,
  receipts: Receipt[],
): Ledger {
  if (ledger.pending) throw Error('Reconcile outstanding order first')
  return {
    ...ledger,
    pending: { ticket, product, prior: receipts.map((r) => r.transactionIdentifier) },
  }
}
export function reconcile(ledger: Ledger, receipts: Receipt[], expected?: string): Ledger {
  const { pending } = ledger
  if (!pending) return ledger
  const candidates = receipts.filter(
    (r) =>
      r.productIdentifier === pending.product &&
      !!r.transactionIdentifier &&
      !pending.prior.includes(r.transactionIdentifier) &&
      (!expected || expected === r.transactionIdentifier) &&
      !Object.hasOwn(ledger.assigned, r.transactionIdentifier),
  )
  if (candidates.length !== 1) return ledger
  return { assigned: { ...ledger.assigned, [candidates[0].transactionIdentifier]: pending.ticket } }
}
export const paid = (ledger: Ledger, ticket: string, receipts: Receipt[], product: string) =>
  receipts.some(
    (r) => r.productIdentifier === product && ledger.assigned[r.transactionIdentifier] === ticket,
  )
// RevenueCat cancellation, invalid or unavailable purchase, and explicit Test Store failure (42).
// Pending (20), network (10) and unexpected failures may still settle.
export function declined(error: unknown) {
  const e = error as { userCancelled?: boolean; code?: string } | undefined
  return !!e?.userCancelled || ['1', '3', '4', '5', '42'].includes(String(e?.code))
}

export type TrialStatus = 'idle' | 'pending' | 'approved'
export type TrialAction = 'cancel' | 'decline' | 'delay' | 'approve' | 'restore'
export function trialStep(state: string | null | undefined, action: TrialAction): TrialStatus {
  if (state === 'approved' || action === 'approve') return 'approved'
  if (action === 'delay' || (action === 'restore' && state === 'pending')) return 'pending'
  return 'idle'
}
