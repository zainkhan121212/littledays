/**
 * The month as a painting. Day 1 starts as a pencil sketch of the chosen
 * picture; every kept day paints one piece in the chosen style. After a save
 * the new piece is painted in brush strokes. Missed days stay sketched. On the
 * last day a light sweeps across it (and a Surprise picture is revealed).
 * Tap a piece to open its day, or to add a memory to a day you missed.
 */
import { useEffect, useMemo, useState } from 'react'
import { Pressable, View, type GestureResponderEvent } from 'react-native'
import { useImage } from '@shopify/react-native-skia'
import { useSharedValue, withDelay, withSequence, withTiming, Easing } from 'react-native-reanimated'
import { T, useApp } from '../ui'
import { countDays, pad, pretty, type Journal } from '../journal'
import { paintSource } from '../store'
import { useDesign } from '../design/base'
import { AFTER_PRESS_MS } from './timing'
import { feel } from '../feel/haptics'
import { pieceOrder, STYLES, type Look } from './look'
import { ARTS, artSource } from './arts'
import { Painting, pieceAt, reachOf, seedsFor } from './paint'

type Pic = Extract<Look, { kind: 'picture' }>

/** The picture a month paints: the chosen one, or for Surprise the month's favourite photo. */
export function pictureOf(j: Journal, m: string, look: Pic): number | string {
  if (look.source === 'photo' && look.photo) return paintSource(look.photo.file)
  if (look.source === 'surprise') {
    const best = j.entries
      .filter((e) => e.date.startsWith(m) && e.media.some((x) => x.kind === 'photo'))
      .sort((a, b) => Number(!!b.fav) - Number(!!a.fav) || b.date.localeCompare(a.date))[0]
    if (best) return paintSource(best.media.find((x) => x.kind === 'photo')!.file)
    const k = [...m].reduce((a, c) => a + c.charCodeAt(0), 0) % ARTS.length
    return artSource(ARTS[k].id)
  }
  return artSource(look.art)
}

export function MonthPicture({
  m,
  today,
  look,
  kept,
  grow,
  finale,
  open,
}: {
  m: string
  today: string
  look: Pic
  kept: Set<number>
  grow?: string
  finale?: boolean
  open: (date: string, ev: GestureResponderEvent) => void
}) {
  const { j } = useApp(),
    { reduced } = useDesign(),
    [W, setW] = useState(0),
    H = Math.round(W * 1.25),
    n = countDays(m),
    done = today >= m + '-' + pad(n),
    surprise = look.source === 'surprise',
    image = useImage(pictureOf(j, m, look)),
    order = useMemo(() => pieceOrder(m), [m]),
    seeds = useMemo(() => (W ? seedsFor(m, W, H, n) : []), [m, W, H, n]),
    growDay = grow?.startsWith(m) && kept.has(+grow.slice(-2)) ? +grow.slice(-2) : 0,
    fresh = growDay && !reduced ? order[growDay - 1] : -1,
    painted = useMemo(() => {
      const p = Array.from({ length: 31 }, () => 0)
      kept.forEach((d) => d <= n && (p[order[d - 1]] = 1))
      return p
    }, [kept, order, n])
  const prog = useSharedValue(fresh >= 0 ? 0 : 1),
    sheen = useSharedValue(-1),
    hidden = useSharedValue(surprise && (!done || (finale && !reduced)) ? 1 : 0)
  useEffect(() => {
    if (fresh < 0) return
    prog.value = withDelay(700, withTiming(1, { duration: 2600, easing: Easing.inOut(Easing.quad) }))
    const t = setTimeout(() => feel.tick(), 3300)
    return () => clearTimeout(t)
  }, [fresh])
  useEffect(() => {
    if (!finale || reduced) return
    const wait = AFTER_PRESS_MS + (surprise ? 2600 : 700)
    if (surprise) hidden.value = withDelay(AFTER_PRESS_MS + 500, withTiming(0, { duration: 2200, easing: Easing.inOut(Easing.cubic) }))
    sheen.value = withSequence(withDelay(wait, withTiming(1, { duration: 1800, easing: Easing.inOut(Easing.quad) })), withTiming(-1, { duration: 0 }))
  }, [finale])

  function tap(ev: GestureResponderEvent) {
    if (!seeds.length) return
    const i = pieceAt(ev.nativeEvent.locationX, ev.nativeEvent.locationY, seeds),
      d = order.indexOf(i) + 1
    if (d < 1 || d > n) return
    const date = m + '-' + pad(d)
    if (date > today) return
    open(date, ev)
  }

  const style = STYLES.find((x) => x.id === look.style)?.title ?? ''
  return (
    <View style={{ borderRadius: 28, backgroundColor: '#f6efe2', padding: 12, paddingBottom: 14, gap: 10 }}>
      <View
        onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))}
        style={{ borderRadius: 16, overflow: 'hidden', height: H || 300, backgroundColor: '#efe6d6' }}
        accessibilityLabel={`${pretty(m)} painting, ${kept.size} of ${n} days painted. Tap a piece to open its day.`}
      >
        {W > 0 && (
          <Pressable onPress={tap} accessible={false}>
            <Painting
              image={image}
              width={W}
              height={H}
              style={look.style}
              seeds={seeds}
              painted={painted}
              reach={reachOf(W, H, n)}
              fresh={fresh}
              prog={prog}
              sheen={sheen}
              hidden={hidden}
            />
          </Pressable>
        )}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingHorizontal: 4 }}>
        <T serif size={20} color="#3a2a1c">
          {pretty(m).split(' ')[0]}
        </T>
        <T bold size={13} color="#6b5440">
          {done
            ? kept.size === n
              ? 'Every day painted'
              : `${kept.size} of ${n} days painted`
            : `${kept.size} of ${n} days · ${style}`}
        </T>
      </View>
    </View>
  )
}
