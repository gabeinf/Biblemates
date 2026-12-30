import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals'

const mockSdk = {
  configure: jest.fn(),
  getCustomerInfo: jest.fn<() => Promise<unknown>>(),
  checkTrialOrIntroductoryPriceEligibility: jest.fn<() => Promise<unknown>>(),
  getProducts: jest.fn<(ids: string[], category: string) => Promise<unknown[]>>(),
  purchaseStoreProduct: jest.fn<(product: unknown) => Promise<unknown>>(),
  purchaseSubscriptionOption: jest.fn<(option: unknown) => Promise<unknown>>(),
  restorePurchases: jest.fn<() => Promise<unknown>>(),
  logIn: jest.fn<(id: string) => Promise<unknown>>(),
  logOut: jest.fn<() => Promise<unknown>>(),
  isAnonymous: jest.fn<() => Promise<boolean>>(),
  getAppUserID: jest.fn<() => Promise<string>>(),
  invalidateCustomerInfoCache: jest.fn<() => Promise<void>>(),
  showManageSubscriptions: jest.fn<() => Promise<void>>(),
  addCustomerInfoUpdateListener: jest.fn(),
  removeCustomerInfoUpdateListener: jest.fn(),
}
jest.mock('react-native-purchases', () => ({
  __esModule: true,
  default: {
    ...mockSdk,
    INTRO_ELIGIBILITY_STATUS: { INTRO_ELIGIBILITY_STATUS_ELIGIBLE: 2 },
    PRODUCT_CATEGORY: { SUBSCRIPTION: 'SUBSCRIPTION' },
    PURCHASES_ERROR_CODE: { PAYMENT_PENDING_ERROR: 20 },
  },
}))

const env = { ...process.env }
beforeEach(() => {
  jest.resetModules()
  Object.values(mockSdk).forEach((f) => f.mockReset())
  mockSdk.getCustomerInfo.mockResolvedValue({ entitlements: { active: {} } })
})
afterEach(() => {
  process.env = { ...env }
})

const load = () => require('./purchases') as typeof import('./purchases')

function configure() {
  process.env.EXPO_PUBLIC_REVENUECAT_API_KEY = 'key'
  process.env.EXPO_PUBLIC_PRIVACY_URL = 'https://p.example'
}

describe('restore', () => {
  it('is false and never touches the SDK without an API key', async () => {
    delete process.env.EXPO_PUBLIC_REVENUECAT_API_KEY
    expect(await load().restore()).toBe(false)
    expect(mockSdk.configure).not.toHaveBeenCalled()
    expect(mockSdk.restorePurchases).not.toHaveBeenCalled()
  })

  it('is true only when the restore finds an active entitlement', async () => {
    configure()
    const { restore } = load()
    mockSdk.restorePurchases.mockResolvedValueOnce({ entitlements: { active: { pro: {} } } })
    expect(await restore()).toBe(true)
    mockSdk.restorePurchases.mockResolvedValueOnce({ entitlements: { active: {} } })
    expect(await restore()).toBe(false)
  })

  it('rethrows SDK failures so the caller can show them', async () => {
    configure()
    mockSdk.restorePurchases.mockRejectedValueOnce(new Error('offline'))
    await expect(load().restore()).rejects.toThrow('offline')
  })
})

describe('superwallStatus', () => {
  const info = (ids: string[]) =>
    ({ entitlements: { active: Object.fromEntries(ids.map((k) => [k, {}])) } }) as never
  it('mirrors the active RevenueCat entitlements', () => {
    const { superwallStatus } = load()
    expect(superwallStatus(info(['pro']))).toEqual({
      status: 'ACTIVE',
      entitlements: [{ id: 'pro', type: 'SERVICE_LEVEL' }],
    })
    expect(superwallStatus(info([]))).toEqual({ status: 'INACTIVE' })
    expect(superwallStatus(null)).toEqual({ status: 'INACTIVE' })
  })
})

