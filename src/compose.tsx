import { DayHeading, WeatherLine, Gallery } from './design/DayCards'
import { FadeInList, Glass, Squish } from './design/base'
import { Song } from './scene/WeatherUI'
import { Coordinates, WeatherRow } from './scene/WeatherUI'
import { useSky } from './scene/Scene'
import React, { useState, useEffect, useRef } from 'react'
import { View, Linking, type TextInputInstance } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated'
import { Dictate, type DictateControl } from './Dictate'
import { extrasSummary, type Selection } from './capture'
import {
  Check,
  ChevronDown,
  CloudSun,
  ArrowUp,
  ArrowDown,
  Trash2,
  Heart,
  PenLine,
  BookOpen,
  CalendarDays,
  RotateCcw,
} from 'lucide-react-native'
import { DayField } from './design/Pickers'
import { Dates, MoodRow, Expand } from './design/ComposeTools'
import { feel } from './feel/haptics'
import { sound } from './feel/sound'
import {
  T,
  H,
  Small,
  Button,
  Tool,
  Row,
  Box,
  Chip,
  Choices,
  Field,
  s,
  useApp,
  useColor,
  Picture,
  run,
  confirm,
  message,
  type Control,
} from './ui'
import { MediaList, pick, Capture, Sound } from './Media'
import {
  fresh,
  id,
  valid,
  save,
  remove,
  pretty,
  cover,
  visible,
  toggle,
  moods,
  colors,
  move,
  duplicate,
  tokens,
  type Media,
  type Memory,
  month,
  dates,
} from './journal'
import { purge } from './store'
import { DaySheet } from './design/DaySheet'
const prompts = [
  'What did the photo miss?',
  'Who made your day better?',
  'What did someone say that you want to keep?',
  'What would you ask yourself next month?',
]
export function useDiscard(dirty: boolean, busy = false) {
  const { guard, back } = useApp()
  useEffect(() => {
    guard(
      busy
        ? () => message('Stop recording first')
        : dirty
          ? () =>
              confirm(
                'Discard changes?',
                'Your saved journal will stay as it was.',
                () => {
                  guard()
                  back()
                },
                'Discard',
              )
          : undefined,
    )
    return () => guard()
  }, [dirty, busy, back])
}
export function Composer() {
  const a = useApp(),
    { j, r, today, update, go, guard } = a,
    orig = r.entry
  const [e, set] = useState(() => orig || { ...fresh(r.date || today), parent: r.key }),
    [details, show] = useState(false),
    [prompt, ask] = useState(0),
    [tags, tag] = useState(e.tags.join(', ')),
    [busy, record] = useState(false),
    [dictating, listen] = useState(false),
    [extras, showExtras] = useState(false)
  const patch = (v: Partial<Memory>) => set((old) => ({ ...old, ...v }))
  const { moment } = useSky()
  const input = useRef<TextInputInstance>(null),
    selection = useRef<Selection | undefined>(undefined),
    dictation = useRef<DictateControl | undefined>(undefined)
  const empty = !e.text.trim() && !e.media.length,
    badDate = !valid(e.date) || e.date > today
  const can = !empty && !badDate && !busy && !dictating
  const why = busy
    ? 'Finish recording first.'
    : dictating
      ? 'Stop dictation to save.'
      : empty
        ? 'Add a photo, a voice note or a few words.'
        : badDate
          ? 'Choose today or an earlier day.'
          : ''
  const saveLabel = orig ? 'Save changes' : 'Save memory'
  const lock = useRef(false)
  useDiscard(
    !!(
      e.text ||
      e.media.length ||
      tags ||
      e.mood ||
      e.song ||
      e.songArtist ||
      e.weather ||
      details ||
      e.place ||
      e.person ||
      e.title ||
      e.groups.length ||
      e.sticker
    ),
    busy,
  )
  // The one submit handler for every Save button on this screen.
  function commit() {
    if (lock.current || !can) return
    const newDay = !j.entries.some((x) => x.date === e.date)
    try {
      update(
        save(
          j,
          {
            ...e,
            dayPhase: e.dayPhase ?? moment.phase,
            needsWeather:
              !!(j.prefs.localWeather && !e.weather && !e.weatherKind && j.id !== 'sample') ||
              undefined,
            tags: tokens(tags),
          },
          today,
        ),
      )
    } catch {
      return
    }
    lock.current = true
    guard()
    setTimeout(() => {
      // A brand-new day grows a flower; another moment on the same day is a softer "kept".
      if (newDay) {
        feel.bloom()
        sound.bloom()
      } else {
        feel.confirm()
        sound.save()
      }
    }, 75)
    if (orig) {
      a.setM(month(e.date))
      a.root('Home')
      a.go('Memories', { date: e.date })
    } else {
      a.setM(month(e.date))
      // A saved memory goes straight to the month it grows, so the person sees it change.
      a.root('Garden', { key: e.id, newDay, date: e.date })
    }
  }
  return (
    <>
      <SaveBar label={saveLabel} can={can} why={why} date={e.date} commit={commit} />
      <Dates
        date={e.date}
        pick={(date) =>
          patch({
            date,
            ...(date !== e.date && e.weatherSource === 'auto'
              ? {
                  weather: undefined,
                  weatherKind: undefined,
                  weatherSource: undefined,
                  tempC: undefined,
                  isDay: undefined,
                  weatherPlace: undefined,
                }
              : {}),
          })
        }
      />
      {badDate && <Small>Choose today or an earlier day.</Small>}
      <Capture
        add={(files) => set((x) => ({ ...x, media: [...x.media, ...files] }))}
        recording={record}
        before={() => dictation.current?.halt()}
      />
      <MediaList e={e} change={(media) => patch({ media })} />
      <Field
        hideLabel
        label={prompts[prompt] || 'A few words'}
        placeholder={prompts[prompt] || 'A photo or a line is enough.'}
        value={e.text}
        set={(text) => patch({ text })}
        multi
        inputRef={input}
        onSelectionChange={(v) => {
          selection.current = v
        }}
      />
      <Dictate
        text={e.text}
        setText={(text) => patch({ text })}
        selection={selection}
        input={input}
        blocked={busy}
        listening={listen}
        control={dictation}
      />
      <View style={s.wrap}>
        <Chip label="Another question" on={() => ask((prompt + 1) % 4)} />
        {prompt >= 0 && <Chip label="Skip" on={() => ask(-1)} />}
      </View>
      <MoodRow value={e.mood} pick={(mood) => patch({ mood })} />
      <Extras
        open={extras}
        toggle={() => showExtras(!extras)}
        summary={extrasSummary(e, !!(j.prefs.localWeather && j.id !== 'sample'))}
      />
      <Expand open={extras}>
        <WeatherRow e={e} patch={patch} />
      </Expand>
      <Button
        kind="soft"
        label={details ? 'Fewer details' : 'More details'}
        on={() => show(!details)}
      />
      <Expand open={details}>
        <Box>
          <Field label="Title" value={e.title} set={(title) => patch({ title })} />
          <Field label="People" value={e.person} set={(person) => patch({ person })} />
          <Field label="Tags · separate with commas" value={tags} set={tag} />
          <Field
            label="Place"
            value={e.place}
            set={(place) => patch({ place, lat: undefined, lng: undefined })}
          />
          <Coordinates e={e} patch={patch} />
          <T bold>Collections</T>
          <View style={s.wrap}>
            {j.groups.map((g) => (
              <Chip
                key={g}
                label={g}
                active={e.groups.includes(g)}
                on={() => patch({ groups: toggle(e.groups, g) })}
              />
            ))}
          </View>
          <T bold>Sticker</T>
          <Choices
            options={['None', '🌼', '🌙', '🍊', '☕', '🌱']}
            value={e.sticker}
            set={(v) => patch({ sticker: v === 'None' ? '' : v })}
          />
        </Box>
      </Expand>
      {!!why && <Small>{why}</Small>}
      <Button label={saveLabel} disabled={!can} icon={Check} on={commit} />
    </>
  )
}
/**
 * Save stays reachable: this bar sits at the top of the composer and, once the page scrolls,
 * follows the scroll offset so it remains pinned under the header (also above the keyboard).
 */
