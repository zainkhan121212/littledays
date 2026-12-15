/**
 * The book studio: template gallery, cover, type & colour, pages and preview.
 * Every change edits a draft. Undo, Redo, Reset design and Cancel work on the
 * draft; one Apply commits it to this period only (never the yearly book or
 * the journal's own preferences). The draft is kept per journal + period, so a
 * free person can preview a Pro look, upgrade, and come back to it.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react'
import { View, ScrollView, PanResponder, Image, Text, useWindowDimensions } from 'react-native'
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Crown,
  Minus,
  Plus,
  Redo2,
  RotateCcw,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react-native'
import { T, H, Small, Button, Tool, Box, Chip, Field, s, useApp, Picture, run, confirm, useColor } from '../ui'
import { Squish as Pressable } from './base'
import { pretty, visible, ordered, move, toggle, type Design, type DesignOverrides } from '../journal'
import { layout } from '../layout'
import { photo } from '../assets'
import { get, put, source } from '../store'
import { pick } from '../Media'
import { pressBook } from './Pressing'
import { useMembership } from '../membership'
import { BookPage } from './BookPage'
import {
  templates,
  templateById,
  templateTier,
  withTemplate,
  fontFaces,
  fontKeys,
  paints,
  papers,
  accents,
  cropOf,
  coverChoice,
  isTemplate,
  type FontKey,
  type TemplateId,
} from '../templates'
import { allowed, blocked, entitlementsOf, featuresOf, PRO } from '../access'
import { loadPrintFonts } from '../fonts'

const TOOLS = ['Templates', 'Cover', 'Type & colour', 'Pages', 'Preview'] as const
type ToolName = (typeof TOOLS)[number]
const names: Record<string, string> = {
  template: 'template',
  font: 'font',
  'crop:focus': 'focal point',
  'crop:zoom': 'cover zoom',
  'layout:size': 'text sizes',
  'layout:spacing': 'spacing',
  'layout:align': 'alignment',
}
const label = (f: string) => names[f] || names[f.split(':')[0]] || f
const same = (a: unknown, b: unknown) => JSON.stringify(a ?? {}) === JSON.stringify(b ?? {})
/** Drop empty values so a saved design stays small and comparable. */
function tidy(d: Design): Design {
  const out = JSON.parse(JSON.stringify(d)) as Design
  if (out.overrides && !Object.keys(out.overrides).length) delete out.overrides
  if (out.coverCrop && !Object.keys(out.coverCrop).length) delete out.coverCrop
  return out
}
export const draftKey = (journal: string, period: string) => 'book-draft/' + journal + '/' + period

