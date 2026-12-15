import { Platform } from 'react-native'
import { requireNativeModule } from 'expo-modules-core'
import * as Secure from 'expo-secure-store'
import { get, put } from './store'
import { buyer, publishBuyer, settings, type Buyer } from './providers'
import { changeIdentity } from './billing'
export { useAccount } from './providers'

const webClientId = settings().client
export const googleReady = Platform.OS === 'android' && !!webClientId
let configured = false
function google() {
  const { GoogleSignin } =
    require('@react-native-google-signin/google-signin') as typeof import('@react-native-google-signin/google-signin')
  if (!configured) {
    GoogleSignin.configure({ webClientId })
    configured = true
  }
  return GoogleSignin
}
let changing = false
async function exclusive<T>(action: () => Promise<T>) {
  if (changing) throw Error('busy')
  changing = true
  try {
    return await action()
  } finally {
    changing = false
  }
}
function save(a: Buyer | null) {
  Secure.setItem('googleSubject', a?.id || '')
  put('account', '')
  publishBuyer(a)
}
function previous() {
  const stored = Secure.getItem('googleSubject')
  if (stored !== null) return stored
  // Legacy 2.1 profiles are hints only. Require a matching native sign-in.
  try {
    return JSON.parse(get('account') || 'null')?.id || ''
  } catch {
    return ''
  }
}
async function authenticate(silent: boolean) {
  if (!googleReady) return
  const prior = silent ? previous() : ''
  if (silent && !prior) return
  const api = google()
  if (!silent) await api.hasPlayServices({ showPlayServicesUpdateDialog: true })
  const result = silent ? await api.signInSilently() : await api.signIn()
  if (result.type !== 'success') {
    if (silent) {
      publishBuyer(null)
      await changeIdentity(null)
    }
    return
  }
  const { user: u, idToken } = result.data
  if (silent && u.id !== prior) {
    publishBuyer(null)
    await changeIdentity(null)
    return
  }
  if (
    !idToken ||
    !(await requireNativeModule('LittleFilm').verifyGoogle(idToken, webClientId, u.id))
  )
    throw Error('invalid')
  const account = { id: u.id, email: u.email, name: u.name, photo: u.photo }
  // Never publish a new account until the billing SDK confirms its customer.
  await changeIdentity(account)
  save(account)
  return account
}
export const signIn = () => exclusive(() => authenticate(false))
export async function resumeGoogle() {
  if (!googleReady || changing) return
  if (buyer() && google().getCurrentUser()?.user.id === buyer()?.id) return
  try {
    await exclusive(() => authenticate(true))
  } catch (e) {
    if ((e as Error)?.message !== 'busy') publishBuyer(null)
  }
}
export function signOut() {
  return exclusive(async () => {
    let offline = false
    try {
      await changeIdentity(null)
    } catch (e) {
      if ((e as Error)?.message === 'busy') throw e
      offline = true
    }
    save(null)
    try {
      await google().signOut()
    } catch {
      offline = true
    }
    if (offline) throw Error('local-signout')
  })
}
export function signInError(error: unknown) {
  const code = String((error as { code?: string })?.code)
  const reason = (error as Error)?.message
  if (reason === 'local-signout')
    return 'Signed out locally. The store or Google could not confirm sign-out.'
  if (reason === 'busy') return 'Wait for the current request to finish.'
  if (reason === 'identity')
    return 'RevenueCat could not confirm this account. Check the connection and sign in again.'
  if (code === '10' || String(error).includes('DEVELOPER_ERROR'))
    return 'Check the Android OAuth package, certificate and Web client ID.'
  if (code === 'PLAY_SERVICES_NOT_AVAILABLE') return 'Update Google Play services and try again.'
  return 'Check your connection and try Google sign-in again.'
}
