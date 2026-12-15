const assert = require('node:assert/strict')
const test = require('node:test')
const ts = require('typescript'),
  fs = require('fs')
function load(name, imports) {
  const raw = fs.readFileSync('src/' + name + '.ts', 'utf8')
  const js = ts.transpileModule(raw, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText
  const out = {}
  new Function('exports', 'require', 'process', js)(out, (id) => imports[id], {
    env: { EXPO_PUBLIC_REVENUECAT_PLUS_ID: 'littledays_pro' },
  })
  return out
}
const plan = (packageType, id) => ({ packageType, product: { identifier: id } })
const month = plan('MONTHLY', 'monthly'),
  year = plan('ANNUAL', 'annual'),
  life = plan('LIFETIME', 'lifetime')
const customer = (p, expiry) => ({
  entitlements: {
    active: p
      ? {
          littledays_pro: {
            productIdentifier: p.product.identifier,
            expirationDate: expiry || null,
          },
        }
      : {},
  },
  activeSubscriptions: [],
  allPurchasedProductIdentifiers: [],
})
function setup() {
  const map = new Map(),
    state = {
      id: '',
      user: 'A',
      purchases: 0,
      restores: 0,
      info: customer(),
      debug: true,
      valid: true,
    }
  const store = { get: (k) => map.get(k), put: (k, v) => map.set(k, v) }
  const providers = {
    settings: () => ({ key: 'test_mock', client: 'fixture' }),
    buyer: () => state.account,
    publishBuyer: (a) => (state.account = a),
    testStoreAllowed: () => state.debug,
  }
  const rc = {
    configure: ({ appUserID }) => {
      state.id = appUserID
    },
    getAppUserID: async () => state.id,
    logIn: async (id) => {
      if (!state.rejectLogin) state.id = id
    },
    isAnonymous: async () => !state.id,
    logOut: async () => {
      state.id = ''
    },
    getCustomerInfo: async () => state.info,
    restorePurchases: async () => {
      state.restores++
      return state.info
    },
    invalidateCustomerInfoCache: async () => {},
    getOfferings: async () => ({
      current: { availablePackages: [month, year, life, plan('CUSTOM', 'other')] },
    }),
    purchasePackage: async (p) => {
      state.purchases++
      if (state.error) throw state.error
      return { customerInfo: state.after || customer(p) }
    },
  }
  const billing = load('billing', {
    'react-native-purchases': { __esModule: true, default: rc },
    './providers': providers,
    './store': store,
    './ledger': load('ledger', {}),
  })
  const response = async () =>
    state.cancel
      ? { type: 'cancelled' }
      : { type: 'success', data: { user: { id: state.user }, idToken: 'fixture' } }
  const account = load('account', {
    'react-native': { Platform: { OS: 'android' } },
    'expo-modules-core': { requireNativeModule: () => ({ verifyGoogle: async () => state.valid }) },
    'expo-secure-store': { getItem: (k) => map.get(k) ?? null, setItem: store.put },
    './store': store,
    './providers': providers,
    './billing': billing,
    '@react-native-google-signin/google-signin': {
      GoogleSignin: {
        configure() {},
        hasPlayServices: async () => true,
        signIn: response,
        signInSilently: response,
        signOut: async () => {},
        getCurrentUser: () => ({ user: { id: state.user } }),
      },
    },
  })
  return { state, rc, billing, account, map }
}
test('buyer transition fails closed when Google B cannot attach to RevenueCat', async () => {
  const { account, billing: b, state: s } = setup()
  await account.signIn()
  assert.equal(s.id, 'google:A')
  await b.buyPlan(month)
  await account.signOut()
  assert.equal(b.snapshot(), undefined)
  s.user = 'B'
  s.rejectLogin = true
  await assert.rejects(account.signIn(), /identity/)
  await assert.rejects(b.buyPlan(year), /signed-out/)
  s.rejectLogin = false
  await account.signIn()
  assert.equal(s.id, 'google:B')
  assert.equal(b.snapshot(), undefined)
})
test('old profile needs matching native silent login, cancellation and invalid identity do not log in', async () => {
  const { account, state: s, map } = setup()
  map.set('account', JSON.stringify({ id: 'B' }))
  await account.resumeGoogle()
  assert.equal(s.account, null)
  s.cancel = true
  await account.signIn()
  assert.equal(s.account, null)
  s.cancel = false
  s.valid = false
  await assert.rejects(account.signIn())
  assert.equal(s.account, null)
  s.valid = true
  s.user = 'B'
  await account.resumeGoogle()
  assert.equal(s.id, 'google:B')
})
test('non-debug build never initializes Test Store', async () => {
  const { account, state: s } = setup()
  s.debug = false
  await assert.rejects(account.signIn(), /debug/)
  assert.equal(s.id, '')
})
test('all active plans prevent overlapping purchases, status checks never restore', async () => {
  const { account, state: s, billing: b } = setup()
  await account.signIn()
  assert.deepEqual(await b.plans(), [month, year, life])
  for (const p of [month, year, life]) {
    s.info = customer(p)
    assert.ok(b.active(await b.refresh()))
    for (const next of [month, year, life]) assert.equal(await b.buyPlan(next), 'owned')
  }
  assert.equal(s.purchases, 0)
  assert.equal(s.restores, 0)
  assert.equal(b.active(customer(month, '2020-01-01T00:00:00Z')), undefined)
})
test('unconfirmed payments and mismatched products are not success or cancellation', async () => {
  for (const result of [customer(), customer(year)]) {
    const { account, state: s, billing: b } = setup()
    await account.signIn()
    s.after = result
    assert.equal(await b.buyPlan(month), 'unconfirmed')
  }
})
test('decline, cancellation, delayed approval, interruption and recovery', async () => {
  const { account, state: s, billing: b } = setup()
  await account.signIn()
  s.error = { code: '1' }
  assert.equal(await b.buyPlan(month), 'cancelled')
  s.error = { code: '5' }
  assert.equal(await b.buyPlan(month), 'declined')
  s.error = { code: '20' }
  assert.equal(await b.buyPlan(month), 'pending')
  s.error = null
  assert.equal(await b.buyPlan(year), 'pending')
  assert.equal(s.purchases, 3)
  s.info = customer(month)
  assert.ok(b.active(await b.restore()))
  assert.equal(s.restores, 1)
  assert.equal(b.waiting(), '')
  s.info = customer()
  s.error = { code: '10' }
  await assert.rejects(b.buyPlan(year))
  assert.equal(await b.buyPlan(year), 'pending')
  await b.closeFailed()
  s.error = null
  assert.equal(await b.buyPlan(year), 'bought')
})
test('two concurrent taps start at most one purchase', async () => {
  const { account, billing: b, state: s } = setup()
  await account.signIn()
  const results = await Promise.allSettled([b.buyPlan(month), b.buyPlan(month)])
  assert.equal(s.purchases, 1)
  assert.equal(results[0].value, 'bought')
  assert.match(results[1].reason.message, /busy/)
})
test('RevenueCat simulated failure clears the order and allows immediate retry', async () => {
  const { account, billing, state } = setup()
  await account.signIn()
  state.error = { code: '42', userCancelled: false }
  assert.equal(await billing.buyPlan(month), 'declined')
  assert.equal(billing.waiting(), '')
  assert.equal(billing.active(billing.snapshot()), undefined)
  state.error = null
  assert.equal(await billing.buyPlan(month), 'bought')
  assert.equal(state.purchases, 2)
  assert.equal(state.restores, 0)
})
