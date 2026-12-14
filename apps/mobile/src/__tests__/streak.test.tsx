// Screen test for /streak. Lives outside app/ so expo-router doesn't treat it as a route.
import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { fireEvent, render, screen } from '@testing-library/react-native'
import Streak from '../app/(main)/streak'
import { todayIso } from '../lib/study-day'

jest.mock('expo-router', () => ({ Stack: { Screen: () => null } }))
jest.mock('../hooks/use-auth-context', () => ({ useUserId: () => 'u1' }))
const iso = (daysAgo: number) => new Date(Date.now() - daysAgo * 86_400_000).toISOString()
let mockHistory: { completedAt: string[]; frozen: string[] }
jest.mock('../hooks/queries', () => ({
  useStreakHistory: () => ({ data: mockHistory, isPending: false, isError: false }),
  useStreak: (c: string[]) => require('../lib/streak').currentStreak(c, require('../lib/study-day').todayIso(), mockHistory.frozen),
}))

beforeEach(() => {
  mockHistory = { completedAt: [iso(0), iso(1), iso(2)], frozen: [] }
})

describe('Streak screen', () => {
  it('shows current and best streak, the freeze and the next milestone', async () => {
    await render(<Streak />)
    expect(screen.getByLabelText('Current 3')).toBeTruthy()
    expect(screen.getByLabelText('Best 3')).toBeTruthy()
    expect(screen.getByText('Streak freeze ready: it covers one missed day.')).toBeTruthy()
    expect(screen.getByText('Next milestone: 7 days (4 to go)')).toBeTruthy()
  })

  it('labels read days and reports a spent freeze', async () => {
    mockHistory = { completedAt: [iso(0)], frozen: [todayIso(new Date(Date.now() - 86_400_000))] }
    await render(<Streak />)
    expect(screen.getByLabelText(/, read$/)).toBeTruthy()
    expect(screen.getByText(/Streak freeze used this week/)).toBeTruthy()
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
