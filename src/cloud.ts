import { Platform } from 'react-native'
import * as Secure from 'expo-secure-store'
export const base = process.env.EXPO_PUBLIC_BACKEND_URL?.replace(/\/$/, '') || ''
export const configured =
  /^https:\/\//.test(base) ||
  (__DEV__ && /^http:\/\/(localhost|10\.0\.2\.2|127\.0\.0\.1)[:/]/.test(base))
export const token = () => (Platform.OS === 'web' ? '' : Secure.getItem('account') || '')
export const session = (s: string) => Secure.setItem('account', s)
export async function api(path: string, data: object = {}, signal?: AbortSignal) {
  if (!configured) throw Error('Not connected')
  const response = await fetch(base + '/' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token() },
    body: JSON.stringify(data),
    signal,
  })
  if (!response.ok) throw Error('Request failed')
  return response.json()
}
