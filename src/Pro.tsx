import { useEffect, useState, useSyncExternalStore } from 'react'
import { View, Linking, AppState } from 'react-native'
import { Crown, Check } from 'lucide-react-native'
import type { PurchasesPackage } from 'react-native-purchases'
import { T, H, Small, Button, Box, s, useApp, confirm, useColor } from './ui'
import { Squish, Glass } from './design/base'
import { toast } from './design/Toast'
import {
  enabled,
  plans,
  buyPlan,
  restore,
  planName,
  active,
  refresh,
  waiting,
  closeFailed,
  billingError,
  snapshot,
  subscribeMembership,
} from './billing'
import { googleReady, useAccount, signIn, signInError } from './account'

const PERKS = [
  'Paint each month: 19 painting styles, your own photo, or Surprise me',
  'Living month themes: climbing vine, tulip field and fireflies',
  'Web book: every day with its photos, voice notes and videos, to share',
  'Save your month film as a video',
  'Every book template, font and layout, and the clean PDF book',
]
const name = (p: PurchasesPackage) => planName(p.product.identifier, p.packageType)
const prettyDate = (date: string) => new Date(date).toLocaleDateString()
export function Pro() {
  const { go } = useApp(),
    c = useColor(),
    account = useAccount()
  const [list, set] = useState<PurchasesPackage[]>([]),
    [busy, work] = useState(false),
    [signingIn, setSigningIn] = useState(false),
    [error, status] = useState(''),
    [unresolved, checked] = useState(false)
  const info = useSyncExternalStore(subscribeMembership, snapshot, snapshot),
    member = active(info)
  // One plan to buy. Older Yearly or Lifetime purchases still count (same entitlement).
  const offer = list.filter((p) => p.packageType === 'MONTHLY').slice(0, 1)
  const history = Object.entries(info?.allPurchaseDates || {}).sort((a, b) =>
    String(b[1]).localeCompare(String(a[1])),
  )
  const title = (id: string) =>
    planName(id, list.find((p) => p.product.identifier === id)?.packageType)
  async function run(action: () => Promise<void>) {
    if (busy) return
    work(true)
    status('')
    try {
      await action()
    } catch (e) {
      status(billingError(e))
    } finally {
      work(false)
    }
  }
  function load() {
    if (!account || !enabled) return
    void run(async () => {
      await refresh()
      const packages = await plans()
      set(packages)
      if (!packages.some((p) => p.packageType === 'MONTHLY'))
        status('The monthly plan isn’t available from the store right now. Try again later.')
    })
  }
  useEffect(() => {
    set([])
    checked(false)
    load()
  }, [account?.id])
  useEffect(() => {
    if (!enabled || !account) return
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void refresh(true).catch(() => {})
    })
    return () => sub.remove()
  }, [account?.id])
  function choose(p: PurchasesPackage) {
    void run(async () => {
      const result = await buyPlan(p)
      if (result === 'bought')
        toast('Welcome to LittleDays Pro', name(p) + ' is active.', 'success')
      else if (result === 'owned') toast('Pro is already active', 'No new purchase was started.')
      else if (result === 'cancelled')
        toast('Purchase cancelled', 'Your free reader is still available.')
      else if (result === 'declined') {
        toast('Test payment declined', 'No charge. You can try again.')
      } else if (result === 'pending') status('Payment pending. Restore after approval.')
      else
        status(
          'The store returned a different plan or no Pro entitlement. Restore to check before retrying.',
        )
    })
  }
  function check(close = false) {
    void run(async () => {
      const after = await (close ? closeFailed() : restore())
      checked(!close && !!waiting())
      if (active(after)) toast('Pro restored', 'Your editions are available.', 'success')
      else
        status(
          close
            ? 'Failed test order closed.'
            : waiting()
              ? 'No approval yet. Check the Test Store result before retrying.'
              : 'No active Pro membership for this account.',
        )
    })
  }
  return (
    <>
      <View style={{ alignItems: 'center', gap: 6 }}>
        <Crown color={c.dark ? '#ffdd94' : '#97591a'} size={34} />
        <H size={30}>LittleDays Pro</H>
        <Small>RevenueCat Test Store · No real charges</Small>
      </View>
      <Box>
        <T bold size={17}>
          One plan unlocks everything
        </T>
        {PERKS.map((t) => (
          <View key={t} style={s.row}>
            <Check size={18} color={c.action} />
            <T size={15} style={{ flex: 1 }}>
              {t}
            </T>
          </View>
        ))}
        <Small>
          Always free: writing, photos, voice notes and videos, the calendar, reminders, letters to
          your future self, the flower garden, and reading or exporting your memories. Nothing you
          already made is ever locked.
        </Small>
      </Box>
      {!enabled ? (
        <Small>Test Store unavailable in this build.</Small>
      ) : !account ? (
        <Box>
          <T bold>Keep your purchases with you</T>
          <Small>Sign in to buy or restore Pro. Your journal stays on this phone.</Small>
          {googleReady && (
            <Button
              label={signingIn ? 'Signing in…' : 'Continue with Google'}
              disabled={busy || signingIn}
              on={async () => {
                status('')
                setSigningIn(true)
                try {
                  await signIn()
                } catch (e) {
                  status(signInError(e))
                } finally {
                  setSigningIn(false)
                }
              }}
            />
          )}
        </Box>
      ) : (
        <>
          <Small>Signed in as {account.email}</Small>
          {member ? (
            <Box>
              <H size={23}>Pro · {title(member.productIdentifier)}</H>
              <T>
                {member.expirationDate
                  ? (member.willRenew ? 'Renews ' : 'Ends ') + prettyDate(member.expirationDate)
                  : 'Lifetime access'}
              </T>
              {member.expirationDate && (
                <Small>
                  Only one plan can be active. Wait for it to end before choosing another. Test
                  subscriptions follow the store’s accelerated schedule.
                </Small>
              )}
              {info?.managementURL && /^https:\/\//.test(info.managementURL) ? (
                <Button
                  kind="soft"
                  label="Manage subscription"
                  on={() =>
                    void Linking.openURL(info.managementURL!).catch(() =>
                      status('Couldn’t open the store.'),
                    )
                  }
                />
              ) : (
                member.expirationDate && (
                  <Small>
                    This Test Store purchase has no device cancellation link. Review its status in
                    the RevenueCat dashboard.
                  </Small>
                )
              )}
              <Button
                kind="soft"
                label="Refresh status"
                disabled={busy}
                on={() =>
                  run(async () => {
                    await refresh(true)
                  })
                }
              />
            </Box>
          ) : waiting() ? (
            <Box>
              <T bold>Order awaiting verification</T>
              <Small>
                {waiting()} · Restore after the store confirms the outcome. Another purchase is
                paused.
              </Small>
              {unresolved && (
                <Button
                  kind="link"
                  label="Close a failed test order"
                  disabled={busy}
                  on={() =>
                    confirm(
                      'Did the store confirm failure?',
                      'Only close a cancelled or declined test. Pending orders may still complete.',
                      () => check(true),
                    )
                  }
                />
              )}
            </Box>
          ) : (
            offer.map((p) => {
              const kind = name(p)
              return (
                <Squish
                  key={p.identifier}
                  disabled={busy}
                  accessibilityRole="button"
                  accessibilityLabel={'Pro ' + kind + ', ' + p.product.priceString}
                  onPress={() => choose(p)}
                >
                  <Glass radius={22}>
                    <View style={{ padding: 18, gap: 7 }}>
                      <View style={s.between}>
                        <T bold size={18}>
                          {kind}
                        </T>
                        <T serif size={24}>
                          {p.product.priceString}
                        </T>
                      </View>
                      <Small>Everything in Pro. Renews monthly; cancel any time in the store.</Small>
                    </View>
                  </Glass>
                </Squish>
              )
            })
          )}
          {!member && !offer.length && !busy && !error && (
            <Button kind="soft" label="Load available plans" on={load} />
          )}
          <Button kind="soft" label="Restore purchases" disabled={busy} on={() => check()} />
          <Box>
            <H size={21}>Purchase history</H>
            <Small>Latest purchase per product on this account</Small>
            {history.length ? (
              history.map(([id, date]) => (
                <View key={id}>
                  <T bold>
                    {title(id)} · {date ? prettyDate(date) : 'Date unavailable'}
                  </T>
                  <Small>
                    {id} · {member?.productIdentifier === id ? 'Active' : 'Previous'}
                  </Small>
                </View>
              ))
            ) : (
              <Small>{info ? 'No purchases yet.' : 'Waiting for store history.'}</Small>
            )}
          </Box>
          <Button label="Manage Google account" kind="link" on={() => go('Account and export')} />
        </>
      )}
      {account && busy && <Small>Checking with the store…</Small>}
      {!!error && (
        <Box>
          <T bold>{error}</T>
          {account && <Button kind="soft" label="Reload plans" disabled={busy} on={load} />}
        </Box>
      )}
    </>
  )
}
