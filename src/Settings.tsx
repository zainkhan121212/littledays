import { DayField, TimeField } from './design/Pickers'
import { quantity } from './journal'
import { Email, emailAvailable } from './Email'
import { Transcript } from './Transcript'
import React, { useState } from 'react'
import { useAccount, googleReady, signIn, signOut, signInError } from './account'
import { useMembership } from './membership'
import { planName } from './billing'
import { toast } from './design/Toast'
import { Crown } from 'lucide-react-native'
// TEST COPY ONLY (see src/testClock.tsx): left out of every build except build230.ps1 -Review.
const TestClockCard: React.ComponentType | null =
  process.env.EXPO_PUBLIC_LD_TEST_CLOCK === '1' ? require('./testClock').TestClockCard : null
import { View, Platform, Linking, Image } from 'react-native'
import {
  Bell,
  SlidersHorizontal,
  Palette,
  Lock,
  Cloud,
  Users,
  Share2,
  LayoutGrid,
  Feather,
  BookOpen,
  Download,
  RotateCcw,
} from 'lucide-react-native'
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
  Picture,
  run,
  confirm,
  message,
  Results,
  Meadow,
} from './ui'
import {
  pretty,
  visible,
  unique,
  month,
  toggle,
  dates,
  plus,
  pages,
  themes,
  valid,
  validTime,
  moods,
  sample,
  empty,
  save,
  remove,
  type Prefs,
  type Journal,
} from './journal'
import { profileEmail, setEmail, setLock, hasLock, allow, check } from './device'
import { useDiscard } from './compose'
import { exportAll, importAll, purge, archive, restore, put, get } from './store'
import { api, configured, token, session } from './cloud'
import { fromByteArray, toByteArray } from 'base64-js'
function GoogleProfile() {
  const account = useAccount(),
    [busy, work] = useState(false)
  async function change() {
    work(true)
    try {
      if (account) {
        await signOut()
        toast('Signed out', 'Your journal stays on this device.')
      } else if (await signIn())
        toast('Signed in with Google', 'Your purchases are linked.', 'success')
    } catch (e) {
      message(account ? 'Couldn’t finish signing out' : 'Couldn’t sign in', signInError(e))
    } finally {
      work(false)
    }
  }
  return (
    <Box>
      <H size={22}>Google for Pro</H>
      {account && (
        <View style={s.row}>
          {!!account.photo && (
            <Image
              source={{ uri: account.photo }}
              style={{ width: 42, height: 42, borderRadius: 21 }}
            />
          )}
          <View style={{ flex: 1 }}>
            <T bold>{account.name || 'Google account'}</T>
            <Small>{account.email}</Small>
          </View>
        </View>
      )}
      <Small>
        {account
          ? 'Pro purchases on this phone go to ' + account.email + '. '
          : 'Sign in to buy or restore Pro. '}
        Google is only for Pro. It does not back up or sync your journal. Switching accounts
        leaves every local memory here. To lock this journal, use Privacy. Backup is separate,
        below.
      </Small>
      {googleReady ? (
        <Button
          disabled={busy}
          label={account ? 'Sign out of Google' : 'Continue with Google'}
          on={() =>
            account
              ? confirm(
                  'Sign out of Google?',
                  'This removes access to this account’s Pro benefits. Sign in again to switch accounts.',
                  change,
                  'Sign out',
                )
              : change()
          }
        />
      ) : (
        <Small>Google sign-in is unavailable in this build.</Small>
      )}
    </Box>
  )
}
export function You() {
  const account = useAccount(),
    member = useMembership()
  const { j, today, mode, go, update } = useApp(),
    demo = j.id === 'sample'
  return (
    <>
      {TestClockCard && !demo && <TestClockCard />}
      <Box>
        <H>{demo ? 'Sample journal' : j.prefs.name || 'My journal'}</H>
        <T>
          {dates(j.entries).length} {dates(j.entries).length === 1 ? 'day' : 'days'} kept ·{' '}
          {j.entries.length} {j.entries.length === 1 ? 'moment' : 'moments'}
        </T>
        <Small>
          {demo
            ? 'Fictional memories. Your personal journal is separate.'
            : 'Saved on this device. ' +
              (get('backup') ? 'Last backup ' + get('backup') : 'No cloud backup yet.')}
        </Small>
      </Box>
      <View>
        {!demo && Platform.OS === 'android' && (
          <>
            <Row
              label={member ? 'LittleDays Pro · ' + planName(member.productIdentifier) : 'Go Pro'}
              hint={member ? 'Manage membership and purchases' : 'One plan unlocks everything'}
              icon={Crown}
              on={() => go('Pro')}
            />
            <Row
              label={account ? 'Google for Pro' : 'Sign in with Google for Pro'}
              icon={Users}
              hint={account ? 'Purchases go to ' + account.email : 'Buy or restore Pro'}
              on={() => go('Account and export')}
            />
          </>
        )}
        <Row
          label="Account and export"
          hint={demo ? undefined : 'Profile, sign-in and backups'}
          icon={Cloud}
          on={() => go('Account and export')}
        />
        <Row label="Reminders" icon={Bell} on={() => go('Reminders')} />
        <Row label="Privacy" icon={Lock} on={() => go('Privacy')} />
        <Row
          label="Feel"
          icon={SlidersHorizontal}
          hint="Touch, sound, weather & motion"
          on={() => go('Feel')}
        />
        <Row label="Appearance" icon={Palette} on={() => go('Appearance')} />
        <Row label="Writing tools" icon={Feather} on={() => go('Writing tools')} />
        <Row label="Widgets" icon={LayoutGrid} on={() => go('Widgets')} />
        <Row
          label="Family letters"
          icon={Users}
          hint="Child profiles and grandparent digests"
          on={() => go('Family letters')}
        />
        <Row label="Shared spaces" icon={Users} on={() => go('Shared spaces')} />
        <Row label="Private sharing" icon={Share2} on={() => go('Private sharing')} />
        <Row
          label="Books and purchases"
          hint="Open an issue → Get the print edition"
          icon={BookOpen}
          on={() => go('Books')}
        />
      </View>
      {demo ? (
        <>
          <Button
            label="Reset sample"
            kind="soft"
            icon={RotateCcw}
            on={() =>
              confirm(
                'Reset the sample?',
                'Your own memories will stay untouched.',
                () => {
                  const clean = sample()
                  update(clean)
                  mode('sample')
                  purge(j, clean)
                },
                'Reset',
              )
            }
          />
          <Button label="Exit sample" on={() => mode('')} />
        </>
      ) : (
        <Button label="Explore a sample month" kind="soft" on={() => mode('sample')} />
      )}
    </>
  )
}
export function Appearance() {
  const { j, update } = useApp(),
    p = j.prefs,
    patch = (v: Partial<Prefs>) => update({ ...j, prefs: { ...p, ...v } })
  // Loaded here so this task's change stays inside Appearance.
  const themes_ = {
    openThemes: (require('./design/Themes') as typeof import('./design/Themes')).openThemes,
    sceneInfo: (require('./scene/moment') as typeof import('./scene/moment')).sceneInfo,
  }
  return (
    <>
      <Field label="Journal name" value={p.name} set={(name) => patch({ name })} />
      <H size={22}>Background</H>
      <Button
        kind="soft"
        icon={Palette}
        label={'Background: ' + (themes_.sceneInfo(p.scene)?.name ?? 'Automatic')}
        on={themes_.openThemes}
      />
      <Small>
        A painted scene behind the app. Automatic follows the time of day, weather and moonlight.
        Memories keep their own recorded weather.
      </Small>
      <H size={22}>Light & colour</H>
      <Choices
        options={['System', 'Light', 'Dark']}
        value={p.theme}
        set={(theme) => patch({ theme })}
      />
      <Small>
        System follows daylight and sunset. Light and Dark keep your chosen colours all day.
      </Small>
      <View style={s.wrap}>
        {['#186248', '#37527e', '#873c4e', '#664c84'].map((a, i) => (
          <Chip
            key={a}
            label={['Pine', 'Lake', 'Rose', 'Iris'][i]}
            active={p.accent === a}
            color={a}
            on={() => patch({ accent: a })}
          />
        ))}
      </View>
      <Chip label="Calendar dates" active={p.labels} on={() => patch({ labels: !p.labels })} />
      <H size={22}>Flower palette</H>
      <Choices
        options={['Meadow', 'Sunset', 'Lilac']}
        value={p.palette}
        set={(palette) => patch({ palette })}
      />
      <H size={22}>Paper</H>
      <Choices
        options={['Ivory', 'Blush', 'Linen']}
        value={p.paper}
        set={(paper) => patch({ paper })}
      />
      <H size={22}>Headings</H>
      <Choices
        options={['Fraunces', 'Body', 'Kalam']}
        value={p.font}
        set={(font) => patch({ font })}
      />
      <H size={22}>Default book style</H>
      <Choices options={themes} value={p.style} set={(style) => patch({ style })} />
    </>
  )
}
export function Reminders() {
  const { j, update, today, back, guard } = useApp(),
    [p, set] = useState(j.prefs),
    patch = (v: Partial<Prefs>) => set({ ...p, ...v }),
    demo = j.id === 'sample'
  useDiscard(j.prefs !== p)
  const validPrefs =
    [p.time, p.quietFrom, p.quietTo].every(validTime) &&
    [p.paused, p.birthday, p.anniversary].every((d) => !d || valid(d))
  return (
    <>
      <H>A gentle nudge</H>
      <Small>
        {demo
          ? 'Sample mode won’t schedule device alerts.'
          : 'Local alerts are optional. Notification text never includes your memories. Open the app every few weeks to refresh the next 45 days. Sealed letters always tell you when they open.'}
      </Small>
      <Chip label="Device reminders" active={p.alerts} on={() => patch({ alerts: !p.alerts })} />
      <View style={s.wrap}>
        {['Daily', 'Sunday', 'Monthly', 'On this day'].map((e) => (
          <Chip
            key={e}
            label={e}
            active={p.events.includes(e)}
            on={() => patch({ events: toggle(p.events, e) })}
          />
        ))}
      </View>
      <TimeField label="Remind me at" value={p.time} set={(time) => patch({ time })} />
      <View style={s.wrap}>
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((v, i) => (
          <Chip
            key={v}
            label={v}
            active={p.weekdays.includes(i)}
            on={() => patch({ weekdays: toggle(p.weekdays, i) })}
          />
        ))}
      </View>
      {!demo && j.entries.length >= 3 && (
        <Button
          label="Suggest a time from my saves"
          kind="link"
          on={() =>
            confirm(
              'Use your save times?',
              'Only the hours of your recent saves are read on this device. You can edit the time before saving.',
              () => {
                const hours = j.entries
                  .slice(-30)
                  .map((e) => new Date(e.created).getHours())
                  .sort((a, b) => a - b)
                patch({
                  time: String(hours[Math.floor(hours.length / 2)]).padStart(2, '0') + ':00',
                })
              },
            )
          }
        />
      )}
      <Chip
        label="Skip daily reminder after saving"
        active={p.skip}
        on={() => patch({ skip: !p.skip })}
      />
      <View style={s.row}>
        <Field
          label="Quiet from"
          style={s.grow}
          value={p.quietFrom}
          set={(quietFrom) => patch({ quietFrom })}
        />
        <Field
          label="Until"
          style={s.grow}
          value={p.quietTo}
          set={(quietTo) => patch({ quietTo })}
        />
      </View>
      <DayField
        label="Pause until"
        clear
        value={p.paused || ''}
        min={today}
        pick={(paused) => patch({ paused })}
      />
      <DayField
        label="Birthday"
        clear
        value={p.birthday || ''}
        max={today}
        pick={(birthday) => patch({ birthday })}
      />
      <DayField
        label="Anniversary"
        clear
        value={p.anniversary || ''}
        max={today}
        pick={(anniversary) => patch({ anniversary })}
      />
      {!validPrefs && <Small>Use 24-hour times and full dates, or clear optional dates.</Small>}
      {!demo && emailAvailable() && <Email />}
      <Button
        disabled={!validPrefs}
        label="Save reminders"
        on={() =>
          run(async () => {
            const granted = p.alerts && !demo ? await allow() : false
            if (p.alerts && !granted && !demo)
              message('Device alerts are off', 'Letters still open inside LittleDays.')
            update({ ...j, prefs: { ...p, alerts: granted } })
            guard()
            back()
          })
        }
      />
    </>
  )
}
export function Privacy() {
  const { j, update, today, go } = useApp(),
    [pin, set] = useState(''),
    [again, repeat] = useState(''),
    [old, current] = useState(''),
    [face, enable] = useState(false),
    [active, lock] = useState(hasLock)
  const hidden = j.entries.filter((e) => e.hidden || (e.snooze && e.snooze > today))
  return (
    <>
      <H>Only for you</H>
      <Small>
        Hidden entries stay in the calendar and your private archive. They won’t appear in search,
        books, widgets or suggestions. Shared copies must be revoked separately.
      </Small>
      {j.id === 'personal' && Platform.OS !== 'web' && (
        <Box>
          <H size={22}>Device lock</H>
          <Small>
            This passcode protects the app on this device. It cannot be recovered through your
            backup account. Keep a separate export.
          </Small>
          {active && <Field label="Current passcode" value={old} set={current} secure />}
          <Field label="New passcode · 6+ characters" secure value={pin} set={set} />
          <Field label="Repeat passcode" secure value={again} set={repeat} />
          <Chip label="Use available biometrics" active={face} on={() => enable(!face)} />
          <Button
            label="Save lock"
            disabled={pin.length < 6 || pin !== again}
            on={() => {
              if (active && !check(old)) return message('Check your current passcode')
              setLock(pin, face)
              lock(true)
              set('')
              repeat('')
              current('')
              message('Passcode saved')
            }}
          />
          {active && (
            <Button
              label={profileEmail() ? 'Remove profile and turn off lock' : 'Turn off lock'}
              kind="link"
              on={() => {
                if (!check(old)) return message('Check your passcode')
                confirm(
                  'Remove device lock?',
                  'Your local memories will remain on this phone. The profile and passcode will be removed.',
                  () => {
                    setLock('', false)
                    lock(false)
                    current('')
                  },
                )
              }}
            />
          )}
        </Box>
      )}
      <H size={22}>Hidden days</H>
      {j.sensitive.length ? (
        j.sensitive.map((d) => (
          <Row
            key={d}
            label={pretty(d)}
            hint="Tap to allow in recaps"
            on={() => update({ ...j, sensitive: toggle(j.sensitive, d) })}
          />
        ))
      ) : (
        <Small>Open any saved day to hide it from recaps.</Small>
      )}
      {hidden.map((e) => (
        <Row
          key={e.id}
          label={pretty(e.date)}
          hint="Return this memory to recaps"
          on={() => update(save(j, { ...e, hidden: false, snooze: undefined }, today))}
        />
      ))}
      {j.letters
        .filter((l) => l.hidden)
        .map((l) => (
          <Row
            key={l.id}
            label={'Unhide letter · ' + pretty(l.written)}
            on={() =>
              update({
                ...j,
                letters: j.letters.map((x) => (x === l ? { ...l, hidden: false } : x)),
              })
            }
          />
        ))}
      <Button label="Export or delete journal" kind="soft" on={() => go('Account and export')} />
    </>
  )
}
function DeviceProfile() {
  const { signOut, go } = useApp()
  const [email, identify] = useState(''),
    [pin, enter] = useState(''),
    [repeat, retype] = useState('')
  const [profile, show] = useState(profileEmail),
    [expanded, expand] = useState(false)
  const existing = hasLock()
  function register() {
    const address = email.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address) || address.length > 254)
      return message('Check your email address')
    if (existing ? !check(pin) : pin.trim().length < 6 || pin !== repeat)
      return message(
        existing ? 'Check your passcode' : 'Use at least six characters and repeat your passcode',
      )
    try {
      if (!existing) setLock(pin, false)
      setEmail(address)
      show(address)
      enter('')
      retype('')
      identify('')
    } catch {
      message('Couldn’t save your profile', 'Check available storage and device lock settings.')
    }
  }
  return (
    <Box>
      <H size={22}>{profile ? 'Signed in on this phone' : 'Device lock profile'}</H>
      {profile ? (
        <>
          <T bold>{profile}</T>
          <Small>Signing out locks your journal here. Your memories stay on this phone.</Small>
          <Button label="Lock local profile" on={signOut} />
          <Button kind="link" label="Manage passcode and profile" on={() => go('Privacy')} />
        </>
      ) : (
        <>
          <Small>
            One local profile for this journal. Email is your sign-in name. No email is sent or
            verified. There’s no cloud sync or passcode reset.
          </Small>
          {expanded && (
            <>
              <Field email label="Profile email" value={email} set={identify} />
              <Field
                label={existing ? 'Current passcode' : 'Choose a passcode · 6+ characters'}
                secure
                value={pin}
                set={enter}
              />
              {!existing && <Field label="Repeat passcode" secure value={repeat} set={retype} />}
              <Small>Keep your sign-in details safe. You’ll need them each time you return.</Small>
            </>
          )}
          <Button
            label={expanded ? 'Create device profile' : 'Sign up with email'}
            on={() => (expanded ? register() : expand(true))}
          />
        </>
      )}
    </Box>
  )
}

