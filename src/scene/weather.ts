import { momentAt, type Weather, type Place } from './moment'
import type { Memory } from '../journal'
export const names = { clear: 'Sunny', cloudy: 'Cloudy', mist: 'Misty', rain: 'Rainy', snow: 'Snowy' }
export function fromCode(code: number): Weather {
  if (code === 45 || code === 48) return 'mist'
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow'
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || (code >= 95 && code <= 99))
    return 'rain'
  return code >= 1 && code <= 3 ? 'cloudy' : 'clear'
}
export function weatherOf(e: Partial<Memory>): Weather {
  const s = e.weather || ''
  return (
    e.weatherKind ||
    (/snow/i.test(s)
      ? 'snow'
      : /rain|shower|storm/i.test(s)
        ? 'rain'
        : /fog|mist/i.test(s)
          ? 'mist'
          : /cloud|overcast/i.test(s)
            ? 'cloudy'
            : 'clear')
  )
}
export const rounded = ({ lat, lon }: Place) => ({
  lat: Number(lat.toFixed(2)),
  lon: Number(lon.toFixed(2)),
})
export function endpoint(date: string, today: string, place: Place) {
  const age = (Date.parse(today) - Date.parse(date)) / 86400000
  if (!Number.isInteger(age) || age < 0 || date < '1940-01-01') return
  const { lat, lon } = rounded(place)
  return (
    (age > 92
      ? 'https://archive-api.open-meteo.com/v1/archive'
      : 'https://api.open-meteo.com/v1/forecast') +
    '?latitude=' +
    lat +
    '&longitude=' +
    lon +
    (age === 0
      ? '&current=weather_code,temperature_2m,is_day'
      : '&start_date=' +
        date +
        '&end_date=' +
        date +
        '&daily=weather_code,temperature_2m_max,temperature_2m_min') +
    '&timezone=auto'
  )
}
export type Forecast = { weatherKind: Weather; tempC?: number; isDay?: boolean }
export function auto(e: Memory, weather?: Forecast): Memory {
  if (!weather || e.weatherSource === 'user' || (e.weather && !e.weatherSource)) return e
  return { ...e, ...weather, weatherSource: 'auto', weather: names[weather.weatherKind] }
}
export function choose(weatherKind?: Weather): Partial<Memory> {
  return {
    weatherKind,
    weatherSource: weatherKind ? 'user' : undefined,
    weather: weatherKind ? names[weatherKind] : undefined,
    tempC: undefined,
    isDay: undefined,
    weatherPlace: undefined,
  }
}
export function memoryMoment(e: Memory, place?: Place) {
  const d = new Date(e.created),
    day = new Date(e.date + 'T12:00:00')
  if (Number.isFinite(d.getTime())) day.setHours(d.getHours(), d.getMinutes())
  const m = momentAt(day, weatherOf(e), place)
  if (e.dayPhase) m.phase = e.dayPhase
  else if (e.isDay === false) m.phase = 'night'
  return m
}
export function spotify(title: string, artist = '') {
  const term = encodeURIComponent([title.trim(), artist.trim()].filter(Boolean).join(' '))
  return { app: 'spotify:search:' + term, web: 'https://open.spotify.com/search/' + term }
}