describe('superwallPurchaseController', () => {
  const ios = { platform: 'ios', productId: 'pro_monthly' } as const
  const android = { platform: 'android', productId: 'pro', basePlanId: 'monthly' } as const
  const product = { identifier: 'pro_monthly' }

  it('fails without touching the SDK when there is no API key', async () => {
    delete process.env.EXPO_PUBLIC_REVENUECAT_API_KEY
    const c = load().superwallPurchaseController
    expect(await c.onPurchase(ios)).toEqual({
      type: 'failed',
      error: 'Purchases are not configured',
    })
    expect(await c.onPurchaseRestore()).toEqual({
      type: 'failed',
      error: 'Purchases are not configured',
    })
    expect(mockSdk.configure).not.toHaveBeenCalled()
  })

  it('buys the iOS product through RevenueCat', async () => {
    configure()
    mockSdk.getProducts.mockResolvedValue([product])
    expect(await load().superwallPurchaseController.onPurchase(ios)).toBeUndefined()
    expect(mockSdk.purchaseStoreProduct).toHaveBeenCalledWith(product)
  })

  it('passes the Family SKU from Superwall through to RevenueCat', async () => {
    configure()
    const productId = 'com.gabeinf.biblemates.pro.family.annual'
    const family = { identifier: productId }
    mockSdk.getProducts.mockResolvedValue([product, family])
    const controller = load().superwallPurchaseController
    expect(await controller.onPurchase({ ...ios, productId })).toBeUndefined()
    expect(mockSdk.getProducts).toHaveBeenCalledWith([productId], expect.anything())
    expect(mockSdk.purchaseStoreProduct).toHaveBeenCalledWith(family)
  })

  it('fails when RevenueCat has no such product', async () => {
    configure()
    mockSdk.getProducts.mockResolvedValue([])
    expect(await load().superwallPurchaseController.onPurchase(ios)).toEqual({
      type: 'failed',
      error: 'Product not found',
    })
  })

  it('maps cancel, pending and other errors to their own results', async () => {
    configure()
    const c = load().superwallPurchaseController
    mockSdk.getProducts.mockResolvedValue([product])
    mockSdk.purchaseStoreProduct.mockRejectedValueOnce({ userCancelled: true })
    expect(await c.onPurchase(ios)).toEqual({ type: 'cancelled' })
    mockSdk.purchaseStoreProduct.mockRejectedValueOnce({ code: 20 })
    expect(await c.onPurchase(ios)).toEqual({ type: 'pending' })
    mockSdk.purchaseStoreProduct.mockRejectedValueOnce(new Error('boom'))
    expect(await c.onPurchase(ios)).toEqual({ type: 'failed', error: 'boom' })
  })

  it('on Android buys exactly the base plan or offer the paywall chose', async () => {
    configure()
    const c = load().superwallPurchaseController
    const base = { id: 'monthly' }
    const trial = { id: 'monthly:trial' }
    mockSdk.getProducts.mockResolvedValue([
      { identifier: 'pro:monthly', subscriptionOptions: [trial, base] },
    ])
    await c.onPurchase(android)
    expect(mockSdk.purchaseSubscriptionOption).toHaveBeenLastCalledWith(base)
    await c.onPurchase({ ...android, offerId: 'trial' })
    expect(mockSdk.purchaseSubscriptionOption).toHaveBeenLastCalledWith(trial)
    expect(await c.onPurchase({ ...android, offerId: 'gone' })).toEqual({
      type: 'failed',
      error: 'Subscription option not found',
    })
  })

  it('restores through RevenueCat and reports failure', async () => {
    configure()
    const c = load().superwallPurchaseController
    mockSdk.restorePurchases.mockResolvedValueOnce({})
    expect(await c.onPurchaseRestore()).toBeUndefined()
    mockSdk.restorePurchases.mockRejectedValueOnce(new Error('offline'))
    expect(await c.onPurchaseRestore()).toEqual({ type: 'failed', error: 'offline' })
  })
})

describe('syncPurchasesUser', () => {
  it('does nothing without an API key', async () => {
    delete process.env.EXPO_PUBLIC_REVENUECAT_API_KEY
    await load().syncPurchasesUser('u1')
    expect(mockSdk.logIn).not.toHaveBeenCalled()
  })

  it('logs a user in, and only logs out a non-anonymous one', async () => {
    configure()
    const { syncPurchasesUser } = load()
    await syncPurchasesUser('u1')
    expect(mockSdk.logIn).toHaveBeenCalledWith('u1')
    mockSdk.isAnonymous.mockResolvedValueOnce(true)
    await syncPurchasesUser(null)
    expect(mockSdk.logOut).not.toHaveBeenCalled()
    mockSdk.isAnonymous.mockResolvedValueOnce(false)
    await syncPurchasesUser(null)
    expect(mockSdk.logOut).toHaveBeenCalledTimes(1)
  })
})

describe('who the purchase belongs to', () => {
  const buy = { platform: 'ios', productId: 'pro_monthly' } as const

  it('is the player signed in now, also when their sign-in never reached the store', async () => {
    configure()
    const { superwallPurchaseController: c, syncPurchasesUser } = load()
    mockSdk.getProducts.mockResolvedValue([{ identifier: 'pro_monthly' }])
    mockSdk.logIn.mockRejectedValueOnce(new Error('offline'))
    await expect(syncPurchasesUser('second')).rejects.toThrow('offline')
    mockSdk.getAppUserID.mockResolvedValue('first')
    await c.onPurchase(buy)
    expect(mockSdk.logIn).toHaveBeenLastCalledWith('second')
    expect(mockSdk.logIn.mock.invocationCallOrder.at(-1)).toBeLessThan(
      mockSdk.purchaseStoreProduct.mock.invocationCallOrder[0],
    )
  })

  it('buys nothing while that sign-in still fails', async () => {
    configure()
    const { superwallPurchaseController: c, syncPurchasesUser } = load()
    mockSdk.logIn.mockRejectedValue(new Error('offline'))
    await syncPurchasesUser('second').catch(() => {})
    mockSdk.getAppUserID.mockResolvedValue('first')
    expect(await c.onPurchase(buy)).toEqual({ type: 'failed', error: 'offline' })
    expect(mockSdk.purchaseStoreProduct).not.toHaveBeenCalled()
  })
})

