/**
 * Customise this month: choose how the month grows — a living theme, or a
 * picture that is painted one piece per kept day. Changing later keeps every
 * kept day; only the look changes.
 */
import { useState } from 'react'
import { View } from 'react-native'
import { Brush, Leaf, Check, Crown } from 'lucide-react-native'
import { T, H, Small, Button, s, useApp, useColor } from '../ui'
import { Squish, Glass } from '../design/base'
import { pretty, month as monthOf } from '../journal'
import { THEMES, lookOf, setLook, type Look, type ThemeId } from './look'
import { PicturePicker } from './PicturePicker'
import { toast } from '../design/Toast'
import { feel } from '../feel/haptics'
import { usePro } from '../usePro'

export function Customise() {
  const { j, m, update, back, r, today, go } = useApp(),
    { can } = usePro(),
    c = useColor(),
    target = r.date ? monthOf(r.date) : m,
    name = pretty(target).split(' ')[0],
    current = lookOf(j, target),
    [kind, setKind] = useState<Look['kind']>(current.kind),
    [theme, setTheme] = useState<ThemeId>(current.kind === 'theme' ? current.theme : 'garden'),
    [picture, setPicture] = useState<Extract<Look, { kind: 'picture' }>>(
      current.kind === 'picture' ? current : { kind: 'picture', source: 'builtin', art: 'spring_orchard', style: 'watercolor' },
    )
  const ready = kind === 'theme' || picture.source !== 'photo' || !!picture.photo
  // A month keeps the kind of look it already has, even if Pro ends.
  const had = (k: Look['kind'], t?: ThemeId) => current.kind === k && (k === 'picture' || (current.kind === 'theme' && current.theme === t)),
    open = (k: Look['kind'], t?: ThemeId) => had(k, t) || can(k === 'picture' ? 'look:picture' : 'theme:' + t),
    locked = !open(kind, theme)
  const keep = () => {
    update(setLook(j, target, kind === 'theme' ? { kind: 'theme', theme } : picture))
    feel.confirm()
    const how = { garden: 'as a flower garden', vine: 'as a climbing vine', tulips: 'as a tulip field', fireflies: 'with fireflies' }
    toast(`${name} will grow ${kind === 'theme' ? how[theme] : 'as a painting'}.`)
    back()
  }
  return (
    <View style={{ gap: 14 }}>
      <H size={31}>How should {name} grow?</H>
      <Small>
        Paint a picture, one piece for every day you keep, or pick a living theme. You can change it any
        time. Your kept days always stay.
      </Small>
      <View style={[s.row, { gap: 10 }]}>
        {(
          [
            ['picture', 'A picture', Brush],
            ['theme', 'A theme', Leaf],
          ] as const
        ).map(([k, label, Icon]) => (
          <Squish
            key={k}
            accessibilityRole="radio"
            accessibilityState={{ selected: kind === k }}
            accessibilityLabel={label}
            feedback="tick"
            onPress={() => setKind(k)}
            style={{ flex: 1 }}
          >
            <Glass radius={22}>
              <View
                style={[
                  s.center,
                  {
                    gap: 6,
                    paddingVertical: 16,
                    borderRadius: 22,
                    borderWidth: 2,
                    borderColor: kind === k ? c.action : 'transparent',
                  },
                ]}
              >
                <Icon size={24} color={c.ink} />
                <T bold size={15}>
                  {label}
                </T>
                {k === 'picture' && !open('picture') && <ProTag />}
              </View>
            </Glass>
          </Squish>
        ))}
      </View>
      {kind === 'theme' ? (
        <View style={{ gap: 10 }}>
          {THEMES.map((t) => (
            <Squish
              key={t.id}
              accessibilityRole="radio"
              accessibilityState={{ selected: theme === t.id }}
              accessibilityLabel={t.title + '. ' + t.line}
              feedback="tick"
              onPress={() => setTheme(t.id)}
            >
              <Glass radius={22}>
                <View
                  style={[
                    s.row,
                    {
                      gap: 12,
                      padding: 10,
                      borderRadius: 22,
                      borderWidth: 2,
                      borderColor: theme === t.id ? c.action : 'transparent',
                    },
                  ]}
                >
                  <ThemePreview id={t.id} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <T serif size={20}>
                      {t.title}
                    </T>
                    <T size={14} muted>
                      {t.line}
                    </T>
                  </View>
                  {!open('theme', t.id) && <ProTag />}
                  {theme === t.id && <Check size={20} color={c.action} />}
                </View>
              </Glass>
            </Squish>
          ))}
        </View>
      ) : (
        <PicturePicker value={picture} set={setPicture} month={target} today={today} />
      )}
      {locked ? (
        <>
          <Button icon={Crown} label="Unlock with LittleDays Pro" on={() => go('Pro')} />
          <Small>You can look at every option. Pro lets you keep it for {name}.</Small>
        </>
      ) : (
        <Button label={`Use for ${name}`} on={keep} disabled={!ready} />
      )}
    </View>
  )
}

import { Image } from 'react-native'
const previews: Record<ThemeId, number> = {
  garden: require('../../assets/month/theme_garden.webp'),
  vine: require('../../assets/month/theme_vine.webp'),
  tulips: require('../../assets/month/theme_tulips.webp'),
  fireflies: require('../../assets/month/theme_fireflies.webp'),
}
function ThemePreview({ id }: { id: ThemeId }) {
  return (
    <Image
      source={previews[id]}
      accessibilityIgnoresInvertColors
      style={{ width: 84, height: 104, borderRadius: 16, backgroundColor: '#13231d33' }}
    />
  )
}

function ProTag() {
  const c = useColor()
  return (
    <View style={[s.row, { gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, backgroundColor: c.dark ? '#ffdd9426' : '#97591a1a' }]}>
      <Crown size={13} color={c.dark ? '#ffdd94' : '#97591a'} />
      <T size={12} bold color={c.dark ? '#ffdd94' : '#97591a'}>
        Pro
      </T>
    </View>
  )
}
