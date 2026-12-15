/**
 * The "moment" behind the living scene: time of day, season and weather.
 * Pure functions only, so they can be tested and used on any screen.
 */

export type Phase = 'dawn' | 'day' | 'sunset' | 'night'
export type Season = 'spring' | 'summer' | 'autumn' | 'winter'
export type Weather = 'clear' | 'cloudy' | 'rain' | 'mist' | 'snow'

export interface Moment {
  phase: Phase
  season: Season
  weather: Weather
  /** Local hour, 0–23, used for the greeting. */
  hour: number
}

export interface Place {
  lat: number
  lon: number
}

const RAD = Math.PI / 180

/**
 * A rough position when the person has not shared their location:
 * longitude from the phone's time zone, a mid-northern latitude.
 * Good enough to place sunrise and sunset within about half an hour.
 */
export function guessPlace(date: Date): Place {
  const offsetHours = -date.getTimezoneOffset() / 60
  return { lat: 30, lon: Math.max(-180, Math.min(180, offsetHours * 15)) }
}

/**
 * Sunrise and sunset in minutes after local midnight (NOAA's simplified
 * solar equations). Polar day or night returns the nearest sensible value.
 */
export function sunTimes(date: Date, place: Place): { sunrise: number; sunset: number } {
  const start = new Date(date.getFullYear(), 0, 0)
  const dayOfYear = Math.floor((date.getTime() - start.getTime()) / 86400000)
  const g = ((2 * Math.PI) / 365) * (dayOfYear - 1)
  const eqTime =
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(g) -
      0.032077 * Math.sin(g) -
      0.014615 * Math.cos(2 * g) -
      0.040849 * Math.sin(2 * g))
  const decl =
    0.006918 -
    0.399912 * Math.cos(g) +
    0.070257 * Math.sin(g) -
    0.006758 * Math.cos(2 * g) +
    0.000907 * Math.sin(2 * g) -
    0.002697 * Math.cos(3 * g) +
    0.00148 * Math.sin(3 * g)
  const lat = place.lat * RAD
  const cosHa =
    Math.cos(90.833 * RAD) / (Math.cos(lat) * Math.cos(decl)) - Math.tan(lat) * Math.tan(decl)
  const ha = Math.acos(Math.max(-1, Math.min(1, cosHa))) / RAD
  const tz = -date.getTimezoneOffset()
  const sunrise = 720 - 4 * (place.lon + ha) - eqTime + tz
  const sunset = 720 - 4 * (place.lon - ha) - eqTime + tz
  return { sunrise, sunset }
}

export function phaseAt(date: Date, place: Place = guessPlace(date)): Phase {
  const { sunrise, sunset } = sunTimes(date, place)
  const m = date.getHours() * 60 + date.getMinutes()
  if (m >= sunrise - 40 && m < sunrise + 50) return 'dawn'
  if (m >= sunrise + 50 && m < sunset - 70) return 'day'
  if (m >= sunset - 70 && m < sunset + 25) return 'sunset'
  return 'night'
}

export function seasonAt(date: Date, lat = 30): Season {
  const north: Season[] = [
    'winter',
    'winter',
    'spring',
    'spring',
    'spring',
    'summer',
    'summer',
    'summer',
    'autumn',
    'autumn',
    'autumn',
    'winter',
  ]
  const s = north[date.getMonth()]
  if (lat >= 0) return s
  return ({ winter: 'summer', summer: 'winter', spring: 'autumn', autumn: 'spring' } as const)[s]
}

export function momentAt(date: Date, weather: Weather = 'clear', place?: Place): Moment {
  const p = place ?? guessPlace(date)
  return { phase: phaseAt(date, p), season: seasonAt(date, p.lat), weather, hour: date.getHours() }
}

export function greeting(hour: number): string {
  if (hour >= 5 && hour < 12) return 'Good morning'
  if (hour >= 12 && hour < 17) return 'Good afternoon'
  if (hour >= 17 && hour < 22) return 'Good evening'
  return 'A quiet night'
}

const PHASE_WORD: Record<Phase, string> = { dawn: 'dawn', day: 'day', sunset: 'sunset', night: 'night' }

/** A short, plain description of the scene, also used as its accessibility label. */
export function describeMoment(m: Moment): string {
  const p = PHASE_WORD[m.phase]
  switch (m.weather) {
    case 'rain':
      return `A rainy ${p}`
    case 'cloudy':
      return `A cloudy ${p}`
    case 'mist':
      return `A misty ${p}`
    case 'snow':
      return `A snowy ${p}`
    default:
      return `A clear ${p}`
  }
}

/** Reads "autumn,sunset,rain" (any order) — used for previews and screenshots. */
export function parseMomentOverride(text: string | null | undefined, base: Moment): Moment {
  if (!text) return base
  const out = { ...base }
  for (const part of text.toLowerCase().split(/[,\s-]+/)) {
    if (['dawn', 'day', 'sunset', 'night'].includes(part)) out.phase = part as Phase
    else if (['spring', 'summer', 'autumn', 'winter'].includes(part)) out.season = part as Season
    else if (['clear', 'cloudy', 'rain', 'mist', 'snow'].includes(part)) out.weather = part as Weather
  }
  return out
}

