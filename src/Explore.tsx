import { DayField, TimeField } from './design/Pickers'
import { Squish as Pressable } from './design/base'
import { quantity } from './journal'
import React, { useState } from 'react'
import { View, Linking } from 'react-native'
import {
  Mail,
  Shuffle,
  Columns2,
  Heart,
  Folder,
  MapPin,
  ChartNoAxesColumn,
  Search,
  Send,
  Plus,
  CalendarDays,
} from 'lucide-react-native'
import {
  T,
  H,
  Small,
  Button,
  Row,
  Box,
  Chip,
  Choices,
  Field,
  s,
  useApp,
  Picture,
  run,
  confirm,
  message,
  Results,
  useColor,
} from './ui'
import { Atlas } from './Atlas'
import { MediaList, pick } from './Media'
import { useDiscard } from './compose'
import { toast } from './design/Toast'
import { allow } from './device'
import {
  fresh,
  id,
  valid,
  save,
  pretty,
  visible,
  toggle,
  moods,
  colors,
  tokens,
  type Media,
  type Memory,
  type Filter,
  month,
  dates,
  plus,
  at,
  pad,
  available,
  validTime,
  unique,
  matches,
  countDays,
} from './journal'
export function Explore() {
  const { j, today, now, go } = useApp(),
    items = visible(j, today),
    letters = available(j, items),
    due = letters.filter((l) => !l.replies.length && l.due <= now)
  const [index, set] = useState(-1)
  const look: [string, Memory[]][] = [
    ['On this day', items.filter((e) => e.date < today && e.date.slice(4) === today.slice(4))],
    ['Last week', items.filter((e) => e.date === plus(today, -7))],
    ['One month ago', items.filter((e) => e.date === plus(today, 0, -1))],
    [
      'In past years',
      items.filter(
        (e) => e.date.slice(0, 4) < today.slice(0, 4) && e.date.slice(4) !== today.slice(4),
      ),
    ],
    ['Past favourites', items.filter((e) => e.fav && e.date < today)],
  ]
  if (at(today).getDay() === 4)
    look.unshift(['Throwback Thursday', items.filter((e) => e.date <= plus(today, -7)).slice(-3)])
  return (
    <>
      <H size={35}>Look back</H>
      {due.map((l) => {
        const e = items.find((x) => x.id === l.source)
        return (
          <Box key={l.id}>
            {e && <Picture e={e} height={165} />}
            <H size={23}>A letter from {pretty(l.written, true)}</H>
            <Small>A question for your future self</Small>
            <Button
              icon={Mail}
              label="Open my letter"
              on={() => go('Open a letter', { key: l.id })}
            />
          </Box>
        )
      })}
      {items.length ? (
        <>
          <View style={s.row}>
            <Button
              flex
              kind="soft"
              label="Surprise me"
              icon={Shuffle}
              on={() =>
                set(
                  (index + 1 + Math.floor(Math.random() * Math.max(items.length - 1, 1))) %
                    items.length,
                )
              }
            />
            <Button
              flex
              kind="soft"
              label="Then & now"
              icon={Columns2}
              on={() => go('Then and now')}
            />
          </View>
          {items[index] && <Rediscover e={items[index]} />}
        </>
      ) : (
        <Small>As you keep days, old favourites and little coincidences will appear here.</Small>
      )}
      <View>
        {[
          ['Search', Search],
          ['Time capsules', Mail],
          ['Collections', Folder],
          ['Places', MapPin],
          ['Mood history', ChartNoAxesColumn],
        ].map(([label, Icon]) => (
          <Row
            key={String(label)}
            label={String(label)}
            icon={Icon as typeof Search}
            on={() => go(String(label))}
          />
        ))}
      </View>
      {look
        .filter(([, arr]) => arr.length)
        .map(([label, arr]) => (
          <View key={label} style={{ gap: 8 }}>
            <H size={23}>{label}</H>
            <Results
              items={arr.slice(-3).reverse()}
              on={(e) => go('Then and now', { key: e.id })}
            />
          </View>
        ))}
    </>
  )
}
function Rediscover({ e }: { e: Memory }) {
  const { j, go, update, today, open } = useApp()
  return (
    <Box>
      <Picture e={e} height={160} />
      <H size={22}>{pretty(e.date)}</H>
      <T>{e.text}</T>
      <View style={s.wrap}>
        <Chip label="Open" on={() => open(e)} />
        <Chip label="Follow up" on={() => go('Add a memory', { key: e.id })} />
        <Chip
          label="Snooze a week"
          on={() => update(save(j, { ...e, snooze: plus(today, 7) }, today))}
        />
        <Chip label="Hide" on={() => update(save(j, { ...e, hidden: true }, today))} />
      </View>
    </Box>
  )
}
export function Compare() {
  const { j, today, r, go } = useApp(),
    items = visible(j, today)
  const [first, set] = useState(r.key || items[0]?.id),
    [second, set2] = useState(items.at(-1)?.id),
    [choose, ask] = useState(0)
  const e = items.find((x) => x.id === first),
    b = items.find((x) => x.id === second)
  return (
    <>
      {e && <Rediscover e={e} />}
      {b && b !== e && <Rediscover e={b} />}
      <View style={s.wrap}>
        <Chip label="Choose first" on={() => ask(1)} />
        <Chip label="Choose second" on={() => ask(2)} />
      </View>
      {!!choose && (
        <Results
          items={items}
          on={(x) => {
            ;(choose === 1 ? set : set2)(x.id)
            ask(0)
          }}
        />
      )}
    </>
  )
}
export function Letters() {
  const { j, today, now, go, update } = useApp()
  const data = available(j, visible(j, today)).sort((a, b) => a.due.localeCompare(b.due))
  return (
    <>
      <Button label="Write a letter" icon={Send} on={() => go('Write a letter')} />
      {!data.length && (
        <Small>
          Leave a question for a different day. Letters open here even with notifications off.
        </Small>
      )}
      {data.map((l) => (
        <Box key={l.id}>
          <H size={21}>
            {l.replies.length
              ? 'Answered'
              : l.due <= now
                ? 'Ready to open'
                : 'Sealed until ' + pretty(l.due.slice(0, 10))}
          </H>
          <Small>{'Written ' + pretty(l.written) + ' · ' + l.due.slice(11)}</Small>
          {l.due <= now && (
            <Button label="Read letter" on={() => go('Open a letter', { key: l.id })} />
          )}
          <View style={s.wrap}>
            {!l.replies.length && (
              <Chip
                label="Reschedule"
                on={() => go('Write a letter', { date: l.due, key: l.id })}
              />
            )}
            <Chip
              label="Delete"
              on={() =>
                confirm(
                  'Delete this letter and its replies?',
                  'Your diary entries will stay.',
                  () => update({ ...j, letters: j.letters.filter((x) => x !== l) }),
                  'Delete',
                )
              }
            />
          </View>
        </Box>
      ))}
    </>
  )
}
export function Write() {
  const { j, r, today, now, update, back, go } = useApp(),
    original = j.letters.find((l) => l.id === r.key)
  const [source, link] = useState(original?.source || (r.date ? '' : r.key) || ''),
    [date, set] = useState(r.date?.slice(0, 10) || plus(today, 0, 1)),
    [time, setTime] = useState(original?.due.slice(11) || '09:00'),
    [q, write] = useState(''),
    [show, choose] = useState(false),
    [busy, setBusy] = useState(false)
  const due = date + 'T' + time,
    items = visible(j, today),
    e = items.find((x) => x.id === source),
    ok = valid(date) && validTime(time) && due > now
  useDiscard(!!q && !busy)
  const options: [string, string][] = [
    ['Tomorrow', plus(today, 1)],
    ['A week', plus(today, 7)],
    ['One month', plus(today, 0, 1)],
    ['Six months', plus(today, 0, 6)],
    ['A year', plus(today, 0, 12)],
  ]
  if (valid(j.prefs.birthday)) {
    const d = today.slice(0, 4) + j.prefs.birthday.slice(4)
    if (valid(d)) options.push(['Birthday', d > today ? d : plus(d, 0, 12)])
  }
  async function seal() {
    setBusy(true)
    const letter = original
      ? { ...original, due }
      : { id: id(), due, question: q.trim(), source: e?.id, written: today, replies: [] }
    update({ ...j, letters: [...j.letters.filter((l) => l !== original), letter] })
    // Ask for notifications here, when it matters: the letter should say when it opens.
    let told = false
    try {
      told = j.id !== 'sample' && (await allow())
    } catch {}
    toast(
      (original ? 'Moved to ' : 'Sealed until ') + pretty(date),
      told
        ? 'We’ll send you a notification at ' + time + ' when it’s time to open it.'
        : 'Notifications are off, so it will wait for you in Time capsules.',
      'success',
    )
    back()
  }
  return (
    <>
      {original ? (
        <Small>
          {'Sealed on ' + pretty(original.written) + '. The words stay sealed; you can change when it opens.'}
        </Small>
      ) : (
        <>
          <H size={23}>{'A message for ' + pretty(date)}</H>
          <Small>
            It stays sealed until then. On that day we’ll send you a notification, and you can open
            it and write back.
          </Small>
          <Field multi label="What do you want to tell your future self?" value={q} set={write} />
        </>
      )}
      <H size={21}>Open it on</H>
      <View style={s.wrap}>
        {options.map(([name, d]) => (
          <Chip key={name} label={name} active={date === d} on={() => set(d)} />
        ))}
      </View>
      <DayField label="Open on" value={date} pick={set} min={today} />
      <TimeField label="At" value={time} set={setTime} />
      <Small>{ok ? pretty(date) + ' at ' + time + ' · phone time' : 'Choose a day and time that hasn’t come yet.'}</Small>
      {!original && (
        <>
          <Chip
            label={e ? 'With your memory from ' + pretty(e.date) + ' · change' : 'Add a memory to it (optional)'}
            on={() => choose(!show)}
          />
          {show && (
            <>
              {e && (
                <Chip
                  label="No memory, just the message"
                  on={() => {
                    link('')
                    choose(false)
                  }}
                />
              )}
              <Results
                items={items}
                on={(x) => {
                  link(x.id)
                  choose(false)
                }}
              />
            </>
          )}
        </>
      )}
      <Button
        label={busy ? 'Sealing…' : original ? 'Move the opening day' : 'Seal letter'}
        disabled={busy || !ok || (!original && !q.trim())}
        on={() => void seal()}
      />
      {original && <Button kind="link" label="See all letters" on={() => go('Time capsules')} />}
    </>
  )
}
export function ReadLetter() {
  const { j, r, today, now, go, update, root, open } = useApp(),
    items = visible(j, today),
    l = available(j, items).find((x) => x.id === r.key && x.due <= now)
  const [text, set] = useState(''),
    [media, attach] = useState<Media[]>([]),
    [diary, also] = useState(false)
  useDiscard(!!text || !!media.length)
  if (!l) return <Small>This letter is closed.</Small>
  const e = items.find((x) => x.id === l.source),
    patch = (v: Partial<typeof l>) => ({
      ...j,
      letters: j.letters.map((x) => (x === l ? { ...l, ...v } : x)),
    })
  return (
    <>
      {e && (
        <Pressable accessibilityLabel={'Open ' + pretty(e.date)} onPress={() => open(e)}>
          <Picture e={e} />
        </Pressable>
      )}
      <H size={22}>{pretty(l.written)}</H>
      <Box>
        <T serif size={23} selectable>
          {l.question}
        </T>
      </Box>
      {l.replies.map((reply) => (
        <Box key={reply.created}>
          <Small>{pretty(reply.date)}</Small>
          <T>{reply.text}</T>
          <MediaList e={{ ...fresh(reply.date), media: reply.media }} />
        </Box>
      ))}
      <Field multi label="What happened next?" value={text} set={set} />
      <MediaList e={{ ...fresh(today), media }} change={attach} />
      <View style={s.wrap}>
        <Chip label="Add photo" on={() => run(async () => attach([...media, ...(await pick())]))} />
        <Chip label="Save in diary too" active={diary} on={() => also(!diary)} />
      </View>
      <Button
        label="Save my reply"
        disabled={!text.trim() && !media.length}
        on={() => {
          const reply = { text, date: today, media, created: new Date().toISOString() },
            next = patch({ replies: [...l.replies, reply] })
          update(diary ? save(next, { ...fresh(today, text), media, parent: e?.id }, today) : next)
          set('')
          attach([])
          also(false)
        }}
      />
      {!l.replies.length && (
        <Button
          kind="soft"
          label="Ask me tomorrow"
          on={() => {
            update(patch({ due: plus(today, 1) + 'T09:00' }))
            root('Explore')
          }}
        />
      )}
      <Button
        kind="link"
        label="Hide this letter"
        on={() => {
          update(patch({ hidden: true }))
          root('Explore')
        }}
      />
    </>
  )
}
export function Find() {
  const { j, today, r } = useApp(),
    [f, set] = useState<Filter>(r.filter || {}),
    [more, show] = useState(!!r.filter),
    items = visible(j, today)
      .filter((e) => matches(e, f))
      .reverse()
  return (
    <>
      <Field
        label="Search your memories"
        placeholder="Words, names, songs or tags"
        value={f.words}
        set={(words) => set({ ...f, words })}
      />
      <View style={s.wrap}>
        <Chip label="Filters" active={more} on={() => show(!more)} />
        <Chip label="Favourites" active={f.fav} on={() => set({ ...f, fav: !f.fav })} />
        <Chip label="Clear" on={() => set({})} />
      </View>
      {more && (
        <Box>
          {(['person', 'place', 'tag'] as const).map((k) => (
            <Field
              key={k}
              label={
                {
                  person: 'Person',
                  place: 'Place',
                  tag: 'Tag',
                }[k]
              }
              value={f[k]}
              set={(v) => set({ ...f, [k]: v })}
            />
          ))}
          <DayField
            label="From"
            clear
            value={f.start || ''}
            max={f.end || today}
            pick={(start) => set({ ...f, start: start || undefined })}
          />
          <DayField
            label="To"
            clear
            value={f.end || ''}
            min={f.start || undefined}
            max={today}
            pick={(end) => set({ ...f, end: end || undefined })}
          />
          <Choices
            options={moods}
            value={f.mood}
            set={(x) => set({ ...f, mood: x === f.mood ? '' : x })}
          />
          <Choices
            options={['text', 'photo', 'video', 'voice']}
            value={f.media}
            set={(x) => set({ ...f, media: x === f.media ? '' : x })}
          />
        </Box>
      )}
      <Small>{quantity(items.length, 'memory', 'memories')} · hidden days stay out of search</Small>
      <Results items={items} />
    </>
  )
}
export function Collections() {
  const { j, today, go, update } = useApp(),
    [name, set] = useState(''),
    [key, select] = useState(''),
    items = visible(j, today)
  const validName = name.trim() && !j.groups.includes(name.trim())
  function change(n: string) {
    update({
      ...j,
      groups: key ? j.groups.flatMap((g) => (g === key ? (n ? [n] : []) : [g])) : [...j.groups, n],
      entries: j.entries.map((e) => ({
        ...e,
        groups: e.groups.flatMap((g) => (g === key ? (n ? [n] : []) : [g])),
      })),
    })
    select('')
    set('')
  }
  return (
    <>
      <Row label="Favourites" icon={Heart} on={() => go('Search', { filter: { fav: true } })} />
      <View style={s.wrap}>
        {j.groups.map((g) => (
          <Chip
            key={g}
            label={g}
            active={key === g}
            on={() => {
              set(key === g ? '' : g)
              select(key === g ? '' : g)
            }}
          />
        ))}
      </View>
      <Field label={key ? 'Rename collection' : 'New collection'} value={name} set={set} />
      <Button
        label={key ? 'Rename' : 'Create'}
        disabled={!validName}
        on={() => change(name.trim())}
      />
      {!!key && (
        <>
          <Button
            kind="danger"
            label="Remove collection"
            on={() =>
              confirm(
                'Remove collection?',
                'Every memory will remain in your journal.',
                () => change(''),
                'Remove',
              )
            }
          />
          <H size={22}>{key}</H>
          <Results items={items.filter((e) => e.groups.includes(key))} />
          <Small>Select collections in Edit memory → Details.</Small>
        </>
      )}
    </>
  )
}
export function Places() {
  const { j, today, go } = useApp(),
    items = visible(j, today).filter((e) => e.place),
    places = unique(items.map((e) => e.place!))
  return (
    <>
      <H>Where you’ve been</H>
      <Small>
        Only places you added appear here. Opening a map sends the selected coordinates to
        OpenStreetMap.
      </Small>
      <Atlas items={items} />
      {places.length ? (
        places.map((p) => {
          const arr = items.filter((e) => e.place === p),
            e = arr.find((e) => e.lat !== undefined)
          return (
            <Box key={p}>
              <Row
                icon={MapPin}
                label={p}
                hint={quantity(arr.length, 'memory', 'memories')}
                on={() => go('Search', { filter: { place: p } })}
              />
              {e && (
                <Button
                  label="Open map"
                  kind="soft"
                  on={() =>
                    Linking.openURL(
                      'https://www.openstreetmap.org/?mlat=' +
                        e.lat +
                        '&mlon=' +
                        e.lng +
                        '#map=14/' +
                        e.lat +
                        '/' +
                        e.lng,
                    )
                  }
                />
              )}
            </Box>
          )
        })
      ) : (
        <Small>Add a place in a memory’s details.</Small>
      )}
    </>
  )
}
export function Moods() {
  const { j, today, m, go, open } = useApp(),
    [range, set] = useState('Month'),
    items = visible(j, today).filter((e) => e.mood),
    year = m.slice(0, 4)
  const c = useColor(),
    group = items.filter((e) =>
      range === 'Month' ? e.date.startsWith(m) : e.date >= plus(today, -6) && e.date <= today,
    )
  return (
    <>
      <Choices options={['Week', 'Month']} value={range} set={set} />
      <H size={22}>{range === 'Month' ? pretty(m) : 'Last seven days'}</H>
      <Small>
        Each logged mood counts once. The last logged mood of a day sets its colour below. Blank
        days have no rating.
      </Small>
      {moods.map((v, i) => {
        const arr = group.filter((e) => e.mood === v)
        return (
          <Pressable
            key={v}
            accessibilityLabel={'Search ' + v}
            onPress={() =>
              go('Search', {
                filter: {
                  mood: v,
                  start: range === 'Month' ? m + '-01' : plus(today, -6),
                  end: range === 'Month' ? m + '-' + countDays(m) : today,
                },
              })
            }
            style={[s.row, { minHeight: 36 }]}
          >
            <T style={{ width: 72 }}>{v}</T>
            <View style={[s.grow, { height: 14, borderRadius: 9, backgroundColor: c.tile }]}>
              <View
                style={{
                  width: ((arr.length / Math.max(1, group.length)) * 100 + '%') as any,
                  backgroundColor: colors[i],
                  height: 14,
                  borderRadius: 9,
                }}
              />
            </View>
            <T>{arr.length}</T>
          </Pressable>
        )
      })}
      <H size={24}>{year} in pixels</H>
      {Array.from({ length: 12 }, (_, i) => {
        const prefix = year + '-' + pad(i + 1)
        return (
          <View key={i} style={{ gap: 4 }}>
            <Small>{pretty(prefix, true)}</Small>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
              {Array.from({ length: countDays(prefix) }, (_, k) => {
                const date = prefix + '-' + pad(k + 1),
                  e = items.filter((x) => x.date === date).at(-1)
                return (
                  <Pressable
                    accessibilityLabel={date + ' ' + (e?.mood || 'Unlogged')}
                    key={date}
                    onPress={() => e && open(e)}
                    style={{
                      width: 48,
                      height: 48,
                      borderRadius: 4,
                      backgroundColor: e ? colors[moods.indexOf(e.mood!)] : c.tile,
                    }}
                  />
                )
              })}
            </View>
          </View>
        )
      })}
    </>
  )
}
