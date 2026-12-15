import { Asset } from 'expo-asset'
import { File, Paths } from 'expo-file-system'
import { scenes } from './scene/media'
import { momentAt, sceneOf } from './scene/moment'
import { quantity } from './journal'
import { Platform } from 'react-native'
import * as N from 'expo-notifications'
import * as Secure from 'expo-secure-store'
import * as Auth from 'expo-local-authentication'
import * as Screen from 'expo-screen-capture'
import { type Journal, dates, visible, month, iso } from './journal'
import { updateMail } from './Email'
import { schedule } from './reminders'
import { widgets } from './widgets'
export const profileEmail = () => Secure.getItem('deviceEmail') || ''
export const setEmail = (value: string) => Secure.setItem('deviceEmail', value)
export const biometricEnabled = () => Secure.getItem('face') === 'true'
export const hasLock = () => !!Secure.getItem('pin')
export const check = (value: string) => value === Secure.getItem('pin')
export function setLock(value: string, face: boolean) {
  if (value) {
    Secure.setItem('pin', value)
    Secure.setItem('face', String(face))
  } else {
    setEmail('')
    Secure.setItem('face', 'false')
    Secure.setItem('pin', '')
  }
  protect(!!value)
}
export function protect(on: boolean) {
  if (Platform.OS === 'ios')
    void (
      on ? Screen.enableAppSwitcherProtectionAsync() : Screen.disableAppSwitcherProtectionAsync()
    ).catch(() => {})
  else
    void (on ? Screen.preventScreenCaptureAsync() : Screen.allowScreenCaptureAsync()).catch(
      () => {},
    )
}
export async function unlock() {
  return (
    Secure.getItem('face') === 'true' &&
    (
      await Auth.authenticateAsync({
        promptMessage: 'Unlock LittleDays',
        disableDeviceFallback: true,
      })
    ).success
  )
}
/** Android fixes a channel's sound when it is first made, so the bell sound has its own channel. */
const CHANNEL = 'reminders-bell'
let channelReady: Promise<unknown> | undefined
function channel() {
  if (Platform.OS !== 'android') return Promise.resolve()
  return (channelReady ??= N.setNotificationChannelAsync(CHANNEL, {
    name: 'Reminders and letters',
    importance: N.AndroidImportance.DEFAULT,
    sound: 'ld_chime.wav',
    vibrationPattern: [0, 120, 80, 120],
  })
    .then(() => N.deleteNotificationChannelAsync('journal').catch(() => {}))
    .catch((e) => {
      channelReady = undefined
      throw e
    }))
}
export async function allow() {
  await channel()
  return (await N.requestPermissionsAsync()).granted
}
let queue = Promise.resolve()
let widgetTicket = 0
export function refresh(j: Journal, scene = sceneOf(momentAt(new Date())), onlyScene = false) {
  if (j.id !== 'personal') return
  const now = new Date(),
    today = iso(now),
    entries = visible(j, today),
    count = dates(entries, month(today)).length
  const picked = entries.find((e) => e.id === j.prefs.widget)
  try {
    const garden = {
      title: quantity(count, 'flower') + ' this month',
      detail: count ? '🌼'.repeat(count) : '🌱',
      url: 'littledays://garden',
    }
    const ticket = ++widgetTicket
    async function show() {
      let uri: string | undefined
      try {
        const asset = await Asset.fromModule(scenes[scene].poster).downloadAsync()
        uri = asset.localUri || asset.uri
        if (Platform.OS === 'ios') {
          const shared = Object.values(Paths.appleSharedContainers)[0]
          if (shared) {
            const file = new File(shared, scene + '.webp')
            if (!file.exists) new File(uri).copySync(file)
            uri = file.uri
          } else uri = undefined
        }
      } catch {
        uri = undefined
      }
      if (widgetTicket !== ticket) return
      const props = { ...garden, scene: uri }
      if (Platform.OS === 'ios')
        widgets[0].updateTimeline([
          { date: now, props },
          {
            date: new Date(now.getFullYear(), now.getMonth() + 1, 1),
            props: { ...garden, title: 'A new month', detail: '🌱' },
          },
        ])
      else widgets[0].updateSnapshot(props)
    }
    void show().catch(() => {
      try {
        widgets[0].updateSnapshot(garden)
      } catch {}
    })
    if (onlyScene) return
    widgets[1].updateSnapshot({
      title: 'LittleDays',
      detail: '＋ Save a moment',
      url: 'littledays://add',
    })
    widgets[2].updateSnapshot({
      title: 'LittleDays',
      detail: picked?.text.slice(0, 60) || 'Your private journal',
      url: 'littledays://moment',
    })
  } catch {}
  queue = queue
    .catch(() => {})
    .then(async () => {
      const email = updateMail(j).catch(() => false)
      await N.cancelAllScheduledNotificationsAsync()
      await channel().catch(() => {})
      for (const task of schedule(j, now))
        await N.scheduleNotificationAsync({
          content: {
            title: 'LittleDays',
            body: task.body || 'A quiet moment for you.',
            data: { route: task.route },
            sound: 'ld_chime.wav',
          },
          trigger: {
            type: N.SchedulableTriggerInputTypes.DATE,
            date: task.date,
            channelId: CHANNEL,
          },
        })
      if ((await email) === false) throw Error('Email update failed')
    })
  return queue
}
// Without this, Android drops a reminder or letter that arrives while LittleDays is open.
try {
  N.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  })
} catch {}
export function listen(fn: (path: string) => void) {
  const receive = (r: N.NotificationResponse) => {
    const path = r.notification.request.content.data?.route
    if (typeof path === 'string') fn(path)
    N.clearLastNotificationResponse()
  }
  const last = N.getLastNotificationResponse()
  if (last) receive(last)
  const sub = N.addNotificationResponseReceivedListener(receive)
  return () => sub.remove()
}
