import Constants from 'expo-constants'
import { Consent } from '../scene/WeatherUI'
import React from 'react'
import { View, Switch, Linking } from 'react-native'
import { H, T, Small, Box, Button, s, useApp } from '../ui'
import { feel } from './haptics'
import { effects } from '../scene/media'
export function Feel() {
  const { j, update } = useApp(),
    p = j.prefs
  function row(key: 'vibration' | 'sounds' | 'ambience' | 'reduce', label: string, def = false) {
    const value = p[key] ?? def
    return (
      <View style={[s.between, { minHeight: 48 }]}>
        <T bold style={s.grow}>
          {label}
        </T>
        <Switch
          accessibilityLabel={label}
          value={value}
          trackColor={{ true: p.accent }}
          onValueChange={(next) => {
            if (key === 'vibration') feel.enable(next)
            feel.toggle(next)
            update({ ...j, prefs: { ...p, [key]: next } })
          }}
        />
      </View>
    )
  }
  return (
    <>
      <H>Make it feel like you</H>
      <Box>
        {row('vibration', 'Vibration', true)}
        {row('sounds', 'Sounds', true)}
        {row('ambience', 'Background sounds')}
        {!Object.keys(effects).length && (
          <Small>No sound pack installed. Your recordings still play.</Small>
        )}
      </Box>
      <Consent setting />
      <Box>
        {row('reduce', 'Reduce motion')}
        <Small>When off, LittleDays follows your phone’s motion preference.</Small>
      </Box>
      <Box>
        <H size={21}>About</H>
        <Small>LittleDays · {Constants.expoConfig?.version ?? '2.1.0'}</Small>
        <Button
          kind="link"
          label="Weather data by Open-Meteo.com"
          on={() => Linking.openURL('https://open-meteo.com/')}
        />
      </Box>
    </>
  )
}
