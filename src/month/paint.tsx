/**
 * Draws a month painting with the paint shader (see paintShader.ts), and the
 * small style previews in the picture picker.
 */
import { useState } from 'react'
import { View } from 'react-native'
import { Canvas, Group, ImageShader, Rect, Shader, Skia, type SkImage } from '@shopify/react-native-skia'
import { useDerivedValue, type SharedValue } from 'react-native-reanimated'
import { PAINT_SKSL, STYLE_INDEX } from './paintShader'
import type { StyleId } from './look'
import { seedsFor } from './pieces'
export { seedsFor, pieceAt, reachOf } from './pieces'

const effect = Skia.RuntimeEffect.Make(PAINT_SKSL)!

export function Painting({
  image,
  width,
  height,
  style,
  seeds,
  painted,
  reach,
  fresh = -1,
  prog,
  sheen,
  hidden,
  scale = 1,
}: {
  /** Draw at width/scale and shrink, so textures stay fine-grained in small previews. */
  scale?: number
  image: SkImage | null
  width: number
  height: number
  style: StyleId
  seeds: [number, number][]
  painted: number[]
  reach: number
  fresh?: number
  prog?: SharedValue<number>
  sheen?: SharedValue<number>
  hidden?: SharedValue<number>
}) {
  const idx = Math.max(0, STYLE_INDEX.indexOf(style))
  const uniforms = useDerivedValue(() => ({
    size: [width / scale, height / scale],
    style: idx,
    seeds,
    painted,
    fresh,
    prog: prog ? prog.value : 0,
    reach,
    sheen: sheen ? sheen.value : -1,
    hidden: hidden ? hidden.value : 0,
  }))
  if (!image || !width) return <View style={{ width, height, backgroundColor: '#f3ecdf' }} />
  return (
    <Canvas style={{ width, height }}>
      <Group transform={[{ scale }]}>
        <Rect x={0} y={0} width={width / scale} height={height / scale}>
          <Shader source={effect} uniforms={uniforms}>
            <ImageShader image={image} fit="cover" rect={{ x: 0, y: 0, width: width / scale, height: height / scale }} />
          </Shader>
        </Rect>
      </Group>
    </Canvas>
  )
}

const ALL = Array.from({ length: 31 }, () => 1)
/** A style preview: the whole picture painted in that style. */
export function StyleThumb({ style, image }: { style: StyleId; image: SkImage | null }) {
  const [w, setW] = useState(0)
  return (
    <View style={{ width: '100%', height: '100%' }} onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))}>
      {w > 0 && (
        <Painting image={image} width={w} height={w} scale={0.5} style={style} seeds={seedsFor('thumb', w * 2, w * 2, 4)} painted={ALL} reach={w} />
      )}
    </View>
  )
}
