// The streak's full-screen moments on the real route and hooks; only the server and the farm's purchase are faked.
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import Together from '../app/(main)/together'
import { bindMoments, getMoment, getSeen, setMoment } from '../lib/moments'
import type { Moment, SharedStreak } from '../lib/shared-streak'
import { todayIso } from '../lib/study-day'

const mockBack = jest.fn()
const mockReplace = jest.fn()
const mockDismiss = jest.fn()
let mockCanGoBack = true
jest.mock('expo-router', () => ({
  useRouter: () => ({
    back: mockBack,
    replace: mockReplace,
    dismissTo: mockDismiss,
    canGoBack: () => mockCanGoBack,
  }),
}))
jest.mock('expo-secure-store', () => ({ getItem: () => null, setItem: () => undefined }))
jest.mock('../components/TabError', () => ({ TabErrorBoundary: () => null }))
jest.mock('../components/ui/LambView', () => ({
  LambView: ({ mood }: { mood: string }) => {
    const { Text } = jest.requireActual<typeof import('react-native')>('react-native')
    return <Text>{`sheep:${mood}`}</Text>
  },
}))
jest.mock('../hooks/use-auth-context', () => ({
  useUserId: () => 'u1',
  useAuthContext: () => ({ userId: 'u1' }),
}))
jest.mock('../hooks/use-my-look', () => ({
  useLooks: () => ({}),
  useMyLook: () =>
    jest.requireActual<typeof import('../lib/sheepLook')>('../lib/sheepLook').DEFAULT_LOOK,
}))
jest.mock('../hooks/use-paywall', () => ({}))
jest.mock('../lib/supabase', () => ({ supabase: {} }))
jest.mock('../services/notifications', () => ({}))
const mockPay = jest.fn<(u: string, day: string) => Promise<void>>()
jest.mock('../hooks/use-pasture', () => ({ payRepair: (u: string, d: string) => mockPay(u, d) }))
const mockGift = jest.fn<(day: string) => Promise<void>>()
const mockOpen = jest.fn<() => Promise<SharedStreak>>()
jest.mock('../services/streak', () => ({
  giftRepair: (d: string) => mockGift(d),
  openStreak: () => mockOpen(),
}))

const T = todayIso()
const Y = todayIso(new Date(Date.now() - 86_400_000))
const streak = (over: Partial<SharedStreak> = {}): SharedStreak => ({
  circle: true,
  day: T,
  n: 12,
  best: 40,
  in: 3,
  of: 4,
  people: ['Me', 'Rachel M', 'Gideon', 'Naomi'].map((name, i) => ({
    id: `u${i + 1}`,
    name,
    in: i < 3,
    counts: true,
    rest: false,
  })),
  full: false,
  days: { [Y]: 'missed' },
  last: null,
  repair: null,
  fixed: null,
  lost: null,
  repairs: 0,
  coins: 640,
  seen: {},
  ...over,
})
const missed = { repair: { day: Y, newest: Y, count: 1, you: false } }
const byMe = { days: { [Y]: 'repaired' as const }, fixed: { day: Y, me: true, name: 'Me' } }
const byRachel = {
  days: { [Y]: 'repaired' as const },
  fixed: { day: Y, me: false, name: 'Rachel M' },
}

async function show(m: Moment | null) {
  setMoment(m)
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  )
  return render(<Together />, { wrapper })
}
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }))

beforeEach(() => {
  jest.clearAllMocks()
  mockCanGoBack = true
  bindMoments(null)
  bindMoments('u1')
  mockPay.mockResolvedValue(undefined)
  mockGift.mockResolvedValue(undefined)
})

