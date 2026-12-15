import { DayField } from './design/Pickers'
import { TrialPanel, testing } from './Trials'
import React, { useEffect, useState } from 'react'
import { View, Image, Share } from 'react-native'
import {
  H,
  Small,
  T,
  Button,
  Chip,
  Box,
  Field,
  Choices,
  Row,
  Results,
  useApp,
  confirm,
  run,
  message,
  s,
  Meadow,
} from './ui'
import { api, base, configured, token } from './cloud'
import { blob64, jpeg } from './output'
import { type Memory, visible, dates, month, pretty, plus, valid, id } from './journal'
import { photo } from './assets'
import { get, put } from './store'
function Access() {
  const { j, go } = useApp()
  return (
    <Box>
      <H size={22}>Private by default</H>
      <T>
        {j.id === 'sample'
          ? 'The sample journal stays separate. Exit the sample to use your own account.'
          : configured
            ? 'Sign in before sharing.'
            : 'No private server is connected. Nothing has been uploaded.'}
      </T>
      {j.id !== 'sample' && (
        <Button label="Account and export" kind="soft" on={() => go('Account and export')} />
      )}
    </Box>
  )
}
type Link = { id: string; recipient: string; expires: number }
export function Sharing() {
  const { j, r, go } = useApp(),
    [links, set] = useState<Link[]>([]),
    [recipient, to] = useState(''),
    [days, time] = useState('7'),
    [code, protect] = useState('')
  const active = configured && token() && j.id === 'personal'
  const refresh = async () => set((await api('links')).links)
  useEffect(() => {
    if (active) run(refresh)
  }, [])
  if (!active) return <Access />
  return (
    <>
      <H>Share a single card</H>
      <Small>
        Anyone with the link and optional passphrase can view and copy this image until expiry.
        Revocation stops future views. Copies already saved cannot be recalled.
      </Small>
      {r.key ? (
        <>
          <Image source={{ uri: r.key }} resizeMode="contain" style={{ height: 320, width: '100%' }} />
          <Field label="Recipient label" value={recipient} set={to} />
          <Field label="Optional passphrase · 8+ characters" secure value={code} set={protect} />
          <Choices options={['1', '7', '30']} value={days} set={time} />
          <Small>Expires in {days} days. Send the passphrase separately.</Small>
          <Button
            label="Create private link"
            disabled={!recipient || (!!code && code.length < 8)}
            on={() =>
              confirm(
                'Upload just this image?',
                recipient + ' · ' + days + ' days. The recipient cannot browse your journal.',
                () =>
                  run(async () => {
                    await api('link', { recipient, days: +days, code, image: blob64(r.key!) })
                    await refresh()
                  }),
              )
            }
          />
        </>
      ) : (
        <Small>Open Books → Weekly postcard and choose Create a private link.</Small>
      )}
      {links.map((l) => (
        <Box key={l.id}>
          <T bold>{l.recipient}</T>
          <Small>Expires {new Date(l.expires).toLocaleString()}</Small>
          <Button label="Share link" on={() => Share.share({ message: base + '/view/' + l.id })} />
          <Button
            kind="danger"
            label="Revoke"
            on={() =>
              run(async () => {
                await api('revoke', { id: l.id })
                await refresh()
              })
            }
          />
        </Box>
      ))}
    </>
  )
}
type Space = {
  id: string
  name: string
  kind: string
  role: string
  members: { name: string; role: string }[]
  posts: { id: string; date: string; text: string; image?: string; author: string }[]
}
type Invite = { id: string; name: string; recipient: string; role: string; owner: boolean }
export function Spaces() {
  const { j, today, m, go, setM } = useApp(),
    [kind, type] = useState('Family'),
    [name, set] = useState(''),
    [spaces, list] = useState<Space[]>([]),
    [key, select] = useState(''),
    [invites, show] = useState<Invite[]>([]),
    [who, person] = useState(''),
    [role, access] = useState('viewer'),
    [entry, choose] = useState<Memory>(),
    [caption, include] = useState(false),
    [birth, birthday] = useState(''),
    [day, focus] = useState('')
  const active = configured && token() && j.id === 'personal',
    space = spaces.find((x) => x.id === key)
  async function act(path = 'spaces', body: object = {}) {
    const data = await api(path, { space: key, ...body })
    list(data.spaces)
    show(data.invites)
  }
  useEffect(() => {
    if (active) run(() => act())
  }, [])
  const eighteenth = valid(birth) ? plus(birth, 0, 216) : ''
  return (
    <>
      <H>Shared spaces</H>
      <Small>
        Invite people by their exact LittleDays account name. A space starts empty. Only selected copies
        are shared.
      </Small>
      <Choices
        options={['Couple', 'Family', 'Child', 'Grandparent', 'Memorial']}
        value={kind}
        set={type}
      />
      {['Child', 'Grandparent'].includes(kind) && (
        <Button
          label="Family letters and private profiles"
          kind="soft"
          on={() => go('Family letters')}
        />
      )}
      {kind === 'Child' && (
        <Box>
          <H size={22}>A letter for eighteen</H>
          <DayField label="Birth date" value={birth} pick={birthday} max={today} />
          {eighteenth > today && (
            <Button
              label={'Write for ' + pretty(eighteenth)}
              on={() => go('Write a letter', { date: eighteenth })}
            />
          )}
          <Small>Kept in your journal. No automatic delivery or promise of future availability.</Small>
        </Box>
      )}
      {!active ? (
        <Access />
      ) : (
        <>
          <Field label="Space name" value={name} set={set} />
          <Button
            label="Create space"
            disabled={!name.trim()}
            on={() => run(() => act('create', { name, kind }))}
          />
          <Button kind="link" label="Refresh spaces" on={() => run(() => act())} />
          {invites.map((x) => (
            <Box key={x.id}>
              <T>
                {x.name} · {x.role} · {x.recipient}
              </T>
              {!x.owner && (
                <Button
                  label="Accept"
                  on={() => run(() => act('respond', { id: x.id, accept: true }))}
                />
              )}
              <Button
                kind="link"
                label={x.owner ? 'Revoke invite' : 'Decline'}
                on={() => run(() => act('respond', { id: x.id, accept: false }))}
              />
            </Box>
          ))}
          <View style={s.wrap}>
            {spaces.map((x) => (
              <Chip
                key={x.id}
                label={x.name}
                active={x.id === key}
                on={() => {
                  select(x.id)
                  choose(undefined)
                  focus('')
                }}
              />
            ))}
          </View>
          {space && (
            <>
              <H size={23}>
                {space.name} · {space.role}
              </H>
              <View style={s.between}>
                <Button
                  kind="link"
                  label="Previous"
                  on={() => {
                    setM(month(m, -1))
                    focus('')
                  }}
                />
                <T bold>
                  {pretty(m, true)} {m.slice(0, 4)}
                </T>
                <Button
                  kind="link"
                  label="Next"
                  on={() => {
                    setM(month(m, 1))
                    focus('')
                  }}
                />
              </View>
              <Meadow days={dates(space.posts, m)} period={m} tap={focus} />
              {day && <Chip label="All days" on={() => focus('')} />}
              {space.posts
                .filter((p) => p.date.startsWith(m) && (!day || day === p.date))
                .map((p) => (
                  <Box key={p.id}>
                    <T bold>
                      {pretty(p.date)} · {p.author}
                    </T>
                    {p.image && <Image source={{ uri: p.image }} style={{ height: 200 }} />}
                    <T>{p.text}</T>
                    {(p.author === get('accountName') || space.role === 'owner') && (
                      <Button
                        kind="link"
                        label="Remove post"
                        on={() => run(() => act('unpost', { id: p.id }))}
                      />
                    )}
                  </Box>
                ))}
              {space.role !== 'viewer' && (
                <>
                  <H size={22}>Choose one memory</H>
                  <Results items={visible(j, today)} on={choose} />
                  {entry && (
                    <Box>
                      <Chip label="Include caption" active={caption} on={() => include(!caption)} />
                      <Small>
                        Selected photo and date{caption ? ' plus caption' : ''}. No tags, place fields or
                        voice notes.
                      </Small>
                      <Button
                        disabled={!photo(entry) && !caption}
                        label={'Share with ' + space.name}
                        on={() =>
                          confirm(
                            'Share this copy?',
                            pretty(entry.date) + ' · ' + (caption ? entry.text : 'No caption'),
                            () =>
                              run(async () => {
                                const p = photo(entry)
                                await act('post', {
                                  date: entry.date,
                                  text: caption ? entry.text : '',
                                  image: p ? await jpeg(p.file, 1000) : '',
                                })
                                choose(undefined)
                              }),
                            'Share',
                          )
                        }
                      />
                    </Box>
                  )}
                </>
              )}
              {space.role === 'owner' ? (
                <>
                  <Field label="Account to invite" value={who} set={person} />
                  <Choices options={['viewer', 'contributor']} value={role} set={access} />
                  <Button
                    label="Invite to space"
                    on={() =>
                      confirm('Send an in-app invitation?', who + ' · ' + role, () =>
                        run(() => act('invite', { recipient: who, role })),
                      )
                    }
                  />
                  {space.members
                    .filter((u) => u.role !== 'owner')
                    .map((u) => (
                      <Button
                        key={u.name}
                        kind="danger"
                        label={'Remove ' + u.name}
                        on={() => run(() => act('remove', { name: u.name }))}
                      />
                    ))}
                </>
              ) : (
                <Button kind="danger" label="Leave space" on={() => run(() => act('leave'))} />
              )}
            </>
          )}
        </>
      )}
    </>
  )
}
export function Gift() {
  const { j, today } = useApp(),
    key = 'gift/' + j.identity,
    existing = JSON.parse(get(key) || '{}')
  const [recipient, to] = useState<string>(existing.recipient || ''),
    [note, write] = useState<string>(existing.note || ''),
    [date, set] = useState<string>(existing.date || today)
  return (
    <>
      <H>Give a year of LittleDays</H>
      <Small>
        A gift grants no access to anyone’s journal. Gift purchases and delivery are disconnected. You
        can keep a private draft here.
      </Small>
      <Field label="Recipient" value={recipient} set={to} />
      <Field label="Note" value={note} set={write} multi />
      <DayField label="Preferred date" value={date} pick={set} min={today} />
      {j.id === 'personal' && testing() && (
        <TrialPanel kind="gift" recipient={recipient} date={date} note={note} />
      )}
      <Button
        label="Save local gift draft"
        disabled={!recipient || !valid(date) || date < today}
        on={() => {
          put(key, JSON.stringify({ recipient, note, date }))
          message('Draft saved', 'Nothing was sent or charged.')
        }}
      />
      <Button
        kind="link"
        label="Clear draft"
        on={() => {
          put(key, '')
          to('')
          write('')
          set(today)
        }}
      />
    </>
  )
}