export function BookStudio() {
  const { j, today, r, update, back, guard, go } = useApp(),
    key = r.key!,
    c = useColor(),
    screen = useWindowDimensions().width
  const saved = j.designs[key] || {},
    store = draftKey(j.id, key)
  const [hist, setHist] = useState(() => {
    let start = saved
    try {
      const kept = get(store)
      if (kept) start = JSON.parse(kept)
    } catch {}
    return { past: [] as Design[], now: start, future: [] as Design[], resumed: !same(start, saved) }
  })
  const d = hist.now,
    tag = useRef(''),
    dirty = !same(tidy(d), tidy(saved))
  const [tool, pickTool] = useState<ToolName>(() => {
    const t = get('book-tool') as ToolName
    return TOOLS.includes(t) ? t : 'Templates'
  })
  const [view, setView] = useState(0),
    [safe, setSafe] = useState(false),
    [choosing, choose] = useState(false)
  const member = useMembership(),
    // The fictional sample journal opens every template so it can be tried freely.
    ents = j.id === 'sample' ? [PRO] : entitlementsOf(member),
    locked = blocked(d, saved, ents)
  const patch = (v: Design, coalesce = '') =>
    setHist((h) => {
      const next = { ...h.now, ...v }
      const merge = coalesce && tag.current === coalesce
      tag.current = coalesce
      return { past: merge ? h.past : [...h.past, h.now].slice(-60), now: next, future: [], resumed: h.resumed }
    })
  const over = (o: DesignOverrides) => patch({ overrides: { ...d.overrides, ...o } })
  const crop = (v: Partial<NonNullable<Design['coverCrop']>>, coalesce = '') =>
    patch({ coverCrop: { ...d.coverCrop, ...v } }, coalesce)
  const undo = () =>
    setHist((h) => (h.past.length ? { ...h, past: h.past.slice(0, -1), now: h.past[h.past.length - 1], future: [h.now, ...h.future] } : h))
  const redo = () =>
    setHist((h) => (h.future.length ? { ...h, past: [...h.past, h.now], now: h.future[0], future: h.future.slice(1) } : h))
  useEffect(() => {
    // Keep the draft per journal + period until it is applied or discarded.
    try {
      put(store, dirty ? JSON.stringify(d) : '')
    } catch {}
  }, [d])
  useEffect(() => put('book-tool', tool), [tool])
  useEffect(() => void loadPrintFonts(), [])
  const leave = () => {
    put(store, '')
    guard()
    back()
  }
  const cancel = () =>
    dirty ? confirm('Discard this design?', 'Your saved book stays exactly as it was.', leave, 'Discard') : leave()
  useEffect(() => {
    guard(dirty ? cancel : undefined)
    return () => guard()
  }, [dirty])

  const issue = useMemo(() => layout({ ...j, designs: { ...j.designs, [key]: d } }, key, today), [j, d, key, today])
  const pages = issue.book.pages.length,
    at = Math.min(view, pages - 1)
  const all = ordered(visible(j, today).filter((e) => e.date.startsWith(key)), d.order)
  const included = all.filter((e) => !d.omit?.includes(e.id))
  const current = isTemplate(d.template) ? d.template : 'classic'
  const big = Math.min(Math.round(screen * 0.72), 300)

  function apply(thenProof = false) {
    if (locked.length) return
    update({ ...j, designs: { ...j.designs, [key]: tidy(d) } })
    put(store, '')
    put('page/' + j.id + key, '0')
    if (key.length === 7) pressBook(key)
    guard()
    if (thenProof) go('Print edition', { key }, true)
    else back()
  }
  function stripLocked() {
    const had = new Set(featuresOf(saved)),
      bad = (f: string) => !had.has(f) && !allowed(f, ents)
    let next: Design = { ...d, overrides: { ...d.overrides }, coverCrop: { ...d.coverCrop } }
    if (bad('template:' + current)) next = { ...next, template: saved.template, v: saved.v }
    const o = next.overrides!
    if (o.title && bad('font:' + o.title)) delete o.title
    if (o.body && bad('font:' + o.body)) delete o.body
    if (bad('layout:size')) delete o.titleScale, delete o.bodyScale
    if (bad('layout:spacing')) delete o.spacing
    if (bad('layout:align')) delete o.align
    const cc = next.coverCrop!
    if (bad('crop:focus')) delete cc.x, delete cc.y
    if (bad('crop:zoom')) delete cc.zoom
    patch(tidy(next))
  }
  async function upload() {
    if (choosing) return
    choose(true)
    await run(async () => {
      try {
        // Copied into LittleDays' own storage by pick(); the original is never changed.
        const [coverPhoto] = await pick(1, false, false, false)
        if (coverPhoto)
          patch({ coverPhoto, cover: undefined, coverIndex: undefined, garden: undefined, coverCrop: { title: d.coverCrop?.title } })
      } finally {
        choose(false)
      }
    })
  }
  const pro = (feature: string) => !allowed(feature, ents)

  return (
    <>
      {hist.resumed && (
        <Small>Continuing your unsaved design. Cancel to go back to the saved book.</Small>
      )}
      <View style={{ alignItems: 'center', gap: 8 }}>
        <View style={{ boxShadow: '0 6px 16px #0a231530', borderRadius: 4, overflow: 'hidden' }}>
          <BookPage issue={issue} index={at} width={big} safe={safe} palette={j.prefs.palette} />
        </View>
        <View style={[s.between, { width: big }]}>
          <Tool label="Previous page" icon={ChevronLeft} disabled={!at} on={() => setView(at - 1)} />
          <T bold size={13}>
            {at ? 'Page ' + at + ' of ' + (pages - 1) : 'Cover'} · {issue.book.r.tpl.name}
          </T>
          <Tool label="Next page" icon={ChevronRight} disabled={at >= pages - 1} on={() => setView(at + 1)} />
        </View>
        {issue.coverMissing && (
          <Small>The cover memory is hidden or excluded, so the garden shows instead.</Small>
        )}
      </View>
      <View style={[s.row, { justifyContent: 'center' }]}>
        <Tool label="Undo" icon={Undo2} disabled={!hist.past.length} on={undo} />
        <Tool label="Redo" icon={Redo2} disabled={!hist.future.length} on={redo} />
        <Tool
          label="Reset design"
          icon={RotateCcw}
          disabled={!d.overrides && !d.coverCrop}
          on={() => patch({ overrides: undefined, coverCrop: undefined })}
        />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {TOOLS.map((t) => (
          <Chip
            key={t}
            label={t}
            active={tool === t}
            on={() => {
              pickTool(t)
              if (t === 'Cover' || t === 'Templates') setView(0)
            }}
          />
        ))}
      </ScrollView>

      {tool === 'Templates' && (
        <View style={[s.wrap, { gap: 12, justifyContent: 'space-between' }]}>
          {templates.map((t) => (
            <Thumb key={t.id} id={t.id} active={current === t.id} locked={pro('template:' + t.id)} d={d} pick={() => patch(withTemplate(d, t.id, d.style || j.prefs.style))} width={(Math.min(screen, 560) - 60) / 2} />
          ))}
        </View>
      )}

      {tool === 'Cover' && (
        <>
          <View style={[s.row, { gap: 8 }]}>
            {(
              [
                ['garden', 'Garden'],
                ['entry', 'From this book'],
                ['upload', d.coverPhoto ? 'Replace photo' : 'Upload photo'],
              ] as const
            ).map(([k, name]) => (
              <Pressable
                key={k}
                accessibilityRole="button"
                accessibilityLabel={name}
                accessibilityState={{ selected: coverChoice(d) === k }}
                onPress={() => {
                  if (k === 'garden') patch({ cover: undefined, coverPhoto: undefined, coverIndex: undefined, garden: true })
                  else if (k === 'upload') void upload()
                  else {
                    const first = included.find((e) => photo(e))
                    if (first) patch({ cover: first.id, coverIndex: 0, coverPhoto: undefined, garden: undefined, coverCrop: { title: d.coverCrop?.title } })
                  }
                }}
                style={{
                  flex: 1,
                  minHeight: 92,
                  borderRadius: 18,
                  padding: 10,
                  gap: 6,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderWidth: 2,
                  borderColor: coverChoice(d) === k ? c.action : c.line,
                  backgroundColor: c.tile,
                }}
              >
                <T bold size={14} style={{ textAlign: 'center' }}>
                  {name}
                </T>
                <Small>{k === 'garden' ? 'Grown from your days' : k === 'entry' ? 'A photo inside' : 'From your gallery'}</Small>
              </Pressable>
            ))}
          </View>
          <Small>
            {choosing
              ? 'Choosing a cover…'
              : 'An uploaded cover is copied into LittleDays and stays with this book. It never adds a day, a streak or a flower.'}
          </Small>
          {d.coverPhoto && <Button kind="link" label="Remove cover photo" on={() => patch({ coverPhoto: undefined, coverCrop: undefined })} />}
          {coverChoice(d) === 'entry' && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
              {included.flatMap((e) =>
                e.media
                  .filter((m) => m.kind === 'photo')
                  .map((m, i) => (
                    <Pressable
                      key={e.id + i}
                      accessibilityLabel={'Use cover from ' + pretty(e.date) + (i ? ', photo ' + (i + 1) : '')}
                      accessibilityState={{ selected: d.cover === e.id && (d.coverIndex || 0) === i }}
                      onPress={() => patch({ cover: e.id, coverIndex: i, coverPhoto: undefined, garden: undefined, coverCrop: { title: d.coverCrop?.title } })}
                      style={{ width: 84, padding: 3, borderRadius: 18, borderWidth: 2, borderColor: d.cover === e.id && (d.coverIndex || 0) === i ? c.action : 'transparent' }}
                    >
                      <Image source={source(m.file)} style={{ width: 74, height: 74, borderRadius: 14 }} />
                      <Small>{pretty(e.date, true)}</Small>
                    </Pressable>
                  )),
              )}
            </ScrollView>
          )}
          {issue.book.hero !== 'meadow' && (
            <Adjust d={d} issue={issue} crop={crop} pro={pro} />
          )}
          <T bold>Title position</T>
          <View style={s.wrap}>
            {(['auto', 'top', 'middle', 'bottom'] as const).map((p) => (
              <Chip key={p} label={p === 'auto' ? 'Template' : p[0].toUpperCase() + p.slice(1)} active={cropOf(d.coverCrop).title === p} on={() => crop({ title: p })} />
            ))}
          </View>
          <Chip label={safe ? 'Hide print safe area' : 'Show print safe area'} active={safe} on={() => setSafe(!safe)} />
          <Field label="Book title" value={d.title} set={(title) => patch({ title }, 'title')} placeholder={pretty(key)} />
          <Field label="Dedication" value={d.note} set={(note) => patch({ note }, 'note')} />
        </>
      )}

      {tool === 'Type & colour' && (
        <TypeTool d={d} title={issue.title} current={current} pro={pro} patch={patch} over={over} prefStyle={j.prefs.style} />
      )}

      {tool === 'Pages' && (
        <>
          <Small>Changes here affect only {pretty(key)}. Your journal and other books stay as they are.</Small>
          {all.map((e, i) => {
            const omit = d.omit?.includes(e.id),
              order = (n: number) => patch({ order: move(all, i, n).map((x) => x.id) })
            return (
              <Box key={e.id}>
                <View style={s.row}>
                  <View style={{ width: 55 }}>
                    <Picture e={e} height={55} />
                  </View>
                  <View style={s.grow}>
                    <T bold>{pretty(e.date, true)}</T>
                    <T lines={2} size={13}>
                      {e.text}
                    </T>
                  </View>
                  <Tool icon={ArrowUp} label="Move up" disabled={!i} on={() => order(-1)} />
                  <Tool icon={ArrowDown} label="Move down" disabled={i === all.length - 1} on={() => order(1)} />
                </View>
                <View style={s.wrap}>
                  <Chip
                    label={omit ? 'Excluded' : 'Included'}
                    active={!omit}
                    on={() => patch({ omit: toggle(d.omit || [], e.id), cover: d.cover === e.id ? undefined : d.cover })}
                  />
                  {!omit && photo(e) && (
                    <Chip label="Cover" active={e.id === d.cover} on={() => patch({ cover: e.id, coverIndex: 0, coverPhoto: undefined, garden: undefined })} />
                  )}
                </View>
              </Box>
            )
          })}
          <Field label="Final reflection" value={d.end} set={(end) => patch({ end }, 'end')} multi />
        </>
      )}

      {tool === 'Preview' && (
        <>
          <Small>
            {pages} pages including the cover. A5 and A4 use the same pages; A4 is printed larger. The PDF is drawn
            from these same pages.
          </Small>
          <Chip label={safe ? 'Hide print safe area' : 'Show print safe area'} active={safe} on={() => setSafe(!safe)} />
          <Button kind="soft" label="Apply and open PDF proof" disabled={!!locked.length || choosing} on={() => apply(true)} />
        </>
      )}

      {locked.length > 0 && (
        <Box>
          <View style={[s.row, { gap: 8 }]}>
            <Crown size={18} color={c.ink} />
            <T bold>Pro look · preview only</T>
          </View>
          <Small>
            You can preview this on your own book. Applying the {Array.from(new Set(locked.map(label))).join(', ')} needs
            LittleDays Pro. Your saved book stays as it was, and this draft waits for you.
          </Small>
          <Button label="Unlock with LittleDays Pro" on={() => {
            put(store, JSON.stringify(d))
            go('Pro')
          }} />
          <Button kind="soft" label="Keep only free choices" on={stripLocked} />
        </Box>
      )}
      <Button label="Apply and read" disabled={!!locked.length || choosing} on={() => apply()} />
      <Button kind="link" label="Cancel" on={cancel} />
    </>
  )
}

