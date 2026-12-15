import { Squish as Pressable } from './design/base'
import React, { useMemo, useState } from 'react'
import { View } from 'react-native'
import Svg, { Path, Rect, Circle, G } from 'react-native-svg'
import { feature } from 'topojson-client'
import { type Memory } from './journal'
import { T, Small, Results, s } from './ui'
const data = require('world-atlas/land-110m.json')
let path = ''
function outline() {
  if (path) return path
  const earth = feature(data, data.objects.land) as unknown as {
    features: { geometry: { coordinates: number[][][][] } }[]
  }
  path = earth.features
    .flatMap((f) =>
      f.geometry.coordinates.flatMap((polygon) =>
        polygon.map(
          (ring) =>
            'M' +
            ring.map(([x, y]) => (180 + x).toFixed(1) + ' ' + (90 - y).toFixed(1)).join('L') +
            'Z',
        ),
      ),
    )
    .join('')
  return path
}
export function nearby(a: Memory, b: Memory) {
  if (a.lat == null || a.lng == null || b.lat == null || b.lng == null) return false
  return (
    Math.hypot((a.lat - b.lat) * 111, (a.lng - b.lng) * 111 * Math.cos((a.lat * Math.PI) / 180)) < 8
  )
}
export function Atlas({ items }: { items: Memory[] }) {
  const [focus, select] = useState<Memory>()
  const pins = useMemo(
    () =>
      items.filter(
        (e, i) => e.lat != null && e.lng != null && !items.slice(0, i).some((x) => nearby(x, e)),
      ),
    [items],
  )
  if (!pins.length) return null
  return (
    <View style={s.stack}>
      <View style={{ aspectRatio: 2, borderRadius: 22, overflow: 'hidden' }}>
        <Svg width="100%" height="100%" viewBox="0 0 360 180">
          <Rect width="360" height="180" fill="#d7eeee" />
          <Path fill="#93b788" d={outline()} fillRule="evenodd" />
          {pins.map((e) => (
            <G key={e.id} onPress={() => select(e)}>
              <Circle cx={e.lng! + 180} cy={90 - e.lat!} r={10} fill="#fff9" />
              <Circle
                cx={e.lng! + 180}
                cy={90 - e.lat!}
                r={5}
                fill={focus === e ? '#174637' : '#bb502e'}
              />
            </G>
          ))}
        </Svg>
      </View>
      <Small>Nearby pins within about 8 km are grouped. Tap a pin to read its memories.</Small>
      {focus && <Results items={items.filter((x) => nearby(x, focus))} />}
    </View>
  )
}