function SaveBar({
  label,
  can,
  why,
  date,
  commit,
}: {
  label: string
  can: boolean
  why: string
  date: string
  commit: () => void
}) {
  const { y } = useSky(),
    c = useColor(),
    top = useSharedValue(0)
  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: Math.max(0, (y ? y.value : 0) - top.value) }],
  }))
  return (
    <Animated.View
      onLayout={(ev) => {
        top.value = ev.nativeEvent.layout.y
      }}
      style={[style, { zIndex: 20, elevation: 8 }]}
    >
      <Glass radius={30} tint={c.dark ? '#183528f5' : '#fffdf1f5'}>
        <View
          style={[
            s.between,
            {
              paddingLeft: 16,
              paddingRight: 5,
              paddingVertical: 5,
              borderRadius: 30,
              backgroundColor: c.dark ? '#183528' : '#fffdf1',
            },
          ]}
        >
          <View style={s.grow} accessibilityLiveRegion="polite">
            <Small>{why || 'Ready to keep · ' + pretty(date, true)}</Small>
          </View>
          <Button label={label} disabled={!can} icon={Check} on={commit} />
        </View>
      </Glass>
    </Animated.View>
  )
}
/** Compact summary of the optional weather and song; opens the full controls. */
function Extras({ open, toggle, summary }: { open: boolean; toggle: () => void; summary: string }) {
  const c = useColor()
  return (
    <Squish
      accessibilityLabel={'Weather and song: ' + summary}
      accessibilityHint={open ? 'Hides weather and song' : 'Shows weather and song'}
      accessibilityState={{ expanded: open }}
      onPress={toggle}
    >
      <Glass radius={24}>
        <View style={[s.row, { paddingHorizontal: 16, minHeight: 56 }]}>
          <CloudSun size={21} color={c.ink} strokeWidth={1.7} />
          <View style={[s.grow, { paddingVertical: 8 }]}>
            <T bold size={15}>
              Weather & song
            </T>
            <Small>{summary}</Small>
          </View>
          <ChevronDown
            size={20}
            color={c.ink}
            style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}
          />
        </View>
      </Glass>
    </Squish>
  )
}
export function Day() {
  const a = useApp(),
    { j, r, update, go, today } = a,
    d = r.date || today,
    items = j.entries.filter((e) => e.date === d)
  const [undo, set] = useState<{ before: typeof j; after: typeof j }>()
  const [options, openOptions] = useState(false),
    [left, leave] = useState(false)
  useEffect(() => {
    // After deleting the whole day, return to the calendar, where Undo waits.
    if (left && !items.length) a.back()
  }, [left, items.length])
  useEffect(() => {
    if (!undo) return
    const timer = setTimeout(() => set(undefined), 9000)
    return () => clearTimeout(timer)
  }, [undo])
  return (
    <>
      <DayHeading date={d} e={items[0]}>
        <Small>
          {items.length} {items.length === 1 ? 'moment' : 'moments'} ·{' '}
          {j.sensitive.includes(d) ? 'Kept out of recaps' : 'Personal journal'}
        </Small>
      </DayHeading>
      {options && (
        <DaySheet
          date={d}
          close={() => {
            openOptions(false)
            leave(true)
          }}
        />
      )}
      {undo && undo.after === j && (
        <Button
          icon={RotateCcw}
          label="Undo deletion"
          on={() => {
            update(undo.before)
            set(undefined)
          }}
        />
      )}
      {items.map((e, index) => {
        const patch = (v: Partial<Memory>) => {
          set(undefined)
          update(save(j, { ...e, ...v }, today))
        }
        return (
          <View key={e.id} style={s.stack}>
            {index > 0 && <WeatherLine e={e} />}
            {e.media.some((m) => m.kind === 'photo') && (
              <FadeInList index={index * 4}>
                <Gallery e={e} />
              </FadeInList>
            )}
            {e.media.some((m) => m.kind !== 'photo') && (
              <FadeInList index={index * 4 + 1}>
                <MediaList e={{ ...e, media: e.media.filter((m) => m.kind !== 'photo') }} />
              </FadeInList>
            )}
            {!!(e.text || e.title) && (
              <FadeInList index={index * 4 + 2}>
                <Glass>
                  <View style={{ padding: 19, gap: 5 }}>
                    {!!e.title && <H>{e.title}</H>}
                    {!!e.text && (
                      <T
                        selectable
                        size={21}
                        style={{
                          fontFamily: 'Kalam',
                          lineHeight: 32,
                          writingDirection: 'auto',
                          textAlign: 'auto',
                        }}
                      >
                        {e.text}
                      </T>
                    )}
                  </View>
                </Glass>
              </FadeInList>
            )}
            {!!(e.song || e.songTitle) && (
              <FadeInList index={index * 4 + 3}>
                <Song e={e} />
              </FadeInList>
            )}
            <Box>
              <View style={s.between}>
                <Small>
                  {new Date(e.created).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}{' '}
                  {e.sticker}
                </Small>
                <View style={s.row}>
                  <Tool
                    icon={Heart}
                    label="Favourite"
                    active={e.fav}
                    on={() => patch({ fav: !e.fav })}
                  />
                  <Tool icon={PenLine} label="Edit" on={() => go('Edit memory', { entry: e })} />
                  <Tool
                    icon={Trash2}
                    label="Delete"
                    on={() =>
                      confirm(
                        'Delete this memory?',
                        'Its linked letters will also be removed. You can undo immediately.',
                        () => {
                          const next = remove(j, e.id)
                          set({ before: j, after: next })
                          update(next)
                        },
                        'Delete',
                      )
                    }
                  />
                </View>
              </View>
              <View style={s.wrap}>
                {[e.mood, e.person, e.place, ...e.tags.map((t) => '#' + t), ...e.groups]
                  .filter(Boolean)
                  .map((v, i) => (
                    <Glass key={i} radius={28}>
                      <T size={14} bold style={{ paddingHorizontal: 12, paddingVertical: 7 }}>
                        {v}
                      </T>
                    </Glass>
                  ))}
              </View>
              {e.parent && j.entries.some((x) => x.id === e.parent) && (
                <Button
                  kind="link"
                  label="Read original"
                  on={() => a.open(j.entries.find((x) => x.id === e.parent)!)}
                />
              )}
              {j.entries
                .filter((x) => x.parent === e.id)
                .map((x) => (
                  <Row key={x.id} label={'Follow-up · ' + pretty(x.date)} on={() => a.open(x)} />
                ))}
              <View style={s.wrap}>
                <Chip
                  label="Daily cover"
                  active={cover(j, d)?.id === e.id}
                  on={() => {
                    set(undefined)
                    update({ ...j, covers: { ...j.covers, [d]: e.id } })
                  }}
                />
                <Chip
                  label="Hide from recaps"
                  active={e.hidden}
                  on={() => patch({ hidden: !e.hidden })}
                />
                <Chip label="Write a letter" on={() => go('Write a letter', { key: e.id })} />
                <Chip label="Follow up" on={() => go('Add a memory', { key: e.id })} />
              </View>
            </Box>
          </View>
        )
      })}
      <Button label="Add another moment" on={() => go('Add a memory', { date: d })} />
      <Button
        kind="soft"
        label={j.sensitive.includes(d) ? 'Allow this day in recaps' : 'Hide this day from recaps'}
        on={() => {
          set(undefined)
          update({ ...j, sensitive: toggle(j.sensitive, d) })
        }}
      />
      {!!items.length && d <= today && !j.sensitive.includes(d) && (
        <Button
          kind="link"
          icon={Trash2}
          label="Delete all moments for this day"
          on={() => openOptions(true)}
        />
      )}
    </>
  )
}
export const filesToEntries = (files: Media[], today: string) =>
  files.map((f) => {
    const d = f.taken?.slice(0, 10) || ''
    return { ...fresh(d <= today ? d : ''), media: [f] }
  })