function ProBadge() {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: '#1d1d1b', borderRadius: 9, paddingHorizontal: 7, paddingVertical: 2 }}>
      <Crown size={11} color="#ffd66b" />
      <Text style={{ color: '#ffd66b', fontFamily: 'Bold', fontSize: 11 }}>Pro</Text>
    </View>
  )
}

function Thumb({ id, d, active, locked, pick, width }: { id: TemplateId; d: Design; active: boolean; locked: boolean; pick: () => void; width: number }) {
  const { j, r, today } = useApp(),
    c = useColor(),
    key = r.key!
  const t = templateById[id]
  const issue = useMemo(
    () => layout({ ...j, designs: { ...j.designs, [key]: withTemplate(d, id, d.style || j.prefs.style) } }, key, today),
    // Only content changes matter for the thumbnails, not the current template.
    [j, key, today, d.title, d.note, d.order, d.omit, d.cover, d.coverPhoto, d.coverIndex, d.garden, d.style],
  )
  const half = (width - 6) / 2
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t.name + (locked ? ', Pro, preview' : templateTier(id) === 'free' ? ', free' : '')}
      accessibilityState={{ selected: active }}
      onPress={pick}
      style={{ width, gap: 6, padding: 6, borderRadius: 14, borderWidth: 2, borderColor: active ? c.action : 'transparent' }}
    >
      <View style={{ flexDirection: 'row', gap: 6 }}>
        <BookPage issue={issue} index={0} width={half} palette={j.prefs.palette} />
        <BookPage issue={issue} index={1} width={half} palette={j.prefs.palette} />
      </View>
      <View style={[s.row, { justifyContent: 'space-between' }]}>
        <T bold size={14} style={{ flexShrink: 1 }}>
          {t.name}
        </T>
        {locked ? <ProBadge /> : templateTier(id) === 'free' ? <Small>Free</Small> : null}
      </View>
      <T size={12} muted lines={2}>
        {t.blurb}
      </T>
    </Pressable>
  )
}

