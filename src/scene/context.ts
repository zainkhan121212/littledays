import { createContext, useContext } from 'react'
import type { SharedValue } from 'react-native-reanimated'
import { momentAt } from './moment'
export const Sky = createContext({
  moment: momentAt(new Date()),
  still: false,
  pause: (_v: boolean) => {},
  y: null as SharedValue<number> | null,
})
export const useSky = () => useContext(Sky)
