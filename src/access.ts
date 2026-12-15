/**
 * Who can use which book feature. Data-driven: each feature names the
 * entitlement that unlocks it (null = free for everyone). There is one plan to buy
 * (monthly); older Yearly and Lifetime purchases grant the same `littledays_pro`.
 * A future tier only needs a new entitlement id in this table.
 *
 * Pure: no React Native imports, so tests can use it.
 */
import type { Design } from './journal'

export const PRO = 'littledays_pro'

export const rules: Record<string, string | null> = {
  // Always free: never put an existing person's content behind a paywall.
  reader: null,
  archive: null,
  proof: null,
  'template:classic': null,
  // Two new starter templates.
  'template:meadow': null,
  'template:margin': null,
  'template:*': PRO,
  'cover:garden': null,
  'cover:entry': null,
  'cover:upload': null,
  'crop:fit': null,
  'crop:title': null,
  'crop:focus': PRO,
  'crop:zoom': PRO,
  'font:Fraunces': null,
  'font:Body': null,
  'font:Kalam': null,
  'font:*': PRO,
  'colour:paper': null,
  'colour:accent': null,
  'layout:size': PRO,
  'layout:spacing': PRO,
  'layout:align': PRO,
  presets: PRO,
  'pdf:clean': PRO,
  // 2.4: one plan unlocks the living month looks, the web book and the film.
  // The flower garden stays free, and a month keeps the look it already has.
  'theme:garden': null,
  'theme:*': PRO,
  'look:picture': PRO,
  webbook: PRO,
  film: PRO,
}

/** The entitlement a feature needs, or null when it is free. */
export function needs(feature: string): string | null {
  if (feature in rules) return rules[feature]
  const wildcard = feature.split(':')[0] + ':*'
  return wildcard in rules ? rules[wildcard] : null
}
export const allowed = (feature: string, entitlements: string[]) => {
  const need = needs(feature)
  return !need || entitlements.includes(need)
}
/** Entitlements from useMembership(): an active `littledays_pro` grants Pro. */
export const entitlementsOf = (member: unknown) => (member ? [PRO] : [])

/** Every feature a design uses. */
export function featuresOf(d: Design = {}): string[] {
  const f: string[] = ['template:' + (d.template || 'classic')]
  f.push(d.coverPhoto ? 'cover:upload' : d.cover ? 'cover:entry' : 'cover:garden')
  const c = d.coverCrop
  if (c?.fit) f.push('crop:fit')
  if (c?.title && c.title !== 'auto') f.push('crop:title')
  if ((c?.x != null && c.x !== 0.5) || (c?.y != null && c.y !== 0.5)) f.push('crop:focus')
  if (c?.zoom != null && c.zoom !== 1) f.push('crop:zoom')
  const o = d.overrides
  if (o?.title) f.push('font:' + o.title)
  if (o?.body) f.push('font:' + o.body)
  if (o?.paper) f.push('colour:paper')
  if (o?.accent) f.push('colour:accent')
  if ((o?.titleScale ?? 1) !== 1 || (o?.bodyScale ?? 1) !== 1) f.push('layout:size')
  if (o?.spacing && o.spacing !== 'normal') f.push('layout:spacing')
  if (o?.align) f.push('layout:align')
  return f
}

/**
 * Features in a draft the person may not apply. Anything already in their saved
 * design stays allowed, so an expired or offline Pro member never loses a paid
 * design and can still edit its words.
 */
export function blocked(draft: Design, saved: Design | undefined, entitlements: string[]) {
  const had = new Set(featuresOf(saved || {}))
  return featuresOf(draft).filter((f) => !had.has(f) && !allowed(f, entitlements))
}
