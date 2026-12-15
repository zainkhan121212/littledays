import React, { useState, useEffect } from 'react'
import { api, configured, token } from './cloud'
import { Small, Field, Button, Box, H, useApp, confirm } from './ui'
import { get, put } from './store'
import { schedule } from './reminders'
import type { Journal } from './journal'

export const emailAvailable = () =>
  process.env.EXPO_PUBLIC_EMAIL_REMINDERS === '1' && configured && !!token()
export async function updateMail(j: Journal) {
  if (j.id !== 'personal' || !emailAvailable() || get('mailConsent') !== j.identity) return
  const times = schedule({ ...j, prefs: { ...j.prefs, alerts: true } }, new Date()).map((t) => +t.date)
  await api('mailTimes', { times })
}
export function Email() {
  const { j } = useApp()
  const [address, to] = useState(''),
    [code, set] = useState(''),
    [verified, ok] = useState(false),
    [busy, wait] = useState(false),
    [message, show] = useState('')
  async function act(path: string) {
    wait(true)
    try {
      const data = await api(path, { address, code })
      ok(data.verified)
      to(data.address)
      set('')
      if (path === 'mailVerify') {
        put('mailConsent', j.identity)
        await updateMail(j)
      }
      if (path === 'mailStop' || path === 'mailStart') put('mailConsent', '')
      show(
        path === 'mailStart'
          ? 'Check your email for a six-digit code.'
          : path === 'mailStop'
            ? 'Email reminders stopped.'
            : data.verified
              ? 'Email reminders enabled.'
              : '',
      )
    } catch {
      show('Check your connection, address or code and try again.')
    } finally {
      wait(false)
    }
  }
  useEffect(() => {
    void act('mailState')
  }, [])
  return (
    <Box>
      <H size={22}>Email reminders</H>
      <Small>
        Uses your saved reminder settings. Only the address and reminder times go to the server. Offline
        changes take effect when you reconnect and refresh. Signing out stops email.
      </Small>
      {verified ? (
        <Small>{address}</Small>
      ) : (
        <>
          <Field label="Email" value={address} set={to} />
          <Button
            kind="soft"
            label="Request verification"
            disabled={busy || !address.includes('@')}
            on={() =>
              confirm(
                'Email ' + address + '?',
                'Your address will go to the reminder service to receive a verification code.',
                () => act('mailStart'),
              )
            }
          />
          <Field label="Verification code" value={code} set={set} />
          <Button
            label="Confirm and enable email"
            disabled={busy || code.length !== 6}
            on={() => act('mailVerify')}
          />
        </>
      )}
      {!!message && <Small>{message}</Small>}
      {verified && (
        <Button
          label="Refresh saved schedule"
          kind="soft"
          disabled={busy}
          on={() => {
            put('mailConsent', j.identity)
            updateMail(j)
              .then(() => show('Refreshed.'))
              .catch(() => show('Unable to refresh. Try later.'))
          }}
        />
      )}
      <Button label="Stop email reminders" disabled={busy} kind="link" on={() => act('mailStop')} />
    </Box>
  )
}