/** Cover crop: drag to move the focal point, pinch or buttons to zoom. */
function Adjust({
  d,
  issue,
  crop,
  pro,
}: {
  d: Design
  issue: ReturnType<typeof layout>
  crop: (v: Partial<NonNullable<Design['coverCrop']>>, coalesce?: string) => void
  pro: (f: string) => boolean
}) {
  const c = cropOf(d.coverCrop),
    [ratio, setRatio] = useState(4 / 3)
  const file = issue.book.hero === 'upload' ? d.coverPhoto?.file : photo(issue.items.find((e) => e.id === issue.book.hero))?.file
  const pad = useRef({ w: 1, h: 1, x: c.x, y: c.y, zoom: c.zoom, pinch: 0 })
  pad.current.x = c.x
  pad.current.y = c.y
  pad.current.zoom = c.zoom
  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (e) => {
          const p = pad.current
          p.pinch = 0
          crop({ x: Math.min(1, Math.max(0, e.nativeEvent.locationX / p.w)), y: Math.min(1, Math.max(0, e.nativeEvent.locationY / p.h)) }, 'drag')
        },
        onPanResponderMove: (e) => {
          const p = pad.current,
            t = e.nativeEvent.touches
          if (t.length === 2) {
            const dist = Math.hypot(t[0].pageX - t[1].pageX, t[0].pageY - t[1].pageY)
            if (p.pinch) crop({ zoom: Math.min(3, Math.max(1, p.zoom * (dist / p.pinch))) }, 'drag')
            p.pinch = dist
            return
          }
          crop({ x: Math.min(1, Math.max(0, e.nativeEvent.locationX / p.w)), y: Math.min(1, Math.max(0, e.nativeEvent.locationY / p.h)) }, 'drag')
        },
      }),
    [],
  )
  const focusLocked = pro('crop:focus')
  return (
    <Box>
      <View style={[s.row, { justifyContent: 'space-between' }]}>
        <T bold>Adjust the cover photo</T>
        {focusLocked && <ProBadge />}
      </View>
      <View style={s.wrap}>
        <Chip label="Fill the frame" active={c.fit === 'fill'} on={() => crop({ fit: 'fill' })} />
        <Chip label="Show whole photo" active={c.fit === 'fit'} on={() => crop({ fit: 'fit' })} />
      </View>
      {file && (
        <View
          onLayout={(e) => {
            pad.current.w = e.nativeEvent.layout.width
            pad.current.h = e.nativeEvent.layout.height
          }}
          {...responder.panHandlers}
          accessibilityLabel="Drag to choose the important part of the photo. Pinch to zoom."
          style={{ alignSelf: 'center', width: Math.round(Math.min(260, 220 * ratio)), aspectRatio: ratio, borderRadius: 12, overflow: 'hidden', backgroundColor: '#00000020' }}
        >
          <Image
            source={source(file)}
            resizeMode="stretch"
            onLoad={(e) => {
              const n = e.nativeEvent.source
              if (n?.width && n?.height) setRatio(n.width / n.height)
            }}
            style={{ width: '100%', height: '100%' }}
          />
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: `${c.x * 100}%`,
              top: `${c.y * 100}%`,
              width: 34,
              height: 34,
              marginLeft: -17,
              marginTop: -17,
              borderRadius: 17,
              borderWidth: 3,
              borderColor: 'white',
              boxShadow: '0 0 6px #000000aa',
            }}
          />
        </View>
      )}
      <Small>Drag to the face or the important part. It stays in view whatever the page shape.</Small>
      <View style={[s.row, { justifyContent: 'center' }]}>
        <Tool label="Zoom out" icon={ZoomOut} disabled={c.zoom <= 1} on={() => crop({ zoom: Math.max(1, +(c.zoom - 0.1).toFixed(2)) })} />
        <T bold>{Math.round(c.zoom * 100)}%</T>
        <Tool label="Zoom in" icon={ZoomIn} disabled={c.zoom >= 3} on={() => crop({ zoom: Math.min(3, +(c.zoom + 0.1).toFixed(2)) })} />
        <Button kind="link" label="Centre" on={() => crop({ x: 0.5, y: 0.5, zoom: 1 })} />
      </View>
    </Box>
  )
}

