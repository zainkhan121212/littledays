import { type Memory, type Journal, pages, dates, plus, sort } from './journal'

export function selectFrames(j: Journal, period: string, today: string, scope: string) {
  const items = pages(j, scope === 'Year' ? period.slice(0, 4) : period, today)
  if (scope === 'One second a day') {
    return dates(items).map(
      (date) =>
        items.find((e) => e.date === date && e.id === j.covers[date]) ||
        items.find((e) => e.date === date)!,
    )
  }
  if (scope !== 'Week' || !items.length) return items
  const end = dates(items).at(-1)!
  return items.filter((e) => e.date >= plus(end, -6)).sort(sort)
}
export function musicClips(frames: Memory[], file: string, seconds: number) {
  return frames.map((e, i) => ({
    ...e,
    media: [
      ...e.media.filter((m) => m.kind !== 'voice'),
      { kind: 'voice' as const, file, from: i * seconds, to: (i + 1) * seconds },
    ],
  }))
}
