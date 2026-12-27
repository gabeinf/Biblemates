import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals'
import { act, render } from '@testing-library/react-native'
import { track } from './analytics'
import { closePaywall, PAYWALL_LIMIT_MS, showPaywall, SuperwallRoot } from './superwall'

const mockIdentify = jest.fn<(id: string) => Promise<void>>()
const mockSignOut = jest.fn<() => Promise<void>>()
const mockUpdate = jest.fn<(a: object) => Promise<void>>()
const mockSetStatus = jest.fn<(s: object) => Promise<void>>()
const mockRegister = jest.fn<(name: string, props?: object) => Promise<void>>()
const mockSync = jest.fn<(id: string | null) => Promise<void>>()
let mockAuth: {
  userId: string | null
  isLoading: boolean
  profile: { display_name: string } | null
}
let listener: ((info: unknown) => void) | undefined
const mockNative = new Map<string, Set<(e: object) => void>>()
/** What the native SDK says about a placement, to whoever asked for it. */
const say = (event: string, handlerId = asked.at(-1)!) =>
  act(async () => [...(mockNative.get(event) ?? [])].forEach((run) => run({ handlerId })))
let asked: string[] = []
const mockNativeStatus = jest.fn<(s: object) => Promise<void>>()
const mockActions = {
  getPresentationResult: jest.fn<(p: string) => Promise<unknown>>(),
  registerPlacement: jest.fn<(p: string, params: unknown, id: string) => Promise<void>>(),
  dismiss: jest.fn<() => Promise<void>>(),
}
let controller: { onPurchaseRestore: () => Promise<unknown> }
const mockInfo = jest.fn<() => Promise<object>>()
const mockRestore = jest.fn<() => Promise<unknown>>()

// virtual: the package's exports map has no `require` condition, so Jest can't resolve it.
jest.mock(
  'expo-superwall',
  () => ({
    CustomPurchaseControllerProvider: ({ children, controller: c }: any) => {
      controller = c
      return children
    },
    SuperwallProvider: ({ children }: any) => children,
    SuperwallExpoModule: {
      registerPlacement: (name: string, props?: object) => mockRegister(name, props),
      setSubscriptionStatus: (s: object) => mockNativeStatus(s),
      addListener: (event: string, run: (e: object) => void) => {
        if (!mockNative.has(event)) mockNative.set(event, new Set())
        mockNative.get(event)!.add(run)
        return { remove: () => mockNative.get(event)!.delete(run) }
      },
    },
    useSuperwall: () => mockActions,
    // New function identities on every call, like the real hook.
    useUser: () => ({
      identify: (id: string) => mockIdentify(id),
      signOut: () => mockSignOut(),
      update: (a: object) => mockUpdate(a),
      setSubscriptionStatus: (s: object) => mockSetStatus(s),
    }),
  }),
  { virtual: true },
)
jest.mock('../hooks/use-auth-context', () => ({ useAuthContext: () => mockAuth }))
jest.mock('./purchases', () => ({
  customerInfo: () => mockInfo(),
  privacyUrl: () => 'https://p.example',
  superwallPurchaseController: { onPurchaseRestore: () => mockRestore() },
  superwallStatus: () => ({ status: 'ACTIVE' }),
  syncPurchasesUser: (id: string | null) => mockSync(id),
  watchCustomerInfo: (cb: (info: unknown) => void) => {
    listener = cb
    return () => {}
  },
}))

beforeEach(() => {
  jest.clearAllMocks()
  for (const m of [mockIdentify, mockSignOut, mockUpdate, mockSetStatus, mockSync, mockRegister, mockNativeStatus])
    m.mockResolvedValue()
  mockAuth = { userId: 'u1', isLoading: false, profile: { display_name: 'Ruth' } }
  mockInfo.mockReset().mockResolvedValue({})
})

describe('SuperwallRoot sync', () => {
  it('identifies the user once and sets the name once, even across re-renders', async () => {
    const { rerender } = await render(<SuperwallRoot>{null}</SuperwallRoot>)
    await rerender(<SuperwallRoot>{null}</SuperwallRoot>)
    await rerender(<SuperwallRoot>{null}</SuperwallRoot>)
    expect(mockIdentify).toHaveBeenCalledTimes(1)
    expect(mockIdentify).toHaveBeenCalledWith('u1')
    expect(mockSync).toHaveBeenCalledWith('u1')
    expect(mockUpdate).toHaveBeenCalledTimes(1)
    expect(mockUpdate).toHaveBeenCalledWith({ name: 'Ruth' })
  })

  it('signs out when there is no user, and waits while auth is loading', async () => {
    mockAuth = { userId: null, isLoading: true, profile: null }
    const { rerender } = await render(<SuperwallRoot>{null}</SuperwallRoot>)
    expect(mockSignOut).not.toHaveBeenCalled()
    mockAuth = { userId: null, isLoading: false, profile: null }
    await rerender(<SuperwallRoot>{null}</SuperwallRoot>)
    expect(mockSignOut).toHaveBeenCalledTimes(1)
    expect(mockIdentify).not.toHaveBeenCalled()
    expect(mockUpdate).not.toHaveBeenCalled()
  })

  it('pushes entitlement changes to Superwall', async () => {
    await render(<SuperwallRoot>{null}</SuperwallRoot>)
    listener?.({})
    expect(mockSetStatus).toHaveBeenCalledWith({ status: 'ACTIVE' })
  })

  it('sends funnel events to Superwall as funnel_* placements, and stops after unmount', async () => {
    const view = await render(<SuperwallRoot>{null}</SuperwallRoot>)
    track('paywall_shown', { placement: 'chat_limit' })
    expect(mockRegister).toHaveBeenCalledWith('funnel_paywall_shown', { placement: 'chat_limit' })
    await view.unmount()
    track('day_7_completed')
    expect(mockRegister).toHaveBeenCalledTimes(1)
  })
})

