import React, { useEffect, useState } from 'react'
import { View, ScrollView, Modal, Image, AppState, type GestureResponderEvent } from 'react-native'
import { GestureDetector, Gesture, GestureHandlerRootView } from 'react-native-gesture-handler'
import Animated, { useSharedValue, useAnimatedStyle, withSpring } from 'react-native-reanimated'
import { X, Plus, Minus } from 'lucide-react-native'
import { at, pretty, type Memory } from '../journal'
import { useSky, WeatherFX } from '../scene/Scene'
import { names, weatherOf, memoryMoment } from '../scene/weather'
import { icons } from '../scene/WeatherUI'
import { T, Small, Tool, Picture, useColor, type Route, s } from '../ui'
import { source } from '../store'
import { Glass, Squish, useDesign } from './base'
export function measured(event: GestureResponderEvent, file?: string): Route['origin'] {
  const v = event.currentTarget as any,
    box = v.getBoundingClientRect?.()
  if (box && box.width)
    return { x: box.left, y: box.top, width: box.width, height: box.height, file }
  const { pageX, pageY, locationX, locationY } = event.nativeEvent
  return { x: pageX - (locationX || 22), y: pageY - (locationY || 22), width: 44, height: 44, file }
}
export function WeatherLine({ e }: { e: Memory }) {
  const c = useColor(),
    m = memoryMoment(e),
    kind = weatherOf(e),
    Icon = icons[kind],
    phase = m.phase === 'sunset' ? 'evening' : m.phase
  const word =
    e.weather && !e.weatherSource
      ? e.weather
      : e.weatherKind
        ? (kind === 'clear' && phase !== 'day' ? 'Clear' : names[kind]) + ' ' + phase
        : ''
  if (!word) return null
  return (
    <View style={{ gap: 2 }}>
      <View style={s.row}>
        <Icon size={20} color={c.ink} />
        <T bold style={s.grow}>
          {[word, e.tempC != null ? e.tempC + ' °C' : '', e.weatherPlace || e.place]
            .filter(Boolean)
            .join(' · ')}
        </T>
      </View>
      {e.weatherSource && (
        <T size={12} muted>
          {e.weatherSource === 'auto' ? 'Weather data by Open-Meteo.com' : '(you chose this)'}
        </T>
      )}
    </View>
  )
}
export function DayHeading({
  date,
  e,
  children,
}: {
  date: string
  e?: Memory
  children: React.ReactNode
}) {
  const { moment } = useSky()
  return (
    <Glass live>
      <View style={{ gap: 8, padding: 18 }}>
        {['snow', 'rain', 'clear'].includes(moment.weather) &&
          (moment.phase !== 'night' || moment.weather !== 'clear') && (
            <WeatherFX kind={moment.weather} header />
          )}
        <T serif size={27}>
          {at(date).toLocaleDateString('en-GB', { weekday: 'long' }) +
            ', ' +
            at(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}
        </T>
        {e && <WeatherLine e={e} />}
        {children}
      </View>
    </Glass>
  )
}
export function Zoom({
  file,
  close,
  preview = false,
}: {
  file: string
  close: () => void
  preview?: boolean
}) {
  const scale = useSharedValue(1),
    initial = useSharedValue(1),
    x = useSharedValue(0),
    y = useSharedValue(0)
  const gesture = Gesture.Simultaneous(
    Gesture.Pinch()
      .onStart(() => {
        initial.value = scale.value
      })
      .onUpdate((e) => {
        scale.value = Math.min(5, Math.max(1, initial.value * e.scale))
      })
      .onEnd(() => {
        if (scale.value <= 1) {
          x.value = 0
          y.value = 0
        }
      }),
    Gesture.Pan().onChange((e) => {
      if (scale.value > 1) {
        x.value += e.changeX
        y.value += e.changeY
      }
    }),
    Gesture.Tap()
      .numberOfTaps(2)
      .onEnd(() => {
        scale.value = scale.value > 1 ? 1 : 2
        x.value = 0
        y.value = 0
      }),
  )
  const motion = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }, { translateY: y.value }, { scale: scale.value }],
  }))
  return (
    <Modal statusBarTranslucent animationType="fade" onRequestClose={close}>
      <GestureHandlerRootView style={{ flex: 1, backgroundColor: '#0d1b17' }}>
        <GestureDetector gesture={gesture}>
          <Animated.Image
            resizeMode="contain"
            style={[s.fill, { width: '100%', height: '100%' }, motion]}
            source={preview ? { uri: file } : source(file)}
          />
        </GestureDetector>
        <View
          style={[
            s.row,
            {
              position: 'absolute',
              right: 20,
              top: 54,
              backgroundColor: '#ffffffdd',
              borderRadius: 40,
            },
          ]}
        >
          <Tool
            label="Zoom out"
            icon={Minus}
            on={() => {
              scale.value = Math.max(1, scale.value - 0.5)
              x.value = 0
              y.value = 0
            }}
          />
          <Tool
            label="Zoom in"
            icon={Plus}
            on={() => {
              scale.value = Math.min(5, scale.value + 0.5)
            }}
          />
          <Tool label="Close photo" icon={X} on={close} />
        </View>
      </GestureHandlerRootView>
    </Modal>
  )
}
export function Gallery({ e }: { e: Memory }) {
  const photos = e.media.filter((m) => m.kind === 'photo'),
    [w, set] = useState(0),
    [index, page] = useState(0),
    [big, zoom] = useState(''),
    { pause } = useSky()
  useEffect(() => {
    if (!big) return
    pause(true)
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active') zoom('')
    })
    return () => {
      pause(false)
      sub.remove()
    }
  }, [big])
  if (!photos.length) return null
  return (
    <View
      onLayout={(ev) => set(ev.nativeEvent.layout.width)}
      style={{ borderRadius: 22, overflow: 'hidden' }}
    >
      {w > 0 && (
        <ScrollView
          horizontal
          snapToInterval={w}
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onScroll={(ev) => page(Math.round(ev.nativeEvent.contentOffset.x / w))}
          scrollEventThrottle={80}
        >
          {photos.map((m, i) => (
            <Squish
              key={m.file}
              accessibilityLabel={'View photo ' + (i + 1) + ' full screen'}
              style={{ width: w }}
              onPress={() => zoom(m.file)}
            >
              <Picture e={{ ...e, media: [m] }} height={Math.min(380, w * 0.92)} radius={22} />
            </Squish>
          ))}
        </ScrollView>
      )}
      {photos.length > 1 && (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            right: 14,
            bottom: 14,
            paddingHorizontal: 12,
            paddingVertical: 4,
            borderRadius: 20,
            backgroundColor: '#0e201cbb',
          }}
        >
          <T bold color="#ffffff" size={13}>
            {index + 1} / {photos.length}
          </T>
        </View>
      )}
      {!!big && <Zoom file={big} close={() => zoom('')} />}
    </View>
  )
}