describe('manageSubscription', () => {
  it('opens Apple’s own sheet, or its page when there is none', async () => {
    configure()
    const { manageSubscription } = load()
    const { Linking } = require('react-native') as typeof import('react-native')
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined as never)
    mockSdk.showManageSubscriptions.mockResolvedValueOnce()
    await manageSubscription()
    expect(open).not.toHaveBeenCalled()
    mockSdk.showManageSubscriptions.mockRejectedValueOnce(new Error('no'))
    await manageSubscription()
    expect(open).toHaveBeenCalledWith('https://apps.apple.com/account/subscriptions')
  })
})

const flush = () => new Promise((r) => setTimeout(r, 0))

describe('watchCustomerInfo', () => {
  const none = { entitlements: { active: {} } }
  const until = (ms: number, isSandbox = true) => ({
    entitlements: { active: { pro: { expirationDateMillis: Date.now() + ms, isSandbox } } },
  })

  it('reports "no entitlements" once and never loads the SDK without a key', () => {
    delete process.env.EXPO_PUBLIC_REVENUECAT_API_KEY
    const listener = jest.fn()
    load().watchCustomerInfo(listener)()
    expect(listener).toHaveBeenCalledWith(null)
    expect(mockSdk.addCustomerInfoUpdateListener).not.toHaveBeenCalled()
  })

  it('reports the current info, again on every change, and unsubscribes', async () => {
    configure()
    mockSdk.getCustomerInfo.mockResolvedValue(none)
    const listener = jest.fn()
    const stop = load().watchCustomerInfo(listener)
    await flush()
    expect(listener).toHaveBeenCalledWith(none)
    // the change may be somebody else's: what counts is the answer for who is signed in
    const changed = mockSdk.addCustomerInfoUpdateListener.mock.calls[0][0] as (i: unknown) => void
    const mine = until(60_000)
    mockSdk.getCustomerInfo.mockResolvedValue(mine)
    changed(none)
    await flush()
    expect(listener).toHaveBeenLastCalledWith(mine)
    stop()
    expect(mockSdk.removeCustomerInfoUpdateListener).toHaveBeenCalledWith(changed)
  })

  it('does not take "nothing" from the phone’s own copy: a gift is only known to the store', async () => {
    configure()
    const gift = until(60_000)
    mockSdk.getCustomerInfo.mockResolvedValueOnce(none).mockResolvedValueOnce(gift)
    expect(await load().customerInfo()).toBe(gift)
    expect(mockSdk.invalidateCustomerInfoCache).toHaveBeenCalledTimes(1)
  })

  it('when it ended while the app was away, coming back asks the store again', async () => {
    configure()
    const { AppState } = require('react-native') as typeof import('react-native')
    const listen = jest.spyOn(AppState, 'addEventListener')
    const seen: unknown[] = []
    const before = until(60_000)
    mockSdk.getCustomerInfo.mockResolvedValueOnce(before)
    const stop = load().watchCustomerInfo((info) => seen.push(info))
    await flush()
    const back = listen.mock.calls.at(-1)![1]
    mockSdk.getCustomerInfo.mockResolvedValueOnce(until(-60_000)).mockResolvedValueOnce(none)
    back('active')
    await flush()
    expect(mockSdk.invalidateCustomerInfoCache).toHaveBeenCalledTimes(1)
    expect(seen).toEqual([before, none])
    stop()
  })

  it('says when the store cannot be reached', async () => {
    configure()
    jest.spyOn(console, 'warn').mockImplementation(() => {})
    mockSdk.getCustomerInfo.mockRejectedValue(new Error('offline'))
    const listener = jest.fn()
    const silent = jest.fn()
    load().watchCustomerInfo(listener, silent)
    await flush()
    expect(listener).not.toHaveBeenCalled()
    expect(silent).toHaveBeenCalledTimes(1)
  })

  it('an answer that arrives after somebody else signed in is nobody’s', async () => {
    configure()
    const { customerInfo, playsAs } = load()
    playsAs('first')
    mockSdk.getAppUserID.mockResolvedValue('first')
    let answer: (v: unknown) => void = () => undefined
    mockSdk.getCustomerInfo.mockReturnValue(new Promise((ok) => (answer = ok)))
    const asked = customerInfo()
    await flush()
    playsAs('second')
    answer(until(60_000))
    await expect(asked).rejects.toThrow()
  })
})

describe('free trial label', () => {
  it.each([
    [0, 2, true],
    [0, 1, false],
    [0, 0, false],
    [1, 2, false],
  ] as const)('offer %s status %s shows trial: %s', async (price, status, expected) => {
    configure()
    const identifier = 'com.gabeinf.biblemates.pro.annual'
    mockSdk.getProducts.mockResolvedValue([
      { identifier, currencyCode: 'USD', introPrice: { price } },
    ])
    mockSdk.checkTrialOrIntroductoryPriceEligibility.mockResolvedValue({ [identifier]: { status } })
    expect(await load().hasFreeTrial()).toBe(expected)
  })
})
