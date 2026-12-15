import { Glass, Squish, useDesign } from './design/base'

import { AppState, ScrollView } from 'react-native'
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
} from 'react-native-reanimated'
import { useQuiet } from './feel/sound'
import React, { useEffect, useState } from 'react'
import { View, Platform } from 'react-native'
import * as Picker from 'expo-image-picker'
import { useVideoPlayer, VideoView } from 'expo-video'
import {
  AudioModule,
  useAudioPlayer,
  useAudioPlayerStatus,
  useAudioRecorder,
  useAudioRecorderState,
  RecordingPresets,
  setAudioModeAsync,
} from 'expo-audio'
import { X, Camera, Images, Mic, Video, Square, Play, Pause, Trash2 } from 'lucide-react-native'
import { Button, Tool, Small, T, Picture, run, message, s, useColor, Field } from './ui'
import { type Media, type Memory, valid } from './journal'
import { retain, source } from './store'
export async function pick(max = 1, camera = false, video = false, cropCover = false) {
  if (camera && !(await Picker.requestCameraPermissionsAsync()).granted) {
    message('Camera access is off', 'You can still add words or choose something from Photos.')
    return []
  }
  const opts: Picker.ImagePickerOptions = {
    mediaTypes: video ? ['videos'] : ['images'],
    quality: 1,
    videoMaxDuration: 60,
    exif: !video,
  }
  const result = camera
    ? await Picker.launchCameraAsync(opts)
    : await Picker.launchImageLibraryAsync({
        ...opts,
        ...(cropCover
          ? { allowsEditing: true, aspect: [4, 3] as [number, number], exif: false }
          : {}),
        allowsMultipleSelection: max > 1,
        selectionLimit: max,
        orderedSelection: true,
      })
  if (result.canceled) return []
  const files: Media[] = []
  for (const a of result.assets.slice(0, max)) {
    if (video && (a.duration || 0) > 61000) {
      message('Choose a clip under a minute')
      continue
    }
    const taken = String(a.exif?.DateTimeOriginal || a.exif?.DateTimeDigitized || '').replace(
      /^(\d{4}):(\d\d):(\d\d)/,
      '$1-$2-$3',
    )
    files.push(
      await retain(a.uri, video ? 'video' : 'photo', valid(taken.slice(0, 10)) ? taken : undefined),
    )
  }
  return files
}
let activeClip: symbol | undefined
function Clip({ media }: { media: Media }) {
  const { reduced } = useDesign(),
    view = React.useRef<VideoView>(null)
  const player = useVideoPlayer(source(media.file), (p) => {
    p.muted = true
    p.loop = !reduced
  })
  useQuiet(true)
  useEffect(() => {
    const id = Symbol()
    if (!activeClip) activeClip = id
    if (!reduced && activeClip === id) player.play()
    else player.pause()
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active') player.pause()
      else if (!reduced && activeClip === id) player.play()
    })
    return () => {
      if (activeClip === id) activeClip = undefined
      sub.remove()
    }
  }, [player, reduced])
  return (
    <Squish
      feedback="silent"
      accessibilityLabel="Play video with sound in full screen"
      onPress={() =>
        run(async () => {
          player.muted = false
          player.play()
          await view.current?.enterFullscreen()
        })
      }
      style={{ overflow: 'hidden', borderRadius: 22, backgroundColor: '#10201b' }}
    >
      <VideoView
        ref={view}
        nativeControls={false}
        surfaceType="textureView"
        onFullscreenExit={() => {
          player.muted = true
          if (reduced) player.pause()
        }}
        player={player}
        style={{ height: 235, width: '100%' }}
        contentFit="contain"
      />
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          bottom: 10,
          left: 10,
          backgroundColor: '#112c26dd',
          borderRadius: 22,
          padding: 9,
        }}
      >
        <T color="white" bold size={13}>
          ▶ Play with sound
        </T>
      </View>
    </Squish>
  )
}
function Wave({ playing, progress }: { playing: boolean; progress: number }) {
  const c = useColor(),
    v = useSharedValue(1),
    { reduced } = useDesign()
  useEffect(() => {
    v.value = playing && !reduced ? withRepeat(withTiming(0.56, { duration: 350 }), -1, true) : 1
  }, [playing, reduced])
  const motion = useAnimatedStyle(() => ({ transform: [{ scaleY: v.value }] }))
  return (
    <Animated.View style={[s.row, { gap: 3, height: 24 }, motion]}>
      {Array.from({ length: 28 }, (_, i) => (
        <View
          key={i}
          style={{
            flex: 1,
            height: 4 + Math.abs(Math.sin(i * 137.1)) * 17,
            borderRadius: 3,
            backgroundColor: i / 28 < progress ? c.ink : c.sub,
            opacity: i / 28 < progress ? 1 : 0.46,
          }}
        />
      ))}
    </Animated.View>
  )
}
export function Sound({
  media,
  change,
  auto = false,
}: {
  media: Media
  change?: (m: Media) => void
  auto?: boolean
}) {
  const player = useAudioPlayer(source(media.file), { updateInterval: 100 }),
    status = useAudioPlayerStatus(player)
  useQuiet(status.playing)
  const end = media.to || status.duration
  const play = async () => {
    await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false })
    if (player.currentTime >= (end || 0) - 0.12 || player.currentTime < (media.from || 0))
      await player.seekTo(media.from || 0)
    player.play()
  }
  useEffect(() => {
    if (auto) run(play)
  }, [auto])
  useEffect(() => {
    if (status.playing && end && status.currentTime >= end) {
      player.pause()
      void player.seekTo(media.from || 0)
    }
  }, [status.currentTime, end])
  return (
    <View style={{ gap: 5 }}>
      <Glass radius={38}>
        <View style={[s.row, { paddingVertical: 8, paddingHorizontal: 15 }]}>
          <Tool
            label={status.playing ? 'Pause voice' : 'Play voice'}
            icon={status.playing ? Pause : Play}
            on={() => (status.playing ? player.pause() : run(play))}
          />
          <View style={s.grow}>
            <Wave playing={status.playing} progress={(status.currentTime || 0) / (end || 1)} />
            <Small>
              {Math.floor(status.currentTime || 0)}s of {Math.ceil(end || 0)}s
            </Small>
          </View>
        </View>
      </Glass>
      {change && status.duration > 0 && (
        <View style={s.row}>
          <Button
            flex
            kind="soft"
            label="Start here"
            on={() => change({ ...media, from: Math.min(status.currentTime, end - 0.15) })}
          />
          <Button
            flex
            kind="soft"
            label="End here"
            on={() =>
              change({ ...media, to: Math.max(status.currentTime, (media.from || 0) + 0.15) })
            }
          />
          <Button
            kind="link"
            label="Reset"
            on={() => change({ ...media, from: 0, to: undefined })}
          />
        </View>
      )}
    </View>
  )
}
export function MediaList({ e, change }: { e: Memory; change?: (m: Media[]) => void }) {
  return (
    <>
      {change && e.media.some((x) => x.kind === 'photo') && (
        <ScrollView horizontal contentContainerStyle={{ gap: 10 }}>
          {e.media
            .filter((x) => x.kind === 'photo')
            .map((m) => (
              <View key={m.file} style={{ width: 112 }}>
                <Squish
                  accessibilityLabel="Replace photo"
                  onPress={() =>
                    run(async () => {
                      const [item] = await pick()
                      if (item) change(e.media.map((x) => (x === m ? item : x)))
                    })
                  }
                >
                  <Picture e={{ ...e, media: [m] }} height={112} />
                </Squish>
                <Squish
                  accessibilityLabel="Remove photo"
                  style={[
                    s.center,
                    {
                      position: 'absolute',
                      right: 0,
                      width: 48,
                      height: 48,
                      backgroundColor: '#152823a1',
                      borderRadius: 24,
                    },
                  ]}
                  onPress={() => change(e.media.filter((x) => x !== m))}
                >
                  <X color="white" size={20} />
                </Squish>
              </View>
            ))}
        </ScrollView>
      )}
      {e.media
        .filter((x) => !change || x.kind !== 'photo')
        .map((m, i) => (
          <View key={m.file} style={{ gap: 3 }}>
            {m.kind === 'photo' ? (
              <Picture e={{ ...e, media: [m] }} height={230} contain />
            ) : m.kind === 'video' ? (
              <Clip media={m} />
            ) : (
              <Sound
                media={m}
                change={
                  change ? (value) => change(e.media.map((x) => (x === m ? value : x))) : undefined
                }
              />
            )}
            {change && (
              <View style={s.between}>
                <Button
                  kind="link"
                  label="Remove"
                  on={() => change(e.media.filter((x) => x !== m))}
                />
                {m.kind !== 'voice' && (
                  <Button
                    kind="link"
                    label="Replace"
                    on={() =>
                      run(async () => {
                        const [item] = await pick(1, false, m.kind === 'video')
                        if (item) change(e.media.map((x) => (x === m ? item : x)))
                      })
                    }
                  />
                )}
              </View>
            )}
          </View>
        ))}
    </>
  )
}
export function Capture({
  add,
  recording,
  voiceOnly = false,
  before,
}: {
  voiceOnly?: boolean
  add: (files: Media[]) => void
  recording: (b: boolean) => void
  /** Runs before the mic or camera is taken, e.g. to end dictation. */
  before?: () => Promise<void> | void
}) {
  const c = useColor()
  const rec = useAudioRecorder(RecordingPresets.HIGH_QUALITY),
    status = useAudioRecorderState(rec)
  const [video, set] = useState(false),
    [active, toggle] = useState(false),
    [pending, wait] = useState(false)
  useQuiet(active || pending)
  async function voice() {
    if (pending) return
    wait(true)
    try {
      await recordVoice()
    } finally {
      wait(false)
    }
  }
  async function recordVoice() {
    if (active) {
      try {
        await rec.stop()
        if (rec.uri) add([await retain(rec.uri, 'voice')])
      } finally {
        toggle(false)
        recording(false)
        await setAudioModeAsync({ allowsRecording: false })
      }
      return
    }
    await before?.()
    if (!(await AudioModule.requestRecordingPermissionsAsync()).granted)
      return message('Microphone access is off', 'Your writing is still here.')
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true })
    await rec.prepareToRecordAsync()
    rec.record()
    toggle(true)
    recording(true)
  }
  useEffect(() => {
    if (status.durationMillis > 120000 && active) run(voice)
  }, [status.durationMillis])
  const choose = (camera = false, v = false) =>
    run(async () => {
      if (camera || v) await before?.()
      add(await pick(camera || v ? 1 : 6, camera, v))
    })
  if (active)
    return (
      <Button
        icon={Square}
        label={'Stop recording · ' + Math.floor(status.durationMillis / 1000) + 's'}
        on={() => run(voice)}
      />
    )
  if (voiceOnly)
    return <Button kind="soft" label="Add voice note" icon={Mic} on={() => run(voice)} />
  return (
    <View style={{ gap: 9 }}>
      <View style={s.between}>
        {[Camera, Images, Mic, Video].map((Icon, i) => {
          const label = ['Camera', 'Photos', 'Voice note', 'Video'][i]
          return (
            <Squish
              key={i}
              accessibilityLabel={i === 2 ? 'Record a voice note' : label}
              style={[s.grow, s.center, { gap: 6 }]}
              onPress={[() => choose(true), () => choose(), () => run(voice), () => set(!video)][i]}
            >
              <Glass radius={30}>
                <View style={[s.center, { height: 58, width: 58 }]}>
                  <Icon color={c.ink} size={24} strokeWidth={1.7} />
                </View>
              </Glass>
              <T bold size={13}>
                {label}
              </T>
            </Squish>
          )
        })}
      </View>
      {video && (
        <View style={s.row}>
          <Button kind="link" flex label="Record clip" on={() => choose(true, true)} />
          <Button kind="link" flex label="Pick clip" on={() => choose(false, true)} />
        </View>
      )}
    </View>
  )
}
