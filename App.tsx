import { SlimBar } from './src/design/Garden'
import { Flow } from './src/design/Flow'
import { Intro } from './src/design/Intro'
import { useForecast } from './src/scene/service'
import { memoryMoment } from './src/scene/weather'
import { BlurTargetView } from 'expo-blur'
import { useSharedValue } from 'react-native-reanimated'
import { SceneBackground, Sky, useSaver, useActivity } from './src/scene/Scene'
import { sceneOf, momentAt, sceneInfo } from './src/scene/moment'
import { ThemeStage, ThemesButton } from './src/design/Themes'
import React, { useState, useEffect, useRef, useCallback } from 'react'
import {
  View,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  AppState,
  BackHandler,
  Linking,
} from 'react-native'
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context'
import { StatusBar } from 'expo-status-bar'
import { useFonts } from 'expo-font'
import { ReminderBell } from './src/design/ReminderBell'
import { ChevronLeft, Search, X, Compass } from 'lucide-react-native'
import {
  State,
  Theme,
  light,
  dark,
  T,
  H,
  Button,
  Tool,
  Field,
  s,
  run,
  message,
  confirm,
  type Route,
  type Control,
} from './src/ui'
import { iso, pad, month, type Journal } from './src/journal'
import { get, put, persist, journal, retain } from './src/store'
import {
  profileEmail,
  biometricEnabled,
  hasLock,
  check,
  unlock,
  protect,
  refresh,
  listen,
} from './src/device'
import { Welcome, Home, Archive, Saved, Logo } from './src/Home'
import { Toasts } from './src/design/Toast'
import { resumeGoogle } from './src/account'
import { Pro } from './src/Pro'
import { Celebrate } from './src/design/Celebrate'
import { Crystal } from './src/design/Crystal'
import { Composer, Day, Importer, filesToEntries } from './src/compose'
import {
  Explore,
  Letters,
  Write,
  ReadLetter,
  Find,
  Collections,
  Places,
  Moods,
  Compare,
} from './src/Explore'
import { Books, Reader, Designer, Edition } from './src/Books'
import { Postcard, Film } from './src/Studio'
import { You, Reminders, Appearance, Privacy, Widgets, Account, Writing } from './src/Settings'
import { Sharing, Spaces, Gift } from './src/Connected'
import { Design, useReduce, Squish as Pressable, Loader } from './src/design/base'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
const PageScroll = ScrollView
import { Feel } from './src/feel/Feel'
import { sound } from './src/feel/sound'
import { feel } from './src/feel/haptics'
import { Family } from './src/Family'
import { Incoming } from './src/Incoming'
// TEST COPY ONLY: the pretend-date switch (src/testClock.tsx). Only a build made with
// build230.ps1 -Review sets this flag; every other build leaves the file out entirely.
const testClock: typeof import('./src/testClock') | null =
  process.env.EXPO_PUBLIC_LD_TEST_CLOCK === '1' ? require('./src/testClock') : null