export function Account() {
  const a = useApp(),
    { j, mode, update } = a,
    [name, set] = useState(''),
    [password, pass] = useState(''),
    [auth, login] = useState(!!token()),
    [info, status] = useState(''),
    [working, busy] = useState(false),
    demo = j.id === 'sample'
  function replace(next: Journal) {
    confirm(
      'Replace your local journal?',
      'Export first. This replaces all local memories, reminders, gift drafts and saved editions. Existing remote backups are unchanged.',
      () => {
        update(next)
        put('backup', '')
        if (emailAvailable() && get('mailConsent')) {
          put('mailConsent', '')
          api('mailStop').catch(() =>
            message(
              'Email reminders may still be active',
              'Reconnect and choose Stop email reminders.',
            ),
          )
        }
        mode(next.id)
        purge(j, next)
      },
      'Replace',
    )
  }
  function clearSession() {
    session('')
    login(false)
    put('mailConsent', '')
    put('accountName', '')
    put('backup', '')
    pass('')
    set('')
  }
  async function request(path: string) {
    busy(true)
    status('Connecting…')
    try {
      const request = api(
        path,
        path === 'backup'
          ? { archive: fromByteArray(await archive(j)) }
          : ['register', 'login'].includes(path)
            ? { name, password }
            : {},
      )
      if (path === 'logout') {
        clearSession()
        status('Signed out on this device.')
        void request.catch(() =>
          status('Signed out here. Couldn’t reach the server to close the remote session.'),
        )
        return
      }
      const res = await request
      if (res.token) {
        session(res.token)
        put('accountName', name.trim().toLowerCase())
        login(true)
        pass('')
      }
      if (path === 'backup') put('backup', new Date().toLocaleString())
      if (path === 'restore') replace(restore(toByteArray(res.archive)))
      if (path === 'delete') clearSession()
      status(path === 'backup' ? 'Backup complete.' : 'Done.')
    } catch {
      status(
        'Request failed. Check account details and connection, then retry. Local changes are safe.',
      )
    } finally {
      busy(false)
    }
  }
  return (
    <>
      {!demo && Platform.OS === 'android' && <GoogleProfile />}
      {!demo && Platform.OS !== 'web' && <DeviceProfile />}
      <H>Yours to keep</H>
      <Small>
        On this device · {quantity(j.entries.length, 'moment')}. Uninstalling can erase local data.
        Export a copy before changing phones.
      </Small>
      <Button
        label="Export free archive"
        icon={Download}
        on={() =>
          confirm(
            'Export all private data?',
            'This unencrypted ZIP includes hidden entries, sealed letters, media and locations. Save it somewhere private.',
            () => run(() => exportAll(j)),
            'Export',
          )
        }
      />
      {!demo && (
        <Button
          label="Import a LittleDays archive"
          kind="soft"
          on={() =>
            run(async () => {
              const next = await importAll()
              if (next) replace(next)
            })
          }
        />
      )}
      <H size={22}>Private backup</H>
      {demo ? (
        <Small>Cloud access is disabled for sample memories.</Small>
      ) : !configured ? (
        <Small>No backup server is connected. Use a ZIP archive to move your journal.</Small>
      ) : (
        <Box>
          <Small>
            Manual backup replaces the previous copy on the configured server. The server can read
            it. Local changes stay here until you choose to back up again.
          </Small>
          {auth ? (
            <>
              <Button
                disabled={working}
                label="Back up now"
                on={() =>
                  confirm(
                    'Upload your journal?',
                    'Includes hidden and sealed records and saved media.',
                    () => request('backup'),
                  )
                }
              />
              <Button
                disabled={working}
                label="Restore backup"
                kind="soft"
                on={() => request('restore')}
              />
              <Button
                label="Sign out of backup"
                disabled={working}
                kind="link"
                on={() => request('logout')}
              />
              <Button
                kind="danger"
                label="Delete account"
                on={() =>
                  confirm(
                    'Delete account and all remote data?',
                    'Export first. Your local journal stays. Remote backup, links and spaces you own will be deleted.',
                    () => request('delete'),
                    'Delete',
                  )
                }
              />
            </>
          ) : (
            <>
              <Field email label="Email or existing account name" value={name} set={set} />
              <Field label="Password · 12+ characters" secure value={password} set={pass} />
              <Button disabled={working} label="Sign in" on={() => request('login')} />
              <Button
                disabled={working}
                kind="soft"
                label="Create account"
                on={() => request('register')}
              />
            </>
          )}
          <T>{info}</T>
        </Box>
      )}
      {!demo && <Button kind="danger" label="Clear local journal" on={() => replace(empty())} />}
    </>
  )
}
export function Widgets() {
  const { j, today, update } = useApp(),
    items = visible(j, today),
    selected = items.find((e) => e.id === j.prefs.widget)
  return (
    <>
      <Meadow period={month(today)} days={dates(items, month(today))} />
      <Small>
        Garden shows your bloom count. Capture opens a new entry. Moment shows no words until you
        choose them below.
      </Small>
      <H size={22}>Moment preview</H>
      <Box>
        <T>{selected?.text.slice(0, 60) || 'Your private journal'}</T>
      </Box>
      <Small>
        Long-press your Home screen, choose Widgets, then find LittleDays. Selected text is visible
        even when the journal is locked.
      </Small>
      {j.id === 'personal' && (
        <>
          <Button
            label="Remove preview"
            kind="soft"
            on={() => update({ ...j, prefs: { ...j.prefs, widget: undefined } })}
          />
          <Results
            items={items.filter((e) => !!e.text)}
            on={(e) =>
              confirm(
                'Display on your home screen?',
                e.text.slice(0, 60),
                () => update({ ...j, prefs: { ...j.prefs, widget: e.id } }),
                'Show',
              )
            }
          />
        </>
      )}
    </>
  )
}
export function Writing() {
  const { j, today, update, m } = useApp(),
    items = pages(j, m, today).filter((e) => !!e.text),
    [choice, select] = useState<string[]>([]),
    [draft, set] = useState(''),
    [kind, type] = useState(''),
    [undo, remember] = useState<Journal>()
  const chosen = items.filter((e) => choice.includes(e.id))
  function suggest(k: string) {
    type(k)
    const words =
      chosen
        .map((e) => e.text)
        .join(' ')
        .toLowerCase()
        .match(/[\p{L}]{5,}/gu) || []
    set(
      k === 'Title'
        ? chosen[0].text.split(/\s+/).slice(0, 6).join(' ')
        : k === 'Tags'
          ? unique(words).slice(0, 4).join(', ')
          : k === 'Monthly story'
            ? chosen.map((e) => pretty(e.date, true) + ' — ' + e.text).join('\n\n')
            : moods
                .map((v) => [v, chosen.filter((e) => e.mood === v).length] as const)
                .filter(([, n]) => n)
                .map(([v, n]) => v + ' · ' + n)
                .join('\n') || 'No moods recorded.',
    )
  }
  return (
    <>
      <H>Find the words</H>
      <Small>
        Choose captions from {pretty(m)}. These simple suggestions use your words on this device. No
        external AI or photo processing.
      </Small>
      <View style={s.wrap}>
        {items.map((e) => (
          <Chip
            key={e.id}
            label={pretty(e.date, true) + ' · ' + e.text.slice(0, 16)}
            active={choice.includes(e.id)}
            on={() => {
              select(toggle(choice, e.id))
              set('')
            }}
          />
        ))}
      </View>
      {!!chosen.length && (
        <Choices
          options={
            chosen.length === 1
              ? ['Title', 'Tags', 'Monthly story', 'Moods']
              : ['Monthly story', 'Moods']
          }
          value={kind}
          set={suggest}
        />
      )}
      {!!draft && (
        <>
          <Field label="Review suggestion" value={draft} set={set} multi />
          <Button
            label={['Title', 'Tags'].includes(kind) ? 'Apply to memory' : 'Use as final reflection'}
            on={() => {
              remember(j)
              const e = chosen[0]
              update(
                ['Title', 'Tags'].includes(kind)
                  ? save(
                      j,
                      kind === 'Title'
                        ? { ...e, title: draft }
                        : {
                            ...e,
                            tags: unique([...e.tags, ...draft.split(',').map((v) => v.trim())]),
                          },
                      today,
                    )
                  : { ...j, designs: { ...j.designs, [m]: { ...j.designs[m], end: draft } } },
              )
              set('')
            }}
          />
          <Button label="Reject" kind="link" on={() => set('')} />
        </>
      )}
      <Transcript entries={pages(j, m, today)} />

      {undo && (
        <Button
          kind="soft"
          label="Undo suggestion"
          on={() => {
            update(undo)
            remember(undefined)
          }}
        />
      )}
    </>
  )
}