export function startImport(a: Control) {
  return run(async () => {
    const files = await pick(12)
    if (files.length) a.go('Photo import', { list: filesToEntries(files, a.today) })
  })
}
export function Importer() {
  const a = useApp(),
    { j, update, r, today } = a
  const [list, set] = useState(r.list || []),
    [preview, review] = useState(false),
    [allowed, allow] = useState<string[]>([]),
    [busy, record] = useState(false)
  useDiscard(!!list.length, busy)
  const bad = list.some((e) => e.date && (!valid(e.date) || e.date > today))
  const dup = (e: Memory, i: number) =>
    duplicate({ ...j, drafts: [...j.drafts, ...list.slice(0, i)] }, e)
  const blocked = bad || busy || list.some((e, i) => dup(e, i) && !allowed.includes(e.id))
  function keep() {
    let next = j
    for (const e of list)
      next = e.date
        ? save(next, e, today)
        : { ...next, drafts: [...next.drafts.filter((x) => x.id !== e.id), e] }
    try {
      update(next)
    } catch {
      return
    }
    a.guard()
    a.mode(j.id)
    const first = list.find((e) => e.date)
    if (first) {
      a.setM(month(first.date))
      a.root('Garden', {
        key: first.id,
        date: first.date,
        newDay: !j.entries.some((e) => e.date === first.date),
      })
      sound.bloom()
      feel.bloom()
    } else a.root('Books')
  }
  return (
    <>
      <H>{preview ? 'Little moments' : 'Choose up to 12 photos'}</H>
      <Small>
        {preview
          ? 'Your draft book · ' + list.length + (list.length === 1 ? ' page' : ' pages')
          : 'Check each date. Leave it blank to keep the photo in Books without adding a flower.'}
      </Small>
      {preview && (
        <>
          <MeadowPreview list={list} />
          {list.length > 2 && <Button label="Add to my journal" on={keep} disabled={blocked} />}
        </>
      )}
      {list.map((e, i) => {
        const patch = (v: Partial<Memory>) =>
          set((old) => old.map((x) => (x.id === e.id ? { ...x, ...v } : x)))
        return (
          <Box key={e.id}>
            <Picture e={e} height={preview ? 258 : 140} contain={preview} />
            {preview ? (
              <>
                <H size={22}>{pretty(e.date)}</H>
                <T>{e.text}</T>
                {e.media
                  .filter((m) => m.kind === 'voice')
                  .map((m) => (
                    <Sound key={m.file} media={m} />
                  ))}
              </>
            ) : (
              <>
                <View style={s.between}>
                  <T bold>Photo {i + 1}</T>
                  <View style={s.row}>
                    <Tool
                      icon={ArrowUp}
                      label="Earlier"
                      disabled={!i}
                      on={() => set(move(list, i, -1))}
                    />
                    <Tool
                      icon={ArrowDown}
                      label="Later"
                      disabled={i === list.length - 1}
                      on={() => set(move(list, i, 1))}
                    />
                    <Tool
                      icon={Trash2}
                      label="Remove"
                      on={() => set(list.filter((x) => x !== e))}
                    />
                  </View>
                </View>
                <DayField
                  label={'Photo ' + (i + 1) + ' date'}
                  value={e.date}
                  max={today}
                  today={today}
                  pick={(date) => patch({ date })}
                />
                <View style={s.wrap}>
                  <Chip label="Today" on={() => patch({ date: today })} />
                  <Chip label="Skip date" on={() => patch({ date: '' })} />
                </View>
                <Field label="Caption" value={e.text} set={(text) => patch({ text })} />
                {e.media.length === 1 ? (
                  <Capture
                    voiceOnly
                    add={(files) => patch({ media: [e.media[0], ...files] })}
                    recording={record}
                  />
                ) : (
                  <MediaList
                    e={{ ...e, media: e.media.slice(1) }}
                    change={(v) => patch({ media: [e.media[0], ...v] })}
                  />
                )}
                {dup(e, i) && (
                  <Chip
                    label="Duplicate · keep both"
                    active={allowed.includes(e.id)}
                    on={() => allow(toggle(allowed, e.id))}
                  />
                )}
              </>
            )}
          </Box>
        )
      })}
      {!preview && list.length < 12 && (
        <Button
          label="Choose photos"
          kind="soft"
          on={() =>
            run(async () => {
              const files = await pick(12 - list.length)
              set([...list, ...filesToEntries(files, today)])
            })
          }
        />
      )}
      {bad && <Small>Correct future or invalid dates, or skip them.</Small>}
      {!!list.length && (
        <Button
          label={preview ? 'Add to my journal' : 'Preview book'}
          disabled={blocked}
          on={() => (preview ? keep() : review(true))}
        />
      )}
      {preview && <Button label="Review photos" kind="soft" on={() => review(false)} />}
    </>
  )
}
function MeadowPreview({ list }: { list: Memory[] }) {
  return (
    <Box style={{ backgroundColor: '#173e34' }}>
      <T serif size={34} color="white">
        My photo book
      </T>
      <Picture e={list[0]} height={180} />
    </Box>
  )
}
