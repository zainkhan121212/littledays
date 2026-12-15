/**
 * Draws one page of a book from the shared page model (src/templates.ts).
 * The PDF draws the same boxes as HTML in printHtml (src/layout.ts), so the
 * cover, reader, studio preview and PDF match.
 */
import React, { useMemo, useState } from 'react'
import { View, Image, Text, useWindowDimensions, type ViewStyle, type ImageStyle } from 'react-native'
import { landscape, photo } from '../assets'
import { source } from '../store'
import { Flower } from '../ui'
import { slot } from '../journal'
import { type Box, PAGE, drawPage, fontFaces } from '../templates'
import type { Edition } from '../layout'

type Img = Extract<Box, { t: 'img' }>
const shape = (r: number | 'oval' | 'arch' | undefined, w: number, h: number, k: number): ViewStyle =>
  r === 'oval'
    ? { borderRadius: Math.max(w, h) / 2 }
    : r === 'arch'
      ? { borderTopLeftRadius: 60 * k, borderTopRightRadius: 60 * k, borderBottomLeftRadius: 3 * k, borderBottomRightRadius: 3 * k }
      : r
        ? { borderRadius: r * k }
        : {}

export function BookPage({
  issue,
  index = 0,
  width,
  safe = false,
  palette,
}: {
  issue: Edition
  index?: number
  /** Width in points. Defaults to the available width. */
  width?: number
  /** Show the print safe area (6 mm inside the trim). */
  safe?: boolean
  palette?: string
}) {
  const screen = useWindowDimensions().width,
    [measured, measure] = useState(0)
  const w = width || measured || Math.min(screen - 48, 520),
    k = w / PAGE.w
  const page = issue.book.pages[Math.min(index, issue.book.pages.length - 1)] || issue.book.pages[0]
  const boxes = useMemo(() => drawPage(issue.book, page), [issue, page])
  return (
    <View
      onLayout={width ? undefined : (e) => measure(e.nativeEvent.layout.width)}
      style={{ width: width || '100%', alignItems: 'center' }}
    >
      <View
        accessible
        accessibilityLabel={page.kind === 'cover' ? 'Cover: ' + issue.title : 'Page ' + index}
        style={{ width: w, height: PAGE.h * k, overflow: 'hidden', backgroundColor: issue.book.r.paper }}
      >
        {boxes.map((b, i) => (
          <Draw key={i} b={b} k={k} issue={issue} palette={palette} />
        ))}
        {safe && (
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: 6 * k,
              top: 6 * k,
              width: (PAGE.w - 12) * k,
              height: (PAGE.h - 12) * k,
              borderWidth: 1,
              borderStyle: 'dashed',
              borderColor: '#e0457b',
            }}
          />
        )}
      </View>
    </View>
  )
}

function Draw({ b, k, issue, palette }: { b: Box; k: number; issue: Edition; palette?: string }) {
  const base: ViewStyle = {
    position: 'absolute',
    left: b.x * k,
    top: b.y * k,
    width: b.w * k,
    height: b.h * k,
    opacity: b.op,
    transform: b.rot ? [{ rotate: b.rot + 'deg' }] : undefined,
  }
  switch (b.t) {
    case 'rect':
      return (
        <View
          pointerEvents="none"
          style={{
            ...base,
            backgroundColor: b.fill,
            borderWidth: b.stroke ? Math.max(0.5, (b.sw || 0.3) * k) : 0,
            borderColor: b.stroke,
            borderStyle: b.dash ? 'dashed' : 'solid',
            boxShadow: b.shadow ? '0 ' + 0.6 * k + 'px ' + 1.8 * k + 'px #00000047' : undefined,
            ...shape(b.r, b.w * k, b.h * k, k),
          }}
        />
      )
    case 'rules': {
      // Fine cloth textures are drawn only in the PDF; ruled lines are drawn here too.
      if (b.gap < 3) return null
      const n = Math.floor((b.vertical ? b.w : b.h) / b.gap)
      return (
        <View pointerEvents="none" style={base}>
          {Array.from({ length: n }, (_, i) => (
            <View
              key={i}
              style={{
                position: 'absolute',
                backgroundColor: b.color,
                ...(b.vertical
                  ? { left: (i + 1) * b.gap * k - 1, top: 0, bottom: 0, width: Math.max(0.5, 0.25 * k) }
                  : { top: (i + 1) * b.gap * k - 1, left: 0, right: 0, height: Math.max(0.5, 0.25 * k) }),
              }}
            />
          ))}
        </View>
      )
    }
    case 'garden':
      return <Garden style={{ ...base, ...shape(b.r, b.w * k, b.h * k, k) }} days={issue.coverDays} w={b.w * k} h={b.h * k} palette={palette} />
    case 'img':
      return <Photo b={b} k={k} issue={issue} base={base} palette={palette} />
    case 'text': {
      const f = fontFaces[b.font],
        // Phone fonts can run a little wider than the PDF's. A short box (a title)
        // shrinks its text to fit rather than wrapping and cutting the last line.
        room = Math.floor(b.h / (b.size * b.lh) + 0.01),
        title = room >= 1 && room <= 3
      return (
        <View
          pointerEvents="none"
          style={{
            ...base,
            overflow: 'hidden',
            justifyContent: b.valign === 'middle' ? 'center' : b.valign === 'bottom' ? 'flex-end' : 'flex-start',
          }}
        >
          <Text
            allowFontScaling={false}
            numberOfLines={title ? room : undefined}
            adjustsFontSizeToFit={title}
            minimumFontScale={0.6}
            style={{
              fontFamily: f.native,
              fontSize: b.size * k,
              lineHeight: b.size * b.lh * k,
              color: b.color,
              textAlign: b.align,
              textTransform: b.upper ? 'uppercase' : 'none',
              letterSpacing: b.ls ? b.ls * k : 0,
              writingDirection: 'auto',
            }}
          >
            {b.text}
          </Text>
        </View>
      )
    }
  }
}

