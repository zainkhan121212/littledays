import { useSky } from '../scene/context'
import { useEffect } from 'react'
import { AppState, Platform } from 'react-native'
import { requireOptionalNativeModule } from 'expo'
import { createAudioPlayer } from 'expo-audio'
import { effects } from '../scene/media'
const system = requireOptionalNativeModule<{ audioState: () => { quiet: boolean; music: boolean } }>(
  'LittleFilm',
)
type Player = ReturnType<typeof createAudioPlayer>
const players = new Map<string, Player>()
let ready = false,
  enabled = true,
  background = false,
  occupied = 0,
  scene = '',
  loop: Player | undefined,
  fade: ReturnType<typeof setInterval> | undefined
function state() {
  try {
    return system?.audioState()
  } catch {
    return undefined
  }
}
function stop() {
  clearInterval(fade)
  loop?.pause()
  loop = undefined
}
function muted() {
  return !enabled || occupied > 0 || AppState.currentState === 'background' || state()?.quiet
}
function ambient() {
  const desired = players.get(scene)
  if (!background || !desired || muted()) return stop()
  if (loop === desired) return
  stop()
  if (Platform.OS !== 'android' || !system || state()?.music) return
  loop = desired
  loop.loop = true
  loop.volume = 0
  loop.play()
  fade = setInterval(() => {
    if (!loop || muted()) return stop()
    loop.volume = Math.min(0.15, loop.volume + 0.008)
    if (loop.volume >= 0.149) clearInterval(fade)
  }, 100)
}
function play(name: string, volume: number) {
  const player = players.get(name)
  if (!player || muted()) return
  player.volume = volume
  void player
    .seekTo(0)
    .then(() => {
      if (!muted()) player.play()
    })
    .catch(() => {})
}
export const sound = {
  configure(on: boolean, bg: boolean, kind = 'wind') {
    if (!ready) {
      ready = true
      players.set('chime', createAudioPlayer(require('../../assets/scenes/sfx_chime.wav')))
      for (const [name, file] of Object.entries(effects)) players.set(name, createAudioPlayer(file))
    }
    enabled = on
    background = bg
    scene = kind
    ambient()
  },
  suspend: stop,
  // Volumes are kept low on purpose: these should feel like texture, not alerts.
  chime: () => play('chime', 0.52),
  tap: () => play('tap', 0.38),
  tick: () => play('tick', 0.26),
  pop: () => play('pop', 0.4),
  toggle: () => play('toggle', 0.36),
  save: () => play('save', 0.45),
  soft: () => play('soft', 0.25),
  page: () => play('page', 0.32),
  bloom: () => play('bloom', 0.5),
  book: () => play('book', 0.42),
}
export function useQuiet(active: boolean) {
  const { pause } = useSky()
  useEffect(() => {
    if (!active) return
    pause(true)
    return () => pause(false)
  }, [active, pause])
  useEffect(() => {
    if (!active) return
    occupied++
    stop()
    for (const player of players.values()) player.pause()
    return () => {
      occupied--
      ambient()
    }
  }, [active])
}
