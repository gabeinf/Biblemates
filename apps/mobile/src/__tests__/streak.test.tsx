// Screen test for /streak. Lives outside app/ so expo-router doesn't treat it as a route.
import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { fireEvent, render, screen } from '@testing-library/react-native'
import Streak from '../app/(main)/streak'
import { getMoment, setMoment } from '../lib/moments'
import type { SharedStreak } from '../lib/shared-streak'
import { todayIso } from '../lib/study-day'

const mockPush = jest.fn()
jest.mock('expo-router', () => ({
  Stack: { Screen: () => null },
  useRouter: () => ({ push: mockPush }),
}))
jest.mock('../hooks/use-auth-context', () => ({
  useUserId: () => 'u1',
  useAuthContext: () => ({ userId: 'u1' }),
}))
jest.mock('../lib/supabase', () => ({ supabase: {} }))
const iso = (daysAgo: number) => new Date(Date.now() - daysAgo * 86_400_000).toISOString()
const day = (daysAgo: number) => todayIso(new Date(Date.now() - daysAgo * 86_400_000))
let mockHistory: { completedAt: string[]; frozen: string[] }
/** Null: a server without the shared streak. */
let mockShared: {
  data?: SharedStreak | null
  isError: boolean
  error?: Error
  refetch?: () => void
}
jest.mock('@tanstack/react-query', () => ({
  ...jest.requireActual<object>('@tanstack/react-query'),
  useQueryClient: () => ({}),
}))
jest.mock('../hooks/queries', () => ({
  useStreakHistory: () => ({ data: mockHistory, isPending: false, isError: false }),
  useSharedStreak: () => mockShared,
  useStreak: (c: string[]) =>
    mockShared.data === null
      ? require('../lib/streak').currentStreak(
          c,
          require('../lib/study-day').todayIso(),
          mockHistory.frozen,
        )
      : mockShared.data?.n,
}))
const shared = (over: Partial<SharedStreak> = {}): SharedStreak => ({
  circle: true,
  day: day(0),
  n: 12,
  best: 40,
  in: 0,
  of: 2,
  people: [],
  full: false,
  days: { [day(0)]: 'complete' },
  last: null,
  repair: null,
  fixed: null,
  lost: null,
  repairs: 0,
  coins: 0,
  seen: {},
  ...over,
})

beforeEach(() => {
  jest.clearAllMocks()
  setMoment(null)
  mockHistory = { completedAt: [iso(0), iso(1), iso(2)], frozen: [] }
  mockShared = { data: null, isError: false }
})

describe('Streak screen', () => {
  it('shows the circle’s number, my best and how each day went', async () => {
    mockShared.data = shared({ repairs: 2 })
    await render(<Streak />)
    expect(screen.getByLabelText('Current 12')).toBeTruthy()
    expect(screen.getByLabelText('Best 40')).toBeTruthy()
    expect(screen.getByLabelText(/, complete$/)).toBeTruthy()
    expect(screen.getByText('Gifted repairs: 2. Each mends one missed day.')).toBeTruthy()
    expect(screen.queryByText(/freeze/i)).toBeNull()
  })

  it.each(['repaired', 'missed'] as const)('says which day was %s', async (state) => {
    mockShared.data = shared({ days: { [day(0)]: state } })
    await render(<Streak />)
    expect(screen.getByLabelText(new RegExp(`, ${state}$`))).toBeTruthy()
  })

  it('offers the repair as long as the server does, once per tap', async () => {
    mockShared.data = shared({ repair: { day: day(1), newest: day(1), count: 1, you: false } })
    await render(<Streak />)
    expect(screen.getByText('Your 12 day streak needs a repair.')).toBeTruthy()
    await fireEvent.press(screen.getByText('Repair'))
    await fireEvent.press(screen.getByText('Repair'))
    expect(mockPush).toHaveBeenCalledTimes(1)
    expect(mockPush).toHaveBeenCalledWith('/together')
    expect(getMoment()).toMatchObject({ k: 'repair' })
  })

  it('begins again kindly', async () => {
    mockShared.data = shared({ n: 0 })
    await render(<Streak />)
    expect(screen.getByText('A new walk starts with one step.')).toBeTruthy()
    expect(screen.queryByText('Repair')).toBeNull()
  })

  it('keeps the last known streak when a refresh fails', async () => {
    mockShared = { data: shared(), isError: true, error: new Error('offline') }
    await render(<Streak />)
    expect(screen.getByLabelText('Current 12')).toBeTruthy()
  })

  it('on a server without it shows the personal streak, and no freeze', async () => {
    mockHistory.frozen = [day(3)]
    await render(<Streak />)
    expect(screen.getByLabelText('Current 3')).toBeTruthy()
    expect(screen.getByLabelText('Best 3')).toBeTruthy()
    expect(screen.getByText('Next milestone: 7 days (4 to go)')).toBeTruthy()
    expect(screen.queryByText(/freeze/i)).toBeNull()
  })

  it('pages back a month and cannot go past the current one', async () => {
    await render(<Streak />)
    expect(screen.getByLabelText('Next month').props.accessibilityState?.disabled).toBe(true)
    const title = () => screen.getByRole('header').props.children as string
    const before = title()
    await fireEvent.press(screen.getByLabelText('Previous month'))
    expect(title()).not.toBe(before)
    expect(screen.getByLabelText('Next month').props.accessibilityState?.disabled).toBe(false)
  })
})
