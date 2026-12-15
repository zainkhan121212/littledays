import { useEffect, useState, useRef } from 'react'
import { AppState, PermissionsAndroid, Platform } from 'react-native'
import * as Location from 'expo-location'
import { get, put } from '../store'
import { endpoint, rounded, fromCode, auto, type Forecast } from './weather'
import type { Place } from './moment'
import type { Journal } from '../journal'
export async function locate(ask = false, fresh = false): Promise<Place | undefined> {
  try {
    const coarse = 'android.permission.ACCESS_COARSE_LOCATION' as const
    const granted =
      Platform.OS === 'android'
        ? ask
          ? (await PermissionsAndroid.request(coarse)) === 'granted'
          : await PermissionsAndroid.check(coarse)
        : (
            await (ask
              ? Location.requestForegroundPermissionsAsync()
              : Location.getForegroundPermissionsAsync())
          ).granted
    if (!granted) return
    // A recent known position answers instantly; a fresh fix can take long indoors.
    const known = await Location.getLastKnownPositionAsync({
      maxAge: fresh ? 60000 : 3 * 3600000,
    }).catch(() => null)
    const { coords } =
      known ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low }))
    return rounded({ lat: coords.latitude, lon: coords.longitude })
  } catch {
    return
  }
}
const areaOf = (p: Place) => p.lat.toFixed(2) + ',' + p.lon.toFixed(2)
export async function cityAt(place: Place) {
  const [address] = await Location.reverseGeocodeAsync({
    latitude: place.lat,
    longitude: place.lon,
  })
  return [address?.city, address?.district, address?.subregion].find((v) => v?.trim())?.trim()
}
let current: { time: number; data: Forecast; day: string; area: string } | undefined
let last = 0
export function waitTime() {
  return Math.max(0, 60050 - (Date.now() - Math.max(last, Number(get('lastWeatherCall')) || 0)))
}
export async function lookup(date: string, today: string, place: Place) {
  if (
    date === today &&
    current?.day === today &&
    current.area === areaOf(place) &&
    Date.now() - current.time < 1800000
  )
    return current.data
  const url = endpoint(date, today, place)
  if (!url || waitTime() || AppState.currentState === 'background') return
  last = Date.now()
  put('lastWeatherCall', String(last))
  const controller = new AbortController(),
    timer = setTimeout(() => controller.abort(), 9500)
  try {
    const res = await fetch(url, { signal: controller.signal })
    if (!res.ok) return
    const { current: c, daily: d } = await res.json(),
      code = c?.weather_code ?? d?.weather_code?.[0]
    if (typeof code !== 'number') return
    const temp = c ? c.temperature_2m : (d.temperature_2m_max[0] + d.temperature_2m_min[0]) / 2
    const data: Forecast = {
      weatherKind: fromCode(code),
      tempC: Number.isFinite(temp) ? Math.round(temp) : undefined,
      isDay: c ? !!c.is_day : undefined,
    }
    if (c) current = { day: today, time: last, data, area: areaOf(place) }
    return data
  } catch {
    return
  } finally {
    clearTimeout(timer)
  }
}
export function useForecast(
  j: Journal,
  today: string,
  awake: boolean,
  update: (v: Journal) => void,
) {
  const enabled = !!j.prefs.localWeather && j.id !== 'sample',
    active = enabled && awake
  const [place, set] = useState<Place>(),
    [weather, show] = useState<Forecast>(),
    [version, tick] = useState(0)
  const latest = useRef(j)
  latest.current = j
  useEffect(() => {
    if (!enabled) {
      set(undefined)
      show(undefined)
      current = undefined
    }
  }, [enabled])
  useEffect(() => {
    if (!active) return
    let stop = false
    async function refresh() {
      const p = await locate()
      if (stop) return
      if (!p) {
        set(undefined)
        show(undefined)
        return
      }
      set(p)
      if (current?.area !== areaOf(p)) show(undefined)
      const v = await lookup(today, today, p)
      if (!stop && v) show(v)
    }
    void refresh()
    const id = setInterval(() => {
      void refresh()
    }, 1800100)
    return () => {
      stop = true
      clearInterval(id)
    }
  }, [active, today])
  const e = j.entries.find((x) => x.needsWeather)
  useEffect(() => {
    if (!active || !place || !e) return
    let stop = false
    const timer = setTimeout(
      async () => {
        const v = await lookup(e.date, today, place)
        if (stop) return
        const snapshot = latest.current
        if (!v && waitTime() > 0 && Date.now() - last > 10000) {
          tick((x) => x + 1)
          return
        }
        const entries = snapshot.entries.map((x) =>
          x.id === e.id && x.date === e.date && x.needsWeather
            ? { ...auto(x, v), needsWeather: undefined }
            : x,
        )
        update({ ...snapshot, entries })
      },
      e.date === today &&
        current?.day === today &&
        current.area === areaOf(place) &&
        Date.now() - current.time < 1800000
        ? 0
        : waitTime() + 50,
    )
    return () => {
      stop = true
      clearTimeout(timer)
    }
  }, [active, place, e?.id, e?.date, today, weather, version])
  return { place: enabled ? place : undefined, weather: enabled ? weather : undefined }
}