describe('showPaywall', () => {
  let wanted = true
  const onShown = jest.fn()
  const ask = () => showPaywall('pro_gate', { wanted: () => wanted, onShown })
  beforeEach(() => {
    jest.useFakeTimers()
    asked = []
    wanted = true
    mockActions.getPresentationResult.mockResolvedValue({ type: 'Paywall' })
    mockActions.dismiss.mockResolvedValue()
    mockActions.registerPlacement.mockImplementation(async (_p, _params, id) => {
      asked.push(id)
      return new Promise(() => undefined)
    })
  })
  afterEach(() => {
    // whatever happened, nothing goes on listening
    expect([...mockNative.values()].filter((runs) => runs.size)).toEqual([])
    jest.useRealTimers()
  })
  /** Starts one and lets its promises run. */
  async function open() {
    await render(<SuperwallRoot>{null}</SuperwallRoot>)
    const done = jest.fn()
    await act(async () => void ask().then(done))
    return done
  }
  const wait = (ms: number) => act(async () => void jest.advanceTimersByTime(ms))

  it('is false at once before Superwall is there', async () => {
    expect(await ask()).toBe(false)
  })

  it('waits as long as the paywall is up, and ends when it closes', async () => {
    const done = await open()
    expect(mockActions.registerPlacement).toHaveBeenCalledWith(
      'pro_gate',
      { privacyUrl: 'https://p.example' },
      expect.any(String),
    )
    await say('onPaywallPresent')
    expect(onShown).toHaveBeenCalledTimes(1)
    expect(mockRegister).toHaveBeenCalledWith('funnel_paywall_shown', { placement: 'pro_gate' })
    await wait(PAYWALL_LIMIT_MS * 10)
    expect(done).not.toHaveBeenCalled()
    await say('onPaywallDismiss')
    expect(done).toHaveBeenCalledWith(true)
  })

  it.each(['onPaywallSkip', 'onPaywallError'])('%s: there was none', async (event) => {
    const done = await open()
    await say(event, 'somebody else')
    expect(done).not.toHaveBeenCalled()
    await say(event)
    expect(done).toHaveBeenCalledWith(false)
  })

  it('there is none when Superwall could not be set up', async () => {
    mockActions.getPresentationResult.mockRejectedValue(new Error('not configured'))
    expect(await open()).toHaveBeenCalledWith(false)
  })

  it('a slow one is told of after 5 s, and still shows if it is wanted', async () => {
    const done = await open()
    await wait(PAYWALL_LIMIT_MS)
    expect(done).toHaveBeenCalledWith(false)
    await say('onPaywallPresent')
    expect(mockActions.dismiss).not.toHaveBeenCalled()
    expect(onShown).toHaveBeenCalledTimes(1)
    await say('onPaywallDismiss')
  })

  it('one that comes when the player is in the app by now is closed at once', async () => {
    await open()
    await wait(PAYWALL_LIMIT_MS)
    wanted = false
    await say('onPaywallPresent')
    expect(mockActions.dismiss).toHaveBeenCalledTimes(1)
    expect(onShown).not.toHaveBeenCalled()
    await say('onPaywallDismiss')
  })

  it('no longer wanted before it is asked for: nothing is presented', async () => {
    let answer: (v: unknown) => void = () => undefined
    mockActions.getPresentationResult.mockReturnValue(new Promise((ok) => (answer = ok)))
    await open()
    wanted = false
    await act(async () => answer({ type: 'Paywall' }))
    expect(mockActions.registerPlacement).not.toHaveBeenCalled()
  })

  it('a double tap opens one', async () => {
    const done = await open()
    const again = jest.fn()
    await act(async () => void ask().then(again))
    expect(mockActions.registerPlacement).toHaveBeenCalledTimes(1)
    await say('onPaywallPresent')
    await say('onPaywallDismiss')
    expect(done).toHaveBeenCalledWith(true)
    expect(again).toHaveBeenCalledWith(true)
  })

  it('closePaywall closes one that is up, and only that', async () => {
    await open()
    closePaywall()
    expect(mockActions.dismiss).not.toHaveBeenCalled()
    await say('onPaywallPresent')
    closePaywall()
    expect(mockActions.dismiss).toHaveBeenCalledTimes(1)
    await say('onPaywallDismiss')
    closePaywall()
    expect(mockActions.dismiss).toHaveBeenCalledTimes(1)
  })
})

describe('a restore from the paywall', () => {
  it('gives Superwall the new status before the answer', async () => {
    await render(<SuperwallRoot>{null}</SuperwallRoot>)
    mockRestore.mockResolvedValueOnce(undefined)
    expect(await controller.onPurchaseRestore()).toBeUndefined()
    expect(mockNativeStatus).toHaveBeenCalledWith({ status: 'ACTIVE' })
    mockNativeStatus.mockClear()
    mockRestore.mockResolvedValueOnce({ type: 'failed' })
    expect(await controller.onPurchaseRestore()).toEqual({ type: 'failed' })
    expect(mockNativeStatus).not.toHaveBeenCalled()
  })
})