function Garden({ style, days, w, h, palette }: { style: ViewStyle; days: string[]; w: number; h: number; palette?: string }) {
  const size = Math.min(w * 0.096, h * 0.212) * 1.2
  return (
    <View pointerEvents="none" style={{ ...style, overflow: 'hidden', backgroundColor: '#d1ede9' }}>
      <Image source={landscape} resizeMode="stretch" style={{ width: '100%', height: '100%' }} />
      {size >= 6 &&
        days.map((d) => {
          const day = Number(d.slice(-2)),
            { x, y } = slot(day)
          return (
            <View
              key={d}
              style={{ position: 'absolute', left: (x * w) / 100 - size / 2, top: (y * h) / 100 - size * 0.49 }}
            >
              <Flower size={size} day={day} palette={palette} />
            </View>
          )
        })}
    </View>
  )
}

/** A photo with object-fit and a focal point, computed like CSS object-position. */
function Photo({ b, k, issue, base, palette }: { b: Img; k: number; issue: Edition; base: ViewStyle; palette?: string }) {
  const [natural, setNatural] = useState<{ w: number; h: number }>(),
    [failed, fail] = useState(false)
  const file =
    b.src === 'upload'
      ? issue.d.coverPhoto?.file
      : photo(issue.items.find((e) => e.id === b.src))?.file
  const cw = b.w * k,
    ch = b.h * k,
    round = shape(b.r, cw, ch, k)
  if (!file || failed) {
    if (b.src === 'upload' || b.src === issue.cover?.id)
      // A cover photo that is gone falls back to the garden, with a visible note.
      return (
        <View style={base}>
          <Garden style={{ width: cw, height: ch, ...round }} days={issue.coverDays} w={cw} h={ch} palette={palette} />
          <Text style={{ position: 'absolute', bottom: 4, left: 4, right: 4, textAlign: 'center', fontSize: Math.max(9, 2.6 * k), fontFamily: 'Bold', color: '#173e34', backgroundColor: '#ffffffd0', borderRadius: 6 }}>
            Cover photo unavailable · showing the garden
          </Text>
        </View>
      )
    return (
      <View style={{ ...base, ...round, borderWidth: 1, borderStyle: 'dashed', borderColor: '#8a8a8a', backgroundColor: '#f4f4f0', alignItems: 'center', justifyContent: 'center', padding: 4 }}>
        <Text style={{ fontSize: Math.max(8, 2.8 * k), color: '#555', textAlign: 'center', fontFamily: 'Body' }}>{b.alt}</Text>
      </View>
    )
  }
  let img: ImageStyle = { width: '100%', height: '100%' }
  if (natural) {
    const zoom = b.zoom || 1,
      scale = (b.fit === 'cover' ? Math.max(cw / natural.w, ch / natural.h) : Math.min(cw / natural.w, ch / natural.h)) * zoom,
      dw = natural.w * scale,
      dh = natural.h * scale
    img = { position: 'absolute', width: dw, height: dh, left: (cw - dw) * (b.fx ?? 0.5), top: (ch - dh) * (b.fy ?? 0.5) }
  }
  return (
    <View style={{ ...base, ...round, overflow: 'hidden', backgroundColor: b.bg }}>
      <Image
        source={source(file)}
        resizeMode={natural ? 'stretch' : b.fit}
        onLoad={(e) => {
          const s = e.nativeEvent.source
          if (s?.width && s?.height) setNatural({ w: s.width, h: s.height })
        }}
        onError={() => fail(true)}
        style={img}
      />
    </View>
  )
}
