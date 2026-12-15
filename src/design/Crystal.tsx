import React from 'react'
import { View, StyleSheet, type StyleProp, type ViewStyle } from 'react-native'
import { BlurView } from 'expo-blur'
import { LinearGradient } from 'expo-linear-gradient'
import { Design, useDesign } from './base'
import { Theme, useColor, dark as darkColors } from '../ui'

/** Light ink for anything drawn on crystal glass (for code that reads colours early). */
export function useCrystalInk() {
  const c = useColor()
  return {
    ...darkColors,
    action: c.action,
    font: c.font,
    bg: c.bg,
    sub: '#f8fff9f4',
    tile: '#ffffff1f',
    tint: '#ffffff26',
    line: '#ffffff19',
  }
}
/**
 * "Crystal" glass (design option D): a thick, clear slab that blurs the living
 * scene behind it, with lit bevelled edges and a soft diagonal light streak.
 * Everything inside reads in light ink, so it stays legible over any scene.
 */
export function Crystal({
  children,
  style,
  radius = 34,
  blur = 34,
}: {
  children?: React.ReactNode
  style?: StyleProp<ViewStyle>
  radius?: number
  blur?: number
}) {
  const design = useDesign(),
    ink = useCrystalInk()
  return (
    <View
      style={[
        { borderRadius: radius, boxShadow: '0 2px 2px #00000014, 0 22px 44px #0a14054d' },
        style,
      ]}
    >
      <View
        style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' }]}
        pointerEvents="none"
      >
        {design.target ? (
          <BlurView
            style={StyleSheet.absoluteFill}
            blurTarget={design.target}
            blurMethod="dimezisBlurViewSdk31Plus"
            intensity={blur}
            tint="default"
          />
        ) : null}
        {/* A light green-black film keeps white ink readable over bright scenes. */}
        <View style={[StyleSheet.absoluteFill, { backgroundColor: '#071b179e' }]} />
        {/* Body of the glass: brighter at the top-left, clearer in the middle. */}
        <LinearGradient
          style={StyleSheet.absoluteFill}
          colors={['#ffffff27', '#ffffff12', '#ffffff24']}
          locations={[0, 0.55, 1]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        />
        {/* The light streak that sells it as a solid piece of glass. */}
        <LinearGradient
          style={StyleSheet.absoluteFill}
          colors={[
            '#ffffff00',
            '#ffffff00',
            '#ffffff19',
            '#ffffff00',
            '#ffffff00',
            '#ffffff1a',
            '#ffffff00',
          ]}
          locations={[0, 0.18, 0.24, 0.3, 0.62, 0.66, 0.7]}
          start={{ x: 0, y: 0.15 }}
          end={{ x: 1, y: 0.85 }}
        />
      </View>
      <Design.Provider value={{ ...design, dark: true }}>
        <Theme.Provider value={ink}>{children}</Theme.Provider>
      </Design.Provider>
      {/* Bevel: a bright upper-left edge and a softer lower-right edge. */}
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          {
            borderRadius: radius,
            boxShadow:
              'inset 2px 2px 1px -1px #ffffffe6, inset -2px -2px 2px -1px #ffffff59, inset 0 0 0 1px #ffffff2e, inset 0 -18px 30px -18px #ffffff40',
          },
        ]}
      />
    </View>
  )
}
