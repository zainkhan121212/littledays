import { Easing } from 'react-native-reanimated'
export const r = { pill: 999, sm: 14, md: 22, lg: 30, xl: 36 }
export const ease = { out: Easing.bezier(0.23, 1, 0.32, 1), inOut: Easing.bezier(0.65, 0, 0.35, 1) }
export const spring = {
  soft: { damping: 18, stiffness: 160, mass: 1 },
  wobble: { damping: 12, stiffness: 180 },
}
export const t = {
  press: 110,
  release: 260,
  quick: 180,
  screen: 320,
  sheet: 420,
  tab: 360,
  stagger: 50,
}
