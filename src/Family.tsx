import { DayField } from './design/Pickers'
import { quantity } from './journal'
import React, { useEffect, useState } from 'react'
import { View } from 'react-native'
import { api, configured, token } from './cloud'
import { useApp, H, T, Small, Field, Chip, Button, Box, s, confirm, run } from './ui'
import { id, valid, plus, pretty, toggle, visible, type Child } from './journal'

type Delivery = { id: string; sender: string; recipient: string; opens: number; body: string }
type Mail = { inbox: Delivery[]; outbox: Delivery[] }
export function Family() {
  const { j, update, today, go } = useApp(),
    children = j.children || []
  const active = j.id === 'personal' && configured && !!token()
  const [key, pick] = useState(children[0]?.id),
    [alias, name] = useState(''),
    [birth, date] = useState('')
  const [recipient, to] = useState(''),
    [opens, schedule] = useState(today),
    [mail, set] = useState<Mail>({ inbox: [], outbox: [] })
  const [selected, choose] = useState<string[]>([])
  const child = children.find((x) => x.id === key)
  const entries = visible(j, today).filter((e) => e.text.trim())
  const linked = entries.filter((e) => child?.entries.includes(e.id))
  const preview = linked
    .filter((e) => selected.includes(e.id))
    .map((e) => pretty(e.date) + '\n' + e.text)
    .join('\n\n')
  function change(list: Child[]) {
    update({ ...j, children: list })
  }
  async function send(path = 'mailbox', data: object = {}) {
    const result = await api(path, data)
    set(result)
    if (path === 'digest') {
      choose([])
      to('')
    }
  }
  useEffect(() => {
    if (active) run(() => send())
  }, [])
  return (
    <>
      <H>Family letters</H>
      <Small>
        Use a nickname for each child. Profiles, birthdays and linked entries stay in your journal. Only
        captions and dates you review can be sent.
      </Small>
      <View style={s.wrap}>
        {children.map((c) => (
          <Chip
            key={c.id}
            active={key === c.id}
            label={c.alias}
            on={() => {
              pick(c.id)
              choose([])
            }}
          />
        ))}
        <Chip label="Add a child" active={!child} on={() => pick('')} />
      </View>
      {!child ? (
        <Box>
          <Field label="Nickname" value={alias} set={name} />
          <DayField label="Birth date" value={birth} pick={date} max={today} />
          <Button
            label="Create private profile"
            disabled={!alias.trim() || !valid(birth) || birth > today}
            on={() => {
              const c = { id: id(), alias, birth, entries: [] }
              change([...children, c])
              pick(c.id)
              name('')
              date('')
              choose([])
            }}
          />
        </Box>
      ) : (
        <>
          <H size={23}>
            {child.alias} · {quantity(linked.length, 'memory', 'memories')}
          </H>
          {plus(child.birth, 0, 216) > today && (
            <Button
              kind="soft"
              label={'Write for age 18 · ' + pretty(plus(child.birth, 0, 216))}
              on={() => go('Write a letter', { date: plus(child.birth, 0, 216), key: undefined })}
            />
          )}
          <Small>
            This letter opens in your own journal. Keep an archive for long-term access. Future delivery
            is never guaranteed.
          </Small>
          <H size={20}>Link captions privately</H>
          <View style={s.wrap}>
            {entries.map((e) => (
              <Chip
                key={e.id}
                active={child.entries.includes(e.id)}
                label={pretty(e.date, true) + ' · ' + e.text.slice(0, 14)}
                on={() => {
                  choose(selected.filter((k) => k !== e.id))
                  change(
                    children.map((c) => (c !== child ? c : { ...c, entries: toggle(c.entries, e.id) })),
                  )
                }}
              />
            ))}
          </View>
          <H size={21}>Grandparent digest</H>
          <Small>
            Pick captions for this delivery. Read the words carefully for personal details. Photos,
            profile and birthday are left out.
          </Small>
          {linked.map((e) => (
            <Chip
              key={e.id}
              label={pretty(e.date) + ' · ' + e.text.slice(0, 21)}
              active={selected.includes(e.id)}
              on={() => choose(toggle(selected, e.id))}
            />
          ))}
          {!!preview && (
            <Box>
              <Small>Recipient preview</Small>
              <T selectable>{preview}</T>
            </Box>
          )}
          {active ? (
            <>
              <Field label="Recipient account" value={recipient} set={to} />
              <DayField label="Delivery date" value={opens} pick={schedule} min={today} />
              <Button
                label="Review in-app delivery"
                disabled={
                  !recipient.trim() ||
                  !preview ||
                  !valid(opens) ||
                  opens < today ||
                  preview.length > 10000
                }
                on={() =>
                  confirm(
                    'Deliver to ' + recipient + '?',
                    preview +
                      '\n\nAvailable in their LittleDays inbox ' +
                      (today === opens ? 'now' : 'from ' + pretty(opens)) +
                      '. They can copy it.',
                    () =>
                      run(() =>
                        send('digest', {
                          recipient,
                          body: preview,
                          opens: today === opens ? Date.now() : new Date(opens + 'T09:00').getTime(),
                        }),
                      ),
                    'Confirm',
                  )
                }
              />
            </>
          ) : (
            <Small>
              Sign in on a connected personal journal for in-app delivery. Nothing has been sent.
            </Small>
          )}
          <Button
            kind="link"
            label="Remove profile"
            on={() =>
              confirm(
                'Remove this profile?',
                'Original memories, letters and any sent copies stay. Revoke deliveries separately.',
                () => {
                  change(children.filter((c) => c.id !== key))
                  pick('')
                  choose([])
                },
              )
            }
          />
        </>
      )}
      {active && (
        <>
          <Button kind="soft" label="Refresh family inbox" on={() => run(() => send())} />
          {mail.inbox.map((x) => (
            <Box key={x.id}>
              <Small>From {x.sender}</Small>
              <T>{x.body}</T>
              <Button
                kind="link"
                label="Opt out of this sender"
                on={() =>
                  confirm(
                    'Stop these digests?',
                    'Past and scheduled digests from this sender will be removed.',
                    () => run(() => send('unsubscribe', { id: x.id })),
                  )
                }
              />
            </Box>
          ))}
          {mail.outbox.map((x) => (
            <Box key={x.id}>
              <Small>
                To {x.recipient} · {new Date(x.opens).toLocaleString()}
              </Small>
              <T>{x.body}</T>
              {x.opens > Date.now() && <Address delivery={x} submit={send} />}
              <Button
                kind="danger"
                label={x.opens > Date.now() ? 'Cancel delivery' : 'Revoke digest'}
                on={() => run(() => send('cancelDigest', { id: x.id }))}
              />
            </Box>
          ))}
        </>
      )}
    </>
  )
}
function Address({
  delivery,
  submit,
}: {
  delivery: Delivery
  submit: (path: string, data: object) => Promise<void>
}) {
  const [value, set] = useState(delivery.recipient)
  return (
    <>
      <Field label="Change recipient" value={value} set={set} />
      <Button
        kind="soft"
        disabled={!value.trim() || value === delivery.recipient}
        label="Update recipient"
        on={() =>
          confirm('Send to ' + value + ' instead?', delivery.body, () =>
            run(() => submit('redirect', { id: delivery.id, recipient: value })),
          )
        }
      />
    </>
  )
}
