import React from 'react'
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated'
import { useDesign } from './base'
export function Expand({ children, open }: { children: React.ReactNode; open: boolean }) {
  const { reduced } = useDesign()
  return (
    <Animated.View
      layout={reduced ? undefined : LinearTransition.duration(260)}
      style={{ overflow: 'hidden' }}
    >
      {open && (
        <Animated.View
          entering={reduced ? undefined : FadeIn.duration(210)}
          exiting={reduced ? undefined : FadeOut.duration(115)}
        >
          {children}
        </Animated.View>
      )}
    </Animated.View>
  )
}
