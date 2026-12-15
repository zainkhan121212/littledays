export const enabled = false
export const snapshot = () => undefined
export const subscribeMembership = () => () => {}
export const waiting = () => ''
export const planName = () => 'Pro'
export const active = () => undefined
export const billingError = () => 'Use Android for the Test Store.'
export async function plans() {
  return []
}
export async function changeIdentity() {}
export async function refresh() {}
export async function restore() {}
export async function closeFailed() {}
export async function buyPlan() {
  return 'unconfirmed'
}
