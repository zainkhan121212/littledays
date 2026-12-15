import React, { useEffect, useState } from 'react'
import { api, configured, token } from './cloud'
import { Button, Box, H, Small, T, Field, confirm, run, useApp } from './ui'
import { id, valid } from './journal'
import { blob64 } from './output'
export const testing = () => process.env.EXPO_PUBLIC_TEST_ORDERS === '1' && configured && !!token()
type Trial = {
  id: string
  buyer: string
  recipient?: string
  kind: string
  status: string
  detail: string
  cents: number
  expires?: number
  due: number
}
const usd = (n: number) => '$' + (n / 100).toFixed(2)
type Props =
  | { kind: 'gift'; recipient: string; date: string; note: string }
  | { kind: 'print'; proof: string; pages: number; format: string }
type Quote = { total: number; shipping: number; paper: number; eta: number }
export function TrialPanel(props: Props) {
  const { today } = useApp(),
    [orders, set] = useState<Trial[]>([]),
    [busy, block] = useState(false)
  const [destination, address] = useState(''),
    [quote, price] = useState<Quote>(),
    [reference, ref] = useState(id)
  const [error, fail] = useState('')
  async function call(path = 'trialOrders', data: object = {}) {
    if (busy) return
    fail('')
    block(true)
    try {
      const result = await api(path, data)
      if (path === 'estimate') price(result)
      else set(result.orders)
      if (['trialPrint', 'trialGift'].includes(path)) ref(id())
    } catch {
      fail(
        'Test service unavailable or details invalid. Refresh status before retrying. No real order was placed.',
      )
    } finally {
      block(false)
    }
  }
  useEffect(() => {
    void call()
  }, [])
  function order() {
    if (props.kind === 'gift') {
      const { recipient, date, note } = props
      confirm(
        'Reserve a test gift?',
        recipient + ' · ' + date + ' · $29.99 test price. No payment, real benefits or email.',
        () =>
          call('trialGift', {
            reference,
            recipient,
            note,
            due: date === today ? Date.now() : +new Date(date + 'T09:00'),
            accepted: true,
            cents: 2999,
          }),
        'Reserve test gift',
      )
    } else if (quote) {
      confirm(
        'Upload this proof to the test server?',
        props.format +
          ' · ' +
          props.pages +
          ' pages · ' +
          destination +
          ' · ' +
          usd(quote.total) +
          '. The test server discards the PDF. No charge or shipment.',
        () =>
          run(async () =>
            call('trialPrint', {
              reference,
              format: props.format,
              pages: props.pages,
              destination,
              pdf: blob64(props.proof),
              accepted: true,
              cents: quote.total,
            }),
          ),
        'Confirm test',
      )
    }
  }
  return (
    <Box>
      <H size={21}>Local test service</H>
      <Small>Fictional data only. No real payment, delivery or subscription.</Small>
      {props.kind === 'gift' ? (
        <Button
          disabled={busy || !props.recipient.trim() || !valid(props.date) || props.date < today}
          label="Test gift · $29.99 for one year"
          on={order}
        />
      ) : (
        <>
          <Field
            label="Test destination · city and country"
            value={destination}
            set={(v) => {
              address(v)
              price(undefined)
            }}
          />
          <Button
            disabled={busy || !destination.trim()}
            label="Estimate test order"
            on={() => call('estimate', { format: props.format, pages: props.pages, destination })}
          />
          {quote && (
            <>
              <T>
                {props.format} · {props.pages} pages · {usd(quote.paper)} + {usd(quote.shipping)}{' '}
                shipping · {usd(quote.total)} total
              </T>
              <Small>Estimated arrival {new Date(quote.eta).toLocaleDateString()}</Small>
              <Button label="Review test order" disabled={busy} on={order} />
            </>
          )}
        </>
      )}
      {!!error && <T>{error}</T>}
      <Button disabled={busy} kind="soft" label="Refresh test status" on={() => call()} />
      {orders
        .filter((x) => x.kind === props.kind)
        .map((x) => (
          <Box key={x.id}>
            <T bold>
              {x.status} · {usd(x.cents)}
            </T>
            <Small>
              {x.buyer} {x.recipient ? '→ ' + x.recipient : ''} · {new Date(x.due).toLocaleDateString()}
            </Small>
            <T>{x.detail}</T>
            {!!x.expires && <Small>Test period ends {new Date(x.expires).toLocaleDateString()}</Small>}
            {x.status === 'reserved' && x.recipient === getName() && (
              <Button
                disabled={busy}
                label="Redeem test gift"
                on={() => call('trialRedeem', { id: x.id })}
              />
            )}
            {['reserved', 'proof accepted'].includes(x.status) && x.buyer === getName() && (
              <Button
                disabled={busy}
                kind="link"
                label="Cancel test"
                on={() => call('trialCancel', { id: x.id })}
              />
            )}
          </Box>
        ))}
    </Box>
  )
}
import { get } from './store'
const getName = () => get('accountName')
