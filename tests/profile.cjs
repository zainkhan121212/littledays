// Exercise the real native profile component and storage adapter in memory.
// SecureStore, screen protection and React state are test doubles here.
const ts = require('typescript')
const fs = require('fs')
const test = require('node:test')
const assert = require('node:assert/strict')

function compile(path, imports, expose = '') {
  const js = ts.transpileModule(fs.readFileSync(path, 'utf8') + expose, {
    fileName: path,
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
    },
  }).outputText
  const out = {}
  new Function('require', 'exports', js)((id) => imports[id] || {}, out)
  return out
}

test('device profile validates, survives remount, signs out, and respects an existing device lock', () => {
  const data = new Map()
  let protectedScreen = false
  const platform = {
    'react-native': { Platform: { OS: 'android' } },
    'expo-secure-store': { getItem: (k) => data.get(k), setItem: (k, v) => data.set(k, v) },
    'expo-screen-capture': {
      preventScreenCaptureAsync: async () => {
        protectedScreen = true
      },
      allowScreenCaptureAsync: async () => {
        protectedScreen = false
      },
    },
  }
  const native = () => compile('src/device.ts', platform)
  const device = native()
  let at = 0,
    state = [],
    signedOut = false
  const controls = new Map()
  const jsx = (_, props) => {
    if (props.label) controls.set(props.label, props)
    return props
  }
  const ui = {
    useApp: () => ({
      signOut: () => {
        signedOut = true
      },
    }),
    message: () => {},
  }
  const { DeviceProfile } = compile(
    'src/Settings.tsx',
    {
      ...platform,
      './device': device,
      './ui': ui,
      'react/jsx-runtime': { jsx, jsxs: jsx },
      react: {
        useState: (initial) => {
          const i = at++
          if (!(i in state)) state[i] = typeof initial === 'function' ? initial() : initial
          return [
            state[i],
            (v) => {
              state[i] = v
            },
          ]
        },
      },
    },
    '\nexport { DeviceProfile }',
  )
  function form(label) {
    at = 0
    controls.clear()
    DeviceProfile()
    assert.ok(controls.has(label), label)
    return controls.get(label)
  }
  form('Sign up with email').on()
  form('Profile email').set('not an email')
  form('Choose a passcode · 6+ characters').set('fictional-1')
  form('Repeat passcode').set('fictional-1')
  form('Create device profile').on()
  assert.equal(device.hasLock(), false)
  form('Profile email').set(' Fern@EXAMPLE.org ')
  form('Repeat passcode').set('different')
  form('Create device profile').on()
  assert.equal(device.hasLock(), false)
  form('Repeat passcode').set('fictional-1')
  form('Create device profile').on()
  assert.equal(protectedScreen, true)
  assert.equal(native().profileEmail(), 'fern@example.org')
  state = []
  form('Lock local profile').on()
  assert.equal(signedOut, true)
  assert.ok(native().hasLock())
  assert.equal(native().check('fictional-1'), true)
  device.setLock('', false)
  assert.equal(protectedScreen, false)
  assert.equal(native().profileEmail(), '')
  state = []
  device.setLock('existing-test-pass', true)
  form('Sign up with email').on()
  form('Profile email').set('hello@example.org')
  form('Current passcode').set('existing-test-pass')
  form('Create device profile').on()
  assert.equal(native().profileEmail(), 'hello@example.org')
  assert.equal(native().biometricEnabled(), true)
})