// ───────────── colour helpers ─────────────
function hexToRgb(h: string): [number, number, number] {
  const n = parseInt(h.replace('#', '').slice(0, 6), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

export function mix(a: string, b: string, t: number): string {
  const x = hexToRgb(a)
  const y = hexToRgb(b)
  const c = x.map((v, i) => Math.round(v + (y[i] - v) * t))
  return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('')
}

/** Relative luminance (WCAG) of a hex colour. */
export function luminance(h: string): number {
  const [r, g, b] = hexToRgb(h).map((v) => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
export function sceneOf({ phase, season, weather }: Moment) {
  if (weather === 'rain') return 'rain_evening'
  if (phase === 'night') return 'night_stars'
  if (phase === 'dawn' || phase === 'sunset') return 'sunset_summer'
  if (season === 'autumn') return 'autumn_golden'
  if (season === 'winter' || weather === 'snow' || weather === 'mist') return 'winter_misty'
  return 'hero_day_summer'
}

// ───────────── chosen backdrops (Themes drawer) ─────────────
/** The ten named backdrops a person can pick. 'auto' follows the real sky. */
export type SceneId =
  | 'spring_orchard'
  | 'summer_meadow'
  | 'golden_autumn'
  | 'winter_morning'
  | 'monsoon'
  | 'apricot_dusk'
  | 'moonlit_garden'
  | 'lake_dawn'
  | 'mountain_air'
  | 'paper_garden'
export interface SceneInfo {
  id: SceneId
  name: string
  /** Key in media.ts `scenes`, and the file name in assets/scenes (without .webp). */
  art: string
  /** Colour under the painting while it loads. */
  base: string
  /** A dark painting: "System" appearance switches to night colours over it. */
  night?: boolean
  /** Gentle ambient motion drawn over the still painting (never the real weather). */
  fx?: Weather
}
export const SCENES: SceneInfo[] = [
  { id: 'spring_orchard', name: 'Spring Orchard', art: 'theme_spring_orchard', base: '#7bb05c' },
  { id: 'summer_meadow', name: 'Summer Meadow', art: 'hero_day_summer', base: '#2E6C36' },
  { id: 'golden_autumn', name: 'Golden Autumn', art: 'theme_golden_autumn', base: '#9a7a32' },
  { id: 'winter_morning', name: 'Winter Morning', art: 'theme_winter_morning', base: '#b9bfd6', fx: 'snow' },
  { id: 'monsoon', name: 'Monsoon', art: 'rain_evening', base: '#444e44', fx: 'rain', night: true },
  { id: 'apricot_dusk', name: 'Apricot Dusk', art: 'sunset_summer', base: '#6f7a3c' },
  { id: 'moonlit_garden', name: 'Moonlit Garden', art: 'theme_moonlit_garden', base: '#0d1a2c', night: true },
  { id: 'lake_dawn', name: 'Lake Dawn', art: 'theme_lake_dawn', base: '#8a83ab' },
  { id: 'mountain_air', name: 'Mountain Air', art: 'theme_mountain_air', base: '#4d6c98' },
  { id: 'paper_garden', name: 'Paper Garden', art: 'theme_paper_garden', base: '#f3e7d1' },
]
export const sceneInfo = (id: string | null | undefined): SceneInfo | undefined =>
  SCENES.find((x) => x.id === id)

export interface Backdrop {
  /** Key in media.ts `scenes`. */
  art: string
  /** Draw the moonlight grade over the painting (automatic night). */
  moonlight: boolean
  /** Ambient particles drawn over it, or null. */
  fx: Weather | null
  /** True when the person picked it; false when it follows the sky. */
  manual: boolean
  /** Dark painting: System appearance uses night colours. */
  night: boolean
  label: string
}
/**
 * Which painting to show. A picked scene only changes the backdrop: the moment
 * (and therefore every memory's weather and time of day) is never touched.
 * 'auto', empty or unknown values follow the sky exactly as before; the autumn
 * and winter keys now show their own paintings instead of the summer field.
 */
export function backdropOf(m: Moment, choice?: string | null): Backdrop {
  const picked = sceneInfo(choice)
  if (picked)
    return {
      art: picked.art,
      moonlight: false,
      fx: picked.fx ?? null,
      manual: true,
      night: !!picked.night,
      label: picked.name,
    }
  const auto = sceneOf(m)
  const art =
    auto === 'autumn_golden'
      ? 'theme_golden_autumn'
      : auto === 'winter_misty'
        ? 'theme_winter_morning'
        : auto === 'night_stars'
          ? 'hero_day_summer'
          : auto
  return {
    art,
    moonlight: auto === 'night_stars',
    fx: m.weather,
    manual: false,
    night: m.phase === 'night',
    label: describeMoment(m),
  }
}