describe('a day that is in', () => {
  it('others still to come: who is in, and the number stays', async () => {
    await show({ k: 'first', s: streak() })
    expect(screen.getByText('You’re in. 3 of 4 so far.')).toBeTruthy()
    expect(screen.getByText('Day 13 starts when everyone is in.')).toBeTruthy()
    expect(screen.getByLabelText('You, in')).toBeTruthy()
    expect(screen.getByLabelText('Naomi, not yet')).toBeTruthy()
    expect(getSeen()).toEqual({ first: T }) // shown is seen
  })

  it('everyone in: the sheep cheers, and the number is said once', async () => {
    await show({ k: 'first', s: streak({ n: 13, in: 4, full: true }) })
    expect(screen.getByText('Day 13, together.')).toBeTruthy()
    expect(screen.getByText('sheep:celebrate')).toBeTruthy()
    expect(screen.getByTestId('week-row')).toBeTruthy()
  })

  it('alone there are no other flames', async () => {
    await show({ k: 'roll', s: streak({ circle: false, n: 13, last: T }) })
    expect(screen.getByText('Day 13.')).toBeTruthy()
    expect(screen.queryByTestId('flames')).toBeNull()
  })

  it('Continue goes back once, however often it is tapped', async () => {
    const view = await show({ k: 'first', s: streak() })
    await press('Continue')
    await press('Continue')
    expect(mockBack).toHaveBeenCalledTimes(1)
    await view.unmount()
    expect(getMoment()).toBeNull()
  })

  it.each([
    ['goes to Today when there is nothing behind it', { k: 'first', s: streak() } as Moment],
    ['leaves by itself when there is nothing to show', null],
  ])('%s', async (_n, m) => {
    mockCanGoBack = false
    await show(m)
    if (m) await press('Continue')
    expect(mockReplace).toHaveBeenCalledWith('/today')
    expect(mockBack).not.toHaveBeenCalled()
  })
})

