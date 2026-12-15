import Purchases, { type PurchasesPackage, type CustomerInfo } from 'react-native-purchases'
import { get, put } from './store'
import { buyer, settings, testStoreAllowed, type Buyer } from './providers'
import { declined } from './ledger'

const entitlement = process.env.EXPO_PUBLIC_REVENUECAT_PLUS_ID || 'littledays_pro'
export const enabled = !!settings().key.startsWith('test_')
const googleId = (user: Buyer) => 'google:' + user.id
let configured = false,
  processing = false
const listeners = new Set<() => void>()
let record: { id: string; info: CustomerInfo } | undefined
export function subscribeMembership(fn: () => void) {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}
export function snapshot() {
  const user = buyer()
  return user && record?.id === googleId(user) ? record.info : undefined
}
function publish(next?: typeof record) {
  record = next
  for (const fn of listeners) fn()
}
function pendingKey(id: string) {
  return 'pending-pro/' + id
}
export const waiting = () => {
  const u = buyer()
  return u ? get(pendingKey(googleId(u))) : ''
}
export function active(info?: CustomerInfo) {
  const item = info?.entitlements.active[entitlement]
  if (item?.expirationDate && Date.parse(item.expirationDate) <= Date.now()) return undefined
  return item
}
export function planName(id: string, kind?: string) {
  if (kind === 'LIFETIME' || /lifetime|forever/i.test(id)) return 'Lifetime'
  if (kind === 'ANNUAL' || /year|annual/i.test(id)) return 'Yearly'
  if (kind === 'MONTHLY' || /month/i.test(id)) return 'Monthly'
  return 'Pro'
}
async function exclusive<T>(run: () => Promise<T>) {
  if (processing) throw Error('busy')
  processing = true
  try {
    return await run()
  } finally {
    processing = false
  }
}
async function connect(id: string) {
  if (!enabled || !testStoreAllowed()) throw Error('debug')
  try {
    if (!configured) {
      Purchases.configure({ apiKey: settings().key, appUserID: id })
      configured = true
    }
    if ((await Purchases.getAppUserID()) !== id) await Purchases.logIn(id)
    if ((await Purchases.getAppUserID()) !== id) throw Error()
  } catch {
    throw Error('identity')
  }
}
export function changeIdentity(user: Buyer | null) {
  return exclusive(async () => {
    publish()
    if (!user) {
      if (configured && !(await Purchases.isAnonymous())) await Purchases.logOut()
      return
    }
    if (enabled) await connect(googleId(user))
  })
}
async function withBuyer<T>(operation: (id: string) => Promise<T>) {
  const expected = buyer()
  if (!expected) throw Error('signed-out')
  return exclusive(async () => {
    const id = googleId(expected)
    await connect(id)
    if (buyer()?.id !== expected.id) throw Error('identity')
    return operation(id)
  })
}
async function accept(id: string, info: CustomerInfo) {
  if (!buyer() || googleId(buyer()!) !== id || (await Purchases.getAppUserID()) !== id)
    throw Error('identity')
  if (active(info)) put(pendingKey(id), '')
  publish({ id, info })
  return info
}
export async function plans() {
  if (!enabled) return []
  return withBuyer(async () => {
    const offering = (await Purchases.getOfferings()).current
    return (offering?.availablePackages || []).filter((p) =>
      ['MONTHLY', 'ANNUAL', 'LIFETIME'].includes(p.packageType),
    )
  })
}
export function refresh(force = false) {
  return withBuyer(async (id) => {
    if (force) await Purchases.invalidateCustomerInfoCache()
    return accept(id, await Purchases.getCustomerInfo())
  })
}
export function restore() {
  return withBuyer(async (id) => accept(id, await Purchases.restorePurchases()))
}
export function closeFailed() {
  return withBuyer(async (id) => {
    const info = await accept(id, await Purchases.restorePurchases())
    if (!active(info)) put(pendingKey(id), '')
    return info
  })
}
export function buyPlan(plan: PurchasesPackage) {
  return withBuyer(async (id) => {
    if (!['MONTHLY', 'ANNUAL', 'LIFETIME'].includes(plan.packageType)) throw Error('unknown-plan')
    const sku = plan.product.identifier
    await Purchases.invalidateCustomerInfoCache()
    const info = await accept(id, await Purchases.getCustomerInfo())
    if (active(info)) return 'owned'
    if (
      info.activeSubscriptions.length ||
      (info.allPurchasedProductIdentifiers.includes(sku) && plan.packageType === 'LIFETIME')
    )
      throw Error('unlinked')
    if (get(pendingKey(id))) return 'pending'
    put(pendingKey(id), sku)
    let result
    try {
      result = await Purchases.purchasePackage(plan)
    } catch (error) {
      const e = error as { code?: string; userCancelled?: boolean }
      if (declined(e)) put(pendingKey(id), '')
      if (e.userCancelled || String(e.code) === '1') return 'cancelled'
      if (String(e.code) === '20') return 'pending'
      if (declined(e)) return 'declined'
      throw error
    }
    const after = await accept(id, result.customerInfo)
    if (active(after)?.productIdentifier !== sku) return 'unconfirmed'
    return 'bought'
  })
}
export function billingError(e: unknown) {
  const code = (e as Error)?.message
  if (code === 'busy') return 'Please wait for the current request to finish.'
  if (code === 'identity' || code === 'signed-out') return 'Sign in again to verify the buyer.'
  if (code === 'debug') return 'Use the LittleDays Test Store APK for this checkout.'
  if (code === 'unlinked')
    return 'An existing purchase needs verification. Restore before trying another plan.'
  return 'Could not verify with RevenueCat. Check your connection and restore before retrying.'
}