const useTestDay = testClock ? testClock.useTestDay : () => ''
const routes: Record<string, React.ComponentType> = {
  Welcome,
  Home,
  Explore,
  Books,
  You,
  'Monthly garden': () => <Home garden />,
  Garden: () => <Home garden />,
  'Garden archive': Archive,
  'Customise month': Customise,
  'Web book preview': WebBookPreview,
  'Add a memory': Composer,
  'Edit memory': Composer,
  Memories: Day,
  'Photo import': Importer,
  Saved,
  'Time capsules': Letters,
  'Open a letter': ReadLetter,
  'Write a letter': Write,
  'Then and now': Compare,
  Search: Find,
  Collections,
  Places,
  'Mood history': Moods,
  Reader,
  'Book designer': Designer,
  'Print edition': Edition,
  'Physical book': Edition,
  Postcard,
  Film,
  Reminders,
  Appearance,
  Feel,
  Privacy,
  Widgets,
  'Writing tools': Writing,
  'Account and export': Account,
  Pro,
  'Private sharing': Sharing,
  'Shared spaces': Spaces,
  'Gift a year': Gift,
  'Family letters': Family,
}
import { Dock, tabs } from './src/design/Dock'
import { PullRefresh } from './src/design/PullRefresh'
import { Customise } from './src/month/Customise'
import { WebBookPreview } from './src/webbook/Preview'
import { bookFonts } from './src/fonts'
import * as SplashScreen from 'expo-splash-screen'
// Keep the native splash (same book mark as the intro) until fonts are ready,
// so no loading placeholder flashes between the splash and the intro.
SplashScreen.preventAutoHideAsync().catch(() => {})
import { toast } from './src/design/Toast'
export default function App() {
  const [loaded, error] = useFonts({ ...bookFonts,
    Fraunces: require('@expo-google-fonts/fraunces/500Medium/Fraunces_500Medium.ttf'),
    Body: require('@expo-google-fonts/nunito-sans/400Regular/NunitoSans_400Regular.ttf'),
    Bold: require('@expo-google-fonts/nunito-sans/700Bold/NunitoSans_700Bold.ttf'),
    Kalam: require('@expo-google-fonts/kalam/400Regular/Kalam_400Regular.ttf'),
  })
  const ready = !!(loaded || error)
  useEffect(() => {
    // Never hold the splash for long, even if a font stalls.
    const safety = setTimeout(() => SplashScreen.hideAsync().catch(() => {}), 4000)
    if (ready) SplashScreen.hideAsync().catch(() => {})
    return () => clearTimeout(safety)
  }, [ready])
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: '#0f1912' }}>
      <SafeAreaProvider>
        {ready ? (
          <JournalApp />
        ) : Platform.OS === 'web' ? (
          <View style={{ flex: 1, justifyContent: 'center' }}>
            <Loader />
            <Loader shimmer />
          </View>
        ) : (
          <View style={{ flex: 1, backgroundColor: '#0f1912' }} />
        )}
      </SafeAreaProvider>
    </GestureHandlerRootView>
  )
}
function JournalApp() {
  const [locked, lock] = useState(hasLock),
    [pin, enter] = useState(''),
    [email, identify] = useState(''),
    [pending, link] = useState(''),
    [clock, tick] = useState(new Date()),
    [mode, setMode] = useState(() => get('mode') || ''),
    pretend = useTestDay()
  const [j, set] = useState<Journal>(() => journal(mode || 'personal'))
  const sample = j.id === 'sample',
    today = sample ? '2026-12-14' : pretend || iso(clock),
    now = today + 'T' + (sample ? '12:00' : pad(clock.getHours()) + ':' + pad(clock.getMinutes()))
  const [m, setM] = useState(month(today)),
    [stack, nav] = useState<Route[]>([{ name: mode ? 'Home' : 'Welcome' }])
  const guardRef = useRef<(() => void) | undefined>(undefined),
    r = stack[stack.length - 1],
    name = r.name,
    top = tabs.includes(name)
  const account = locked ? profileEmail() : ''
  const target = useRef<React.ElementRef<typeof BlurTargetView>>(null),
    y = useSharedValue(0),
    activity = useActivity(),
    saver = useSaver()
  const { place, weather } = useForecast(j, today, activity.active && !locked && !!mode, (v) => {
    try {
      persist(v)
      set(v)
    } catch {
      /* Best-effort weather never blocks a saved entry. */
    }
  })
  const historical = name === 'Memories' ? j.entries.find((e) => e.date === r.date) : undefined
  const moment = historical
    ? memoryMoment(historical, place)
    : momentAt(sample ? new Date(2026, 11, 14, 12) : clock, weather?.weatherKind, place)
  // "System" follows the sky: day scenes by day, the night scene after sunset.
  // Following the phone's dark mode here would hide every daytime scene for
  // the many people who keep dark mode on all the time. Only an explicit
  // "Dark" choice keeps the app in night colours.
  const darkPref = j.prefs.theme === 'Dark'
  // Themes: a picked backdrop (or the one being previewed in the drawer). A
  // memory's own page keeps the sky recorded with it.
  const [previewScene, setPreviewScene] = useState<string | undefined>(),
    scene = historical ? undefined : sceneInfo(previewScene ?? j.prefs.scene)
  // Dark darkens the colours only; the painted sky still follows the real time.
  const isDark =
    darkPref || (j.prefs.theme !== 'Light' && (scene ? !!scene.night : moment.phase === 'night')),
    c = {
      ...(isDark ? dark : light),
      action: j.prefs.accent,
      font: j.prefs.font,
      bg: isDark
        ? dark.bg
        : j.prefs.paper === 'Blush'
          ? '#fff7f5'
          : j.prefs.paper === 'Linen'
            ? '#f7f3e7'
            : light.bg,
    }
  const reduced = useReduce(j.prefs.reduce)
  useEffect(() => {
    feel.enable(j.prefs.vibration !== false)
    sound.configure(
      j.prefs.sounds !== false,
      !!j.prefs.ambience && activity.active && !locked,
      moment.weather === 'rain' ? 'rain' : moment.phase === 'night' ? 'crickets' : 'wind',
    )
  }, [j.prefs, activity.active, locked, moment.weather, moment.phase])
  const guard = useCallback((fn?: () => void) => {
    guardRef.current = fn
  }, [])
  const root = useCallback((name: string, data: Omit<Route, 'name'> = {}) => {
    guard()
    if (data.newDay !== undefined) offsets.current.Home = offsets.current.Garden = 0
    nav([{ name, ...data }])
  }, [])
  const go: Control['go'] = useCallback((name, data = {}, replace = false) => {
    guard()
    nav((old) => [...old.slice(0, replace ? -1 : old.length), { name, ...data }])
  }, [])
  const back = useCallback(() => {
    if (guardRef.current) return guardRef.current()
    nav((old) => (old.length === 1 ? [{ name: mode ? 'Home' : 'Welcome' }] : old.slice(0, -1)))
  }, [mode])
  function switchMode(key: string) {
    put('mode', key)
    setMode(key)
    set(journal(key || 'personal'))
    setM(month(key === 'sample' ? '2026-12-14' : iso()))
    root(key ? 'Home' : 'Welcome')
  }
  const activeRoute = useRef(r)
  activeRoute.current = r
  const a: Control = {
    j,
    today,
    now,
    r,
    m,
    setM,
    update: (value) => {
      try {
        persist(value)
        set(value)
      } catch {
        message('Couldn’t save', 'Free up device storage, then try again.')
        throw Error('Storage unavailable')
      }
    },
    go,
    root,
    back,
    mode: switchMode,
    signOut: () => {
      if (!hasLock()) return
      root('Home')
      enter('')
      identify('')
      lock(true)
    },
    guard: (fn) => {
      if (activeRoute.current === r) guard(fn)
    },
    open: (e) => go('Memories', { date: e.date }),
  }
  useEffect(() => {
    if (hasLock()) protect(true)
    void resumeGoogle()
    const uri = (value: string) => {
      if (value.startsWith('littledays://')) link(value.slice('littledays://'.length))
    }
    void Linking.getInitialURL().then((x) => x && uri(x))
    const urls = Linking.addEventListener('url', (e) => uri(e.url)),
      off = listen(link)
    const timer = setInterval(() => tick(new Date()), 30000)
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background' && hasLock()) {
        enter('')
        identify('')
        lock(true)
      }
      if (state === 'active') {
        tick(new Date())
        void resumeGoogle()
      }
    })
    return () => {
      clearInterval(timer)
      sub.remove()
      urls.remove()
      off()
    }
  }, [])
  useEffect(() => {
    if (locked || !pending || guardRef.current) return
    if (!mode || sample) {
      switchMode('personal')
      return
    }
    link('')
    const [target, key] = pending.split('/')
    if (target === 'letter') go('Open a letter', { key })
    else if (target === 'add') go('Add a memory')
    else if (target === 'garden') root('Garden')
    else if (target === 'moment') {
      const e = j.entries.find(
        (x) =>
          x.id === j.prefs.widget &&
          !x.hidden &&
          !j.sensitive.includes(x.date) &&
          (!x.snooze || x.snooze <= today),
      )
      if (e) a.open(e)
    } else if (target === 'books' || target === 'explore')
      root(target === 'books' ? 'Books' : 'Explore')
  }, [pending, locked, mode, name])
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (locked || (stack.length === 1 && ['Welcome', 'Home'].includes(name))) return false
      back()
      return true
    })
    return () => sub.remove()
  }, [stack, locked, back])
  const prev = useRef(month(today))
  useEffect(() => {
    if (prev.current !== month(today)) {
      setM(month(today))
      prev.current = month(today)
    }
  }, [today])
  useEffect(() => {
    refresh(j)?.catch(() =>
      message(
        'Reminders could not refresh',
        'Check notification permissions and your connection, then refresh reminders.',
      ),
    )
  }, [j, today])
  const live = momentAt(sample ? new Date(2026, 11, 14, 12) : clock, weather?.weatherKind, place)
  const widgetScene = sceneOf(live)
  useEffect(() => {
    if (activity.active && !locked && mode === 'personal') void refresh(j, widgetScene, true)
  }, [j, activity.active, locked, mode, widgetScene, clock.getHours()])
  /** Pull to refresh: re-read the active journal and the clock. Never replaces newer state. */
  const reload = useCallback(async () => {
    try {
      tick(new Date())
      const fresh = journal(mode || 'personal')
      set((old) => (old.id === fresh.id && JSON.stringify(old) !== JSON.stringify(fresh) ? fresh : old))
      await refresh(fresh)?.catch(() => {})
    } catch {
      toast('Couldn’t refresh', 'Your journal is unchanged. Pull again to retry.', 'error')
    }
  }, [mode])
  const Screen = routes[name],
    scroll = useRef<React.ElementRef<typeof PageScroll>>(null)

  const offsets = useRef<Record<string, number>>({})
  const pageKey = name + (r.key || '') + (r.date || '')
  const tab = (v: string) => (v === 'Add' ? go('Add a memory', { date: today }) : root(v))
  // Idle for 2 minutes, in the background or in battery saver: every looping
  // animation (fireflies, sway, glows) rests too, not only the painted sky.
  return (
    <Design.Provider value={{ dark: isDark, reduced: reduced || activity.still || saver, target }}>
      <Theme.Provider value={c}>
        <State.Provider value={a}>
          <Sky.Provider
            value={{ moment, y, pause: activity.pause, still: activity.still || saver || locked }}
          >
            <View
              onTouchStart={activity.touch}
              style={{ flex: 1, backgroundColor: c.bg, overflow: 'hidden' }}
            >
              <ThemeStage
                value={j.prefs.scene || 'auto'}
                preview={previewScene}
                onPreview={setPreviewScene}
                onApply={(id) => {
                  try {
                    a.update({ ...j, prefs: { ...j.prefs, scene: id } })
                  } catch {
                    /* update already told the person why. */
                  }
                }}
                disabled={locked || name === 'Welcome'}
              >
              <BlurTargetView ref={target} style={s.fill}>
                {!locked && (
                  <SceneBackground name={name} still={activity.still || saver} scene={scene?.id} />
                )}
              </BlurTargetView>
              <SafeAreaView style={{ flex: 1 }}>
                <StatusBar style={isDark ? 'light' : 'dark'} />
                <KeyboardAvoidingView
                  style={[s.grow, { width: '100%', maxWidth: 620, alignSelf: 'center' }]}
                  behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                >
                  {locked && (
                    <ScrollView
                      contentContainerStyle={[
                        s.stack,
                        { flexGrow: 1, justifyContent: 'center', padding: 28 },
                      ]}
                      keyboardShouldPersistTaps="handled"
                    >
                      <Logo />
                      {!!account && (
                        <>
                          <H size={26}>Welcome back</H>
                          <Field email label="Profile email" value={email} set={identify} />
                        </>
                      )}
                      <Field label="Enter your passcode" secure value={pin} set={enter} />
                      <Button
                        label={account ? 'Sign in' : 'Unlock'}
                        on={() => {
                          if (check(pin) && (!account || account === email.trim().toLowerCase())) {
                            identify('')
                            lock(false)
                          } else
                            message(
                              account ? 'Check your email and passcode' : 'Incorrect passcode',
                            )
                          enter('')
                        }}
                      />
                      {biometricEnabled() && (
                        <Button
                          kind="soft"
                          label="Use biometrics"
                          on={() =>
                            run(async () => {
                              if (await unlock()) lock(false)
                              else message('Use your passcode instead')
                            })
                          }
                        />
                      )}
                      {!!account && (
                        <T size={14}>
                          This profile is on this phone only. There is no email reset.
                        </T>
                      )}
                    </ScrollView>
                  )}
                  <View
                    style={{ flex: 1, display: locked ? 'none' : 'flex' }}
                    accessibilityElementsHidden={locked}
                    importantForAccessibility={locked ? 'no-hide-descendants' : 'auto'}
                  >
                    {!locked && (
                      <Incoming
                        onFiles={(files) => {
                          if (!mode || sample) switchMode('personal')
                          go('Photo import', { list: filesToEntries(files, iso()) })
                        }}
                      />
                    )}
                    {sample && (
                      <View
                        style={[
                          s.between,
                          { paddingHorizontal: 20, backgroundColor: c.tint, minHeight: 34 },
                        ]}
                      >
                        <T bold size={13}>
                          Sample journal · December 2026
                        </T>
                        <Pressable
                          accessibilityLabel="Exit sample journal"
                          hitSlop={8}
                          style={s.row}
                          onPress={() =>
                            guardRef.current
                              ? confirm('Exit sample?', 'Unsaved changes will be discarded.', () =>
                                  switchMode(''),
                                )
                              : switchMode('')
                          }
                        >
                          <T bold size={14}>
                            Exit
                          </T>
                          <X size={15} color={c.ink} />
                        </Pressable>
                      </View>
                    )}
                    <Flow depth={stack.length}>
                      {name !== 'Welcome' && (
                        <View
                          style={[s.between, { minHeight: 55, paddingHorizontal: top ? 20 : 10 }]}
                        >
                          {name === 'Home' && <SlimBar />}
                          {top ? (
                            <View style={[s.row, { gap: 10, flexShrink: 1 }]}>
                              <ThemesButton />
                              {name !== 'Home' && name !== 'Garden' && <H size={28}>{name}</H>}
                            </View>
                          ) : (
                            <Tool label="Back" icon={ChevronLeft} on={back} />
                          )}
                          {!top && (
                            <T bold size={17} style={{ textAlign: 'center', flexShrink: 1 }}>
                              {name}
                            </T>
                          )}
                          {top ? (
                            <Crystal radius={26} blur={24}>
                              <View style={{ flexDirection: 'row', paddingHorizontal: 2 }}>
                                {name !== 'Explore' && (
                                  <Tool label="Explore" on={() => go('Explore')} icon={Compass} />
                                )}
                                <Tool label="Search" on={() => go('Search')} icon={Search} />
                                <ReminderBell open={() => go('Reminders')} />
                              </View>
                            </Crystal>
                          ) : (
                            <View style={{ width: 44 }} />
                          )}
                        </View>
                      )}
                      <PullRefresh
                        enabled={['Home', 'Garden', 'Books'].includes(name) && !locked}
                        top={y}
                        refresh={reload}
                      >
                      <PageScroll
                        ref={scroll}
                        key={pageKey}
                        style={s.grow}
                        keyboardShouldPersistTaps="handled"
                        automaticallyAdjustKeyboardInsets
                        contentContainerStyle={{
                          gap: 16,
                          paddingHorizontal: 20,
                          paddingTop: top ? 4 : 10,
                          paddingBottom: top ? 120 : 32,
                        }}
                        onScroll={(e) => {
                          if (activeRoute.current !== r) return
                          y.value = e.nativeEvent.contentOffset.y
                          if (top) offsets.current[name] = e.nativeEvent.contentOffset.y
                        }}
                        scrollEventThrottle={16}
                        onLayout={() => {
                          if (activeRoute.current !== r) return
                          y.value = top ? offsets.current[name] || 0 : 0
                          if (top && offsets.current[name])
                            scroll.current?.scrollTo({ y: offsets.current[name], animated: false })
                        }}
                      >
                        <Screen />
                      </PageScroll>
                      </PullRefresh>
                    </Flow>
                    {top && <Dock name={name} tab={tab} />}
                  </View>
                </KeyboardAvoidingView>
              </SafeAreaView>
              </ThemeStage>
              <Intro />
              {!locked && <Celebrate />}
              {!locked && <Toasts />}
            </View>
          </Sky.Provider>
        </State.Provider>
      </Theme.Provider>
    </Design.Provider>
  )
}
