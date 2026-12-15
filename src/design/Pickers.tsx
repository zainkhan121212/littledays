import { useState } from 'react'
import { View } from 'react-native'
import { CalendarDays, ChevronLeft, ChevronRight, Clock3 } from 'lucide-react-native'
import { Glass, Squish } from './base'
import { Expand } from './Expand'
import { s, T, Tool, useColor } from '../ui'
import { at, iso, countDays, month, pad, pretty, valid, validTime } from '../journal'
import { daySpoken } from '../capture'

const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/** Month grid with Monday first. Days outside min..max cannot be chosen. */
export function DayGrid({
  value,
  pick,
  min,
  max,
  today = iso(),
}: {
  value: string
  pick: (d: string) => void
  min?: string
  max?: string
  /** The app's day, so the sample journal and a day change mark the right cell. */
  today?: string
}) {
  const c = useColor(),
    start = valid(value)
      ? value
      : (min && today < min) || (max && today > max)
        ? (min ?? max ?? '')
        : today
  const [m, set] = useState(month(start || iso()))
  const lead = (at(m + '-01').getDay() + 6) % 7,
    total = countDays(m)
  const minM = min ? month(min) : undefined,
    maxM = max ? month(max) : undefined
  const clamp = (n: string) => (minM && n < minM ? minM : maxM && n > maxM ? maxM : n)
  return (
    <View style={{ gap: 6 }}>
      <View style={s.between}>
        <Tool
          icon={ChevronLeft}
          label="Earlier month"
          disabled={!!minM && m <= minM}
          on={() => set(clamp(month(m, -1)))}
        />
        <T serif size={19}>
          {pretty(m)}
        </T>
        <Tool
          icon={ChevronRight}
          label="Later month"
          disabled={!!maxM && m >= maxM}
          on={() => set(clamp(month(m, 1)))}
        />
      </View>
      <View style={s.between}>
        <Squish
          feedback="tick"
          accessibilityLabel="Earlier year"
          disabled={!!minM && m <= minM}
          onPress={() => set(clamp(month(m, -12)))}
          style={[s.center, { minHeight: 48, paddingHorizontal: 14 }]}
        >
          <T bold size={14}>
            −1 year
          </T>
        </Squish>
        <Squish
          feedback="tick"
          accessibilityLabel="Later year"
          disabled={!!maxM && m >= maxM}
          onPress={() => set(clamp(month(m, 12)))}
          style={[s.center, { minHeight: 48, paddingHorizontal: 14 }]}
        >
          <T bold size={14}>
            +1 year
          </T>
        </Squish>
      </View>
      <View style={{ flexDirection: 'row' }}>
        {WEEK.map((w) => (
          <View key={w} style={[s.center, { width: '14.285%' }]}>
            <T size={11} bold color={c.sub}>
              {w}
            </T>
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {Array.from({ length: lead }, (_, i) => (
          <View key={'x' + i} style={{ width: '14.285%' }} />
        ))}
        {Array.from({ length: total }, (_, i) => {
          const d = m + '-' + pad(i + 1),
            off = (!!min && d < min) || (!!max && d > max),
            on = d === value,
            now = d === today
          return (
            <View key={d} style={[s.center, { width: '14.285%', paddingVertical: 2 }]}>
              <Squish
                feedback="tick"
                disabled={off}
                accessibilityLabel={daySpoken(d, today) + (off ? ', not available' : '')}
                accessibilityState={{ selected: on, disabled: off }}
                onPress={() => pick(d)}
                style={[
                  s.center,
                  {
                    width: 44,
                    height: 44,
                    borderRadius: 22,
                    backgroundColor: on ? c.action : undefined,
                    borderWidth: now && !on ? 1.5 : 0,
                    borderColor: c.action,
                    opacity: off ? 0.32 : 1,
                  },
                ]}
              >
                <T
                  bold={on || now}
                  color={on ? 'white' : c.ink}
                  style={{ opacity: off ? 0.35 : 1 }}
                >
                  {i + 1}
                </T>
              </Squish>
            </View>
          )
        })}
      </View>
    </View>
  )
}

/** A glass row that shows the chosen day and opens a calendar under it. */
export function DayField({
  clear,
  label,
  value,
  pick,
  min,
  max,
  today = iso(),
}: {
  clear?: boolean
  label: string
  value: string
  pick: (d: string) => void
  min?: string
  max?: string
  today?: string
}) {
  const c = useColor(),
    [open, show] = useState(false),
    todayOk = !(min && today < min) && !(max && today > max)
  return (
    <View style={{ gap: 8 }}>
      <Squish
        accessibilityLabel={label + ': ' + daySpoken(value, today)}
        accessibilityHint={open ? 'Closes the calendar' : 'Opens a calendar'}
        accessibilityState={{ expanded: open }}
        onPress={() => show(!open)}
      >
        <Glass radius={22} tint={c.dark ? '#183528dd' : '#fffdf1d9'}>
          <View style={[s.between, { paddingHorizontal: 16, minHeight: 58 }]}>
            <View style={{ gap: 1, flexShrink: 1 }}>
              <T size={12} bold color={c.sub}>
                {label}
              </T>
              <T serif size={19}>
                {valid(value) ? pretty(value) : 'Choose a day'}
              </T>
            </View>
            <CalendarDays size={22} color={c.ink} strokeWidth={1.6} />
          </View>
        </Glass>
      </Squish>
      <Expand open={open}>
        <Glass radius={26} tint={c.dark ? '#183528ee' : '#fffdf1ee'}>
          <View style={{ padding: 10 }}>
            <DayGrid
              value={value}
              min={min}
              max={max}
              today={today}
              pick={(d) => {
                pick(d)
                show(false)
              }}
            />
            <View style={s.between}>
              {todayOk && value !== today && (
                <Squish
                  accessibilityLabel={label + ': today'}
                  onPress={() => {
                    pick(today)
                    show(false)
                  }}
                  style={[s.center, { minHeight: 48, minWidth: 72 }]}
                >
                  <T bold color={c.action}>
                    Today
                  </T>
                </Squish>
              )}
              {!!clear && !!value && (
                <Squish
                  accessibilityLabel={'Clear ' + label}
                  onPress={() => {
                    pick('')
                    show(false)
                  }}
                  style={[s.center, { minHeight: 48, minWidth: 72 }]}
                >
                  <T bold>Clear</T>
                </Squish>
              )}
              <Squish
                accessibilityLabel="Cancel, keep the current day"
                onPress={() => show(false)}
                style={[s.center, { minHeight: 48, minWidth: 72 }]}
              >
                <T>Cancel</T>
              </Squish>
            </View>
          </View>
        </Glass>
      </Expand>
    </View>
  )
}

const PRESETS: [string, string][] = [
  ['Morning', '08:00'],
  ['Noon', '12:00'],
  ['Evening', '18:00'],
  ['Night', '21:00'],
]

function shift(time: string, minutes: number) {
  const [h, m] = (validTime(time) ? time : '09:00').split(':').map(Number)
  const t = (((h * 60 + m + minutes) % 1440) + 1440) % 1440
  return pad(Math.floor(t / 60)) + ':' + pad(t % 60)
}

/** Time without typing: four presets and gentle hour and quarter-hour steps. */
export function TimeField({
  label,
  value,
  set,
}: {
  label: string
  value: string
  set: (t: string) => void
}) {
  const c = useColor(),
    time = validTime(value) ? value : '09:00'
  const Step = ({ by, name, text }: { by: number; name: string; text: string }) => (
    <Squish
      feedback="tick"
      accessibilityLabel={name}
      onPress={() => set(shift(time, by))}
      style={[s.center, { width: 48, height: 48, borderRadius: 23, backgroundColor: c.tile }]}
    >
      <T size={12} bold>
        {text}
      </T>
    </Squish>
  )
  return (
    <Glass radius={26} tint={c.dark ? '#183528dd' : '#fffdf1d9'}>
      <View style={{ padding: 14, gap: 12 }}>
        <View style={[s.row, { gap: 8 }]}>
          <Clock3 size={18} color={c.sub} strokeWidth={1.8} />
          <T size={12} bold color={c.sub}>
            {label}
          </T>
        </View>
        <T serif style={{ textAlign: 'center' }} size={34}>
          {time}
        </T>
        <View style={[s.between, { flexWrap: 'wrap' }]}>
          <Step by={-60} name="One hour earlier" text="−1h" />
          <Step by={-15} name="Fifteen minutes earlier" text="−15" />
          <Step by={15} name="Fifteen minutes later" text="+15" />
          <Step by={60} name="One hour later" text="+1h" />
        </View>
        <View style={[s.row, { gap: 6, flexWrap: 'wrap' }]}>
          {PRESETS.map(([name, t]) => {
            const on = t === time
            return (
              <Squish
                key={name}
                feedback="tick"
                accessibilityLabel={name + ', ' + t}
                accessibilityState={{ selected: on }}
                onPress={() => set(t)}
                style={{
                  paddingHorizontal: 14,
                  minHeight: 40,
                  justifyContent: 'center',
                  borderRadius: 20,
                  backgroundColor: on ? c.action : c.tile,
                }}
              >
                <T size={13} bold color={on ? 'white' : c.ink}>
                  {name}
                </T>
              </Squish>
            )
          })}
        </View>
      </View>
    </Glass>
  )
}
