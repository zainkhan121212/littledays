import React from 'react'
import { View } from 'react-native'
import Svg, { Path, Defs, LinearGradient, Stop, Ellipse, Circle } from 'react-native-svg'

// The stems sit just below the lip. The soil, glaze and foot share one silhouette.
export function Planter({ single = false }: { single?: boolean }) {
  const width = single ? 126 : 340,
    h = single ? 92 : 62
  const mid = width / 2,
    foot = single ? 24 : 22
  return (
    <View pointerEvents="none" style={{ width: single ? 126 : '100%', height: h }}>
      <Svg width="100%" height={h} viewBox={`0 0 ${width} ${h}`} preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="clay" x1="0%" y1="0%" x2="100%" y2="0%">
            <Stop offset="0" stopColor="#9c4938" />
            <Stop offset=".14" stopColor="#df8053" />
            <Stop offset=".32" stopColor="#f09b6b" />
            <Stop offset=".72" stopColor="#c66546" />
            <Stop offset="1" stopColor="#873829" />
          </LinearGradient>
          <LinearGradient id="rim" x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0" stopColor="#ffcca0" />
            <Stop offset=".4" stopColor="#ef9061" />
            <Stop offset="1" stopColor="#bc593d" />
          </LinearGradient>
        </Defs>
        <Ellipse cx={mid} cy={h - 6} rx={mid - 6} ry="5" fill="#122114" opacity=".36" />
        <Path
          d={`M10 10 H${width - 10} L${width - foot} ${h - 13} Q${width - foot - 2} ${h - 6} ${width - foot - 10} ${h - 6} H${foot + 10} Q${foot + 2} ${h - 6} ${foot} ${h - 13}Z`}
          fill="url(#clay)"
          stroke="#773726"
          strokeWidth="1.5"
        />
        <Path d={`M12 18 H${width - 12} l-2 8 Q${mid} 20 14 26Z`} fill="#652b22" opacity=".5" />
        <Path
          d={`M9 2 H${width - 9} Q${width - 2} 2 ${width - 2} 9 V14 Q${width - 2} 20 ${width - 10} 20 H10 Q2 20 2 14 V9 Q2 2 9 2Z`}
          fill="url(#rim)"
          stroke="#803e2c"
        />
        <Path d={`M8 8 Q8 4 17 4 H${width - 17} Q${width - 8} 4 ${width - 8} 8Z`} fill="#492c22" />
        <Path
          d={`M8 10 H${width - 8} M${foot + 5} ${h - 11} H${width - foot - 5}`}
          stroke="#ffe3b2"
          opacity=".72"
          strokeWidth="1.5"
        />
        {single && (
          <>
            <Path
              d="M63 68 Q59 50 64 36 M62 58 Q46 58 45 45 Q58 45 62 58 M63 63 Q77 62 81 51 Q68 51 63 63"
              stroke="#ffdb9b"
              strokeWidth="2"
              fill="#ffdb9b"
            />
            <Circle cx="64" cy="36" r="4" fill="#ffdb9b" />
          </>
        )}
      </Svg>
    </View>
  )
}