function TypeTool({
  d,
  title,
  current,
  pro,
  patch,
  over,
  prefStyle,
}: {
  d: Design
  title: string
  current: TemplateId
  pro: (f: string) => boolean
  patch: (v: Design, coalesce?: string) => void
  over: (o: DesignOverrides) => void
  prefStyle: string
}) {
  const c = useColor(),
    o = d.overrides || {},
    t = templateById[current]
  const [presets, setPresets] = useState<{ name: string; template?: string; overrides?: DesignOverrides; style?: string }[]>(() => {
    try {
      return JSON.parse(get('book-presets') || '[]')
    } catch {
      return []
    }
  })
  const sample = (font: FontKey, role: 'title' | 'body') => {
    const chosen = (role === 'title' ? o.title : o.body) || (current === 'classic' ? d.font || (d.style === 'Handwritten' ? 'Kalam' : 'Fraunces') : t[role])
    return (
      <Pressable
        key={role + font}
        accessibilityRole="button"
        accessibilityLabel={fontFaces[font].label + (pro('font:' + font) ? ', Pro' : '')}
        accessibilityState={{ selected: chosen === font }}
        onPress={() => over(role === 'title' ? { title: font } : { body: font })}
        style={{ minHeight: 56, borderRadius: 14, padding: 10, borderWidth: 2, borderColor: chosen === font ? c.action : c.line, backgroundColor: c.tile, gap: 2 }}
      >
        <View style={[s.row, { justifyContent: 'space-between' }]}>
          <Small>{fontFaces[font].label}</Small>
          {pro('font:' + font) && <ProBadge />}
        </View>
        <Text numberOfLines={1} style={{ fontFamily: fontFaces[font].native, fontSize: role === 'title' ? 24 : 16, color: c.ink }}>
          {role === 'title' ? title : 'The whole street smelled like rain.'}
        </Text>
      </Pressable>
    )
  }
  const step = (label: string, value: number, set: (v: number) => void, lo: number, hi: number) => (
    <View style={[s.row, { justifyContent: 'space-between' }]}>
      <T bold>{label}</T>
      <View style={s.row}>
        <Tool label={'Smaller ' + label.toLowerCase()} icon={Minus} disabled={value <= lo} on={() => set(+(value - 0.05).toFixed(2))} />
        <T bold>{Math.round(value * 100)}%</T>
        <Tool label={'Larger ' + label.toLowerCase()} icon={Plus} disabled={value >= hi} on={() => set(+(value + 0.05).toFixed(2))} />
      </View>
    </View>
  )
  return (
    <>
      {current === 'classic' && (
        <>
          <H size={21}>Colourway</H>
          <View style={s.wrap}>
            {Object.keys(paints).map((x) => (
              <Chip key={x} label={x} color={paints[x][0]} active={(d.style || prefStyle) === x} on={() => patch({ style: x })} />
            ))}
          </View>
        </>
      )}
      <H size={21}>Title type</H>
      <View style={{ gap: 8 }}>{fontKeys.map((f) => sample(f, 'title'))}</View>
      <H size={21}>Body type</H>
      <View style={{ gap: 8 }}>{(['Fraunces', 'Body', 'Kalam', 'FrauncesItalic', 'Mono'] as FontKey[]).map((f) => sample(f, 'body'))}</View>
      <View style={[s.row, { justifyContent: 'space-between' }]}>
        <H size={21}>Size and spacing</H>
        {pro('layout:size') && <ProBadge />}
      </View>
      {step('Title size', o.titleScale ?? 1, (v) => over({ titleScale: v }), 0.7, 1.4)}
      {step('Text size', o.bodyScale ?? 1, (v) => over({ bodyScale: v }), 0.8, 1.35)}
      <View style={s.wrap}>
        {(['tight', 'normal', 'airy'] as const).map((x) => (
          <Chip key={x} label={x[0].toUpperCase() + x.slice(1)} active={(o.spacing || 'normal') === x} on={() => over({ spacing: x })} />
        ))}
      </View>
      <View style={s.wrap}>
        {(['left', 'center', 'justify'] as const).map((x) => (
          <Chip key={x} label={x === 'center' ? 'Centred' : x[0].toUpperCase() + x.slice(1)} active={(o.align || t.align) === x} on={() => over({ align: x })} />
        ))}
      </View>
      <H size={21}>Paper</H>
      <View style={s.wrap}>
        <Chip label="Template" active={!o.paper} on={() => over({ paper: undefined })} />
        {papers.map((p) => (
          <Chip key={p} label={p === '#121316' ? 'Ink' : 'Paper'} color={p} active={o.paper === p} on={() => over({ paper: p })} />
        ))}
      </View>
      <H size={21}>Accent</H>
      <View style={s.wrap}>
        <Chip label="Template" active={!o.accent} on={() => over({ accent: undefined })} />
        {accents.map((p) => (
          <Chip key={p} label="Accent" color={p} active={o.accent === p} on={() => over({ accent: p })} />
        ))}
      </View>
      <View style={[s.row, { justifyContent: 'space-between' }]}>
        <H size={21}>Saved presets</H>
        {pro('presets') && <ProBadge />}
      </View>
      {pro('presets') ? (
        <Small>Save a look and reuse it on any book with LittleDays Pro.</Small>
      ) : (
        <>
          <View style={s.wrap}>
            {presets.map((p, i) => (
              <Chip key={i} label={p.name} on={() => patch({ v: 2, template: p.template, overrides: p.overrides, style: p.style ?? d.style })} />
            ))}
          </View>
          <Button
            kind="soft"
            label="Save this look as a preset"
            on={() => {
              const next = [...presets, { name: t.name + ' ' + (presets.length + 1), template: d.template, overrides: d.overrides, style: d.style }].slice(-12)
              put('book-presets', JSON.stringify(next))
              setPresets(next)
            }}
          />
        </>
      )}
    </>
  )
}