describe('a missed day', () => {
  it('asks, never saying who, and "Not now" leaves', async () => {
    await show({ k: 'repair', s: streak(missed) })
    expect(screen.getByText('sheep:sad')).toBeTruthy()
    expect(screen.getByText('Your 12 day streak needs a repair.')).toBeTruthy()
    expect(screen.getByText('Someone in your circle missed yesterday.')).toBeTruthy()
    expect(screen.queryByText(/Naomi|Rachel|Gideon/)).toBeNull()
    expect(screen.getByLabelText('640 coins')).toBeTruthy()
    expect(getSeen()).toEqual({ repair: Y })
    await press('Not now')
    expect(mockBack).toHaveBeenCalledTimes(1)
    expect(mockPay).not.toHaveBeenCalled()
  })

  it('300 coins mend it, once for a double tap', async () => {
    mockOpen.mockResolvedValue(streak(byMe))
    await show({ k: 'repair', s: streak(missed) })
    const button = 'Repair for 300 coins'
    await act(async () => void (await Promise.all([press(button), press(button)])))
    expect(mockPay.mock.calls).toEqual([['u1', Y]])
    expect(screen.getByText('Streak repaired. Still 12 days, together.')).toBeTruthy()
    expect(screen.getByText('They are new every morning: great is thy faithfulness.')).toBeTruthy()
    expect(screen.getByText('Lamentations 3:23, KJV')).toBeTruthy()
    expect(screen.getByText('sheep:proud')).toBeTruthy()
    expect(screen.queryByText('Not now')).toBeNull()
  })

  it('a gifted repair comes first', async () => {
    mockOpen.mockResolvedValue(streak({ ...byMe, repairs: 0 }))
    await show({ k: 'repair', s: streak({ ...missed, repairs: 1, coins: 0 }) })
    expect(screen.queryByText(/for 300 coins/)).toBeNull()
    await press('Use a gifted repair')
    expect(mockGift).toHaveBeenCalledWith(Y)
    expect(mockPay).not.toHaveBeenCalled()
    expect(screen.getByText(/Streak repaired/)).toBeTruthy()
  })

  it('too few coins: how many, the pasture, and that anyone can', async () => {
    await show({ k: 'repair', s: streak({ ...missed, coins: 120 }) })
    expect(screen.getByText('You have 120 coins, and a repair is 300.')).toBeTruthy()
    expect(screen.getByText('Anyone in your circle can repair it.')).toBeTruthy()
    await press('Go to the pasture')
    await press('Go to the pasture')
    expect(mockDismiss).toHaveBeenCalledTimes(1)
    expect(mockDismiss).toHaveBeenCalledWith('/pasture')
  })

  it('someone was faster: says so, and nothing is paid', async () => {
    mockPay.mockRejectedValue(new Error('already mended'))
    mockOpen.mockResolvedValue(streak(byRachel))
    await show({ k: 'repair', s: streak(missed) })
    await press('Repair for 300 coins')
    expect(screen.getByText('Rachel had already mended it. You keep what you have.')).toBeTruthy()
    expect(getSeen().mended).toBe(Y) // no thanks screen on top
  })

  it('a lost answer that did mend it is a repair, not a failure', async () => {
    mockPay.mockRejectedValue(new Error('already mended')) // the second try finds the first
    mockOpen.mockResolvedValue(streak(byMe))
    await show({ k: 'repair', s: streak(missed) })
    await press('Repair for 300 coins')
    expect(screen.getByText('Streak repaired. Still 12 days, together.')).toBeTruthy()
    expect(screen.queryByText(/had already mended/)).toBeNull()
  })

  it('a failure says so, changes nothing and can be tried again', async () => {
    mockPay.mockRejectedValueOnce(new Error('Network request failed'))
    mockOpen.mockRejectedValueOnce(new Error('Network request failed'))
    await show({ k: 'repair', s: streak(missed) })
    await press('Repair for 300 coins')
    expect(screen.getByTestId('repair-error')).toHaveTextContent(
      'That didn’t go through. Try again',
    )
    mockOpen.mockResolvedValue(streak(byMe))
    await press('Repair for 300 coins')
    expect(screen.getByText(/Streak repaired/)).toBeTruthy()
    expect(screen.queryByTestId('repair-error')).toBeNull()
  })

  it('the window closed meanwhile: a new walk, the best kept', async () => {
    mockPay.mockRejectedValue(new Error('too late'))
    mockOpen.mockResolvedValue(streak({ n: 0, lost: Y }))
    await show({ k: 'repair', s: streak(missed) })
    await press('Repair for 300 coins')
    expect(screen.getByText('A new walk starts with one step.')).toBeTruthy()
    expect(screen.getByText('Day 1')).toBeTruthy()
    expect(screen.getByText('Your best streak, 40 days, is still yours.')).toBeTruthy()
  })

  it('two missed days ask twice', async () => {
    const two = streak({ repair: { ...missed.repair, day: '2026-12-20', count: 2 } })
    mockOpen.mockResolvedValue(
      streak({ ...missed, coins: 340, days: { '2026-12-20': 'repaired', [Y]: 'missed' } }),
    )
    await show({ k: 'repair', s: two })
    expect(screen.getByText(/2 days were missed, and each needs its own repair\./)).toBeTruthy()
    await press('Repair for 300 coins')
    expect(screen.queryByText(/Streak repaired/)).toBeNull()
    expect(screen.getByLabelText('340 coins')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Repair for 300 coins' })).toBeTruthy()
  })

  it('two missed days, the first mended by a friend meanwhile: says so, and asks for the other', async () => {
    mockPay.mockRejectedValue(new Error('already mended'))
    mockOpen.mockResolvedValue(
      streak({
        ...missed,
        days: { '2026-12-20': 'repaired', [Y]: 'missed' },
        fixed: { day: '2026-12-20', me: false, name: 'Rachel M' },
      }),
    )
    await show({
      k: 'repair',
      s: streak({ repair: { ...missed.repair, day: '2026-12-20', count: 2 } }),
    })
    await press('Repair for 300 coins')
    expect(screen.getByTestId('repair-error')).toHaveTextContent(
      'Rachel had already mended it. You keep what you have.',
    )
    expect(screen.getByRole('button', { name: 'Repair for 300 coins' })).toBeTruthy()
  })

  it('leaving while it is on its way leaves nothing behind', async () => {
    mockOpen.mockResolvedValue(streak(byMe))
    const view = await show({ k: 'repair', s: streak(missed) })
    mockPay.mockImplementation(async () => void (await view.unmount()))
    await press('Repair for 300 coins')
    expect(getMoment()).toBeNull()
  })
})

it('thanks whoever repaired it', async () => {
  await show({ k: 'mended', s: streak(byRachel) })
  expect(screen.getByText('Streak repaired. Still 12 days, together.')).toBeTruthy()
  expect(screen.getByText('Rachel repaired it. Thank you, Rachel!')).toBeTruthy()
  await press('Continue')
  expect(mockBack).toHaveBeenCalledTimes(1)
})
