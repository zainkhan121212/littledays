import { DayGrid } from './Pickers'
import React, { useRef, useState, useEffect } from 'react'
import { View, ScrollView } from 'react-native'
import Animated, { useSharedValue, useAnimatedStyle, withSpring } from 'react-native-reanimated'
import {
  Angry,
  CalendarDays,
  ChevronDown,
  Frown,
  Leaf,
  Meh,
  Smile,
  Sparkles,
  Waves,
} from 'lucide-react-native'

// One clear picture per mood, in the same order as `moods` in journal.ts.
const MOOD_ICONS = [Smile, Leaf, Sparkles, Meh, Frown, Angry, Waves]
import { Glass, Squish, useDesign } from './base'
import { s, T, H, useColor, Box, useApp } from '../ui'
import { at, iso, moods, colors } from '../journal'
import { dayLabel, daySpoken } from '../capture'
export { Expand } from './Expand'
import { Expand } from './Expand'
export function Dates({ date, pick }: { date: string; pick: (v: string) => void }) {
  const { today } = useApp(),
    c = useColor(),
    [open, show] = useState(false)
  const days = Array.from({ length: 30 }, (_, i) => {
    const d = at(today)
    d.setDate(d.getDate() - 29 + i)
    return iso(d)
  })
  if (!days.includes(date)) days.unshift(date)
  const ref = useRef<React.ElementRef<typeof ScrollView>>(null),
    { reduced } = useDesign()
  const scroll = (animated = false) =>
    ref.current?.scrollTo({
      x: Math.max(0, (days.indexOf(date) - 2) * 58),
      animated: animated && !reduced,
    })
  useEffect(() => {
    scroll(true)
  }, [date])
  function select(d: string) {
    pick(d)
    show(false)
  }
  return (
    <View style={{ gap: 10 }}>
      <Squish
        accessibilityLabel={'Memory date: ' + daySpoken(date, today)}
        accessibilityHint={open ? 'Closes the calendar' : 'Opens a calendar to change the day'}
        accessibilityState={{ expanded: open }}
        onPress={() => show(!open)}
        style={[s.between, { minHeight: 48 }]}
      >
        <View style={[s.row, s.grow]}>
          <CalendarDays size={22} color={c.action} />
          <View style={s.grow}>
            <H size={21}>{dayLabel(date, today)}</H>
          </View>
          <ChevronDown
            size={20}
            color={c.ink}
            style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}
          />
        </View>
      </Squish>
      <ScrollView
        horizontal
        snapToInterval={58}
        ref={ref}
        onContentSizeChange={() => scroll()}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 6, paddingVertical: 3 }}
      >
        {days.map((d) => {
          const on = date === d,
            color = on ? 'white' : c.ink
          return (
            <Squish
              accessibilityLabel={daySpoken(d, today)}
              accessibilityState={{ selected: on }}
              key={d}
              feedback="tick"
              onPress={() => select(d)}
            >
              <Glass radius={26} tint={on ? c.action : c.dark ? '#183528dd' : '#fffdf1c9'}>
                <View style={[s.center, { width: 52, minHeight: 68 }]}>
                  <T color={color} size={12} bold>
                    {at(d).toLocaleDateString('en-GB', { weekday: 'short' })}
                  </T>
                  <T serif size={21} color={color}>
                    {+d.slice(-2)}
                  </T>
                </View>
              </Glass>
            </Squish>
          )
        })}
      </ScrollView>
      <Expand open={open}>
        <Box>
          <DayGrid value={date} pick={select} max={today} today={today} />
          <View style={s.between}>
            <Squish
              accessibilityLabel={'Today, ' + daySpoken(today, today).replace(/, today$/, '')}
              onPress={() => select(today)}
              style={[s.center, { minHeight: 48, minWidth: 72 }]}
            >
              <T bold color={c.action}>
                Today
              </T>
            </Squish>
            <Squish
              accessibilityLabel="Cancel, keep the current day"
              onPress={() => show(false)}
              style={[s.center, { minHeight: 48, minWidth: 72 }]}
            >
              <T>Cancel</T>
            </Squish>
          </View>
        </Box>
      </Expand>
    </View>
  )
}
export function MoodRow({ value, pick }: { value?: string; pick: (v: string) => void }) {
  return (
    <View style={{ gap: 7 }}>
      <H size={21}>How did it feel?</H>
      <ScrollView
        horizontal
        contentContainerStyle={{ gap: 6, paddingVertical: 5 }}
        showsHorizontalScrollIndicator={false}
      >
        {moods.map((m, i) => (
          <Mood key={m} i={i} on={m === value} press={() => pick(m === value ? '' : m)} />
        ))}
      </ScrollView>
    </View>
  )
}
function Mood({ i, on, press }: { i: number; on: boolean; press: () => void }) {
  const c = useColor(),
    v = useSharedValue(1),
    { reduced } = useDesign(),
    Icon = MOOD_ICONS[i] ?? Smile
  useEffect(() => {
    v.value = withSpring(on && !reduced ? 1.12 : 1, { damping: 12, stiffness: 170 })
  }, [on, reduced])
  const style = useAnimatedStyle(() => ({ transform: [{ scale: v.value }] }))
  return (
    <Squish
      feedback="tick"
      accessibilityLabel={moods[i]}
      accessibilityState={{ selected: on }}
      onPress={press}
      style={[
        s.center,
        {
          backgroundColor: on ? c.action : c.tile,
          minWidth: 80,
          padding: 10,
          gap: 6,
          borderRadius: 32,
        },
      ]}
    >
      <Animated.View
        style={[
          s.center,
          style,
          {
            width: 48,
            height: 48,
            borderRadius: 24,
            backgroundColor: on ? 'rgba(255,255,255,0.22)' : colors[i] + '55',
          },
        ]}
      >
        <Icon size={28} color={on ? 'white' : c.ink} strokeWidth={1.7} />
      </Animated.View>
      <T size={13} bold color={on ? 'white' : c.ink}>
        {moods[i]}
      </T>
    </Squish>
  )
}
