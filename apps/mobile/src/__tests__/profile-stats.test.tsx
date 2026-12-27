import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { fireEvent, render, screen } from '@testing-library/react-native'
import Profile from '../app/(main)/profile'
import { bindRewards, setBag, setGiftsOn } from '../lib/rewards'

const mockPush = jest.fn()
let mockDown = false
let mockMembers: object[] = []

jest.mock('../lib/supabase', () => ({ supabase: { auth: {} } }))
jest.mock('../services/notifications', () => ({
  unregisterPush: jest.fn(),
  getPushPermission: async () => 'granted',
  registerForPush: jest.fn(),
}))
jest.mock('../hooks/use-auth-context', () => ({
  useAuthContext: () => ({ profile: { display_name: 'Me Self', avatar_url: null } }),
  useUserId: () => 'u1',
}))
jest.mock('../hooks/queries', () => ({
  useMyCircle: () => ({ data: { id: 'c1', name: 'Circle', invite_code: 'ABC123' } }),
  useMembers: () => ({ isPending: false, data: mockMembers }),
  usePrefs: () => ({ data: undefined }),
  useUpdatePrefs: () => ({ mutate: jest.fn() }),
  useLeaveCircle: () => ({ mutate: jest.fn() }),
  useStreakHistory: () =>
    mockDown ? { isError: true } : { data: { completedAt: ['a', 'b', 'c', 'd'], frozen: [] } },
  useStreak: () => (mockDown ? undefined : 3),
  useSharedStreak: () => (mockDown ? { isError: true } : { data: null }), // a server without the shared streak
}))
jest.mock('expo-router', () => ({ useRouter: () => ({ navigate: mockPush }) }))

beforeEach(() => {
  jest.clearAllMocks()
  bindRewards(null)
  bindRewards('u1')
  setGiftsOn(true)
})

describe('Profile stats header', () => {
  it('shows streak, seeds and days read, each linking to its screen', async () => {
    setBag('u1', { mixed: 42, farm: null, week: null })
    await render(<Profile />)
    await fireEvent.press(screen.getByLabelText('Streak 3'))
    expect(mockPush).toHaveBeenLastCalledWith('/streak')
    await fireEvent.press(screen.getByLabelText('Mixed seeds 42'))
    expect(mockPush).toHaveBeenLastCalledWith('/seeds')
    await fireEvent.press(screen.getByLabelText('Days read 4'))
    expect(mockPush).toHaveBeenLastCalledWith('/streak')
  })

  it('has no seeds on a server that gives none', async () => {
    setGiftsOn(false)
    await render(<Profile />)
    expect(screen.getByLabelText('Streak 3')).toBeTruthy()
    expect(screen.queryByLabelText(/seeds/i)).toBeNull()
  })

  it('a full circle offers no invite, by the people it lists; one seat free and the invite is back', async () => {
    const some = (n: number) =>
      Array.from({ length: n }, (_, i) => ({
        user_id: `m${i}`,
        role: 'member',
        profile: { display_name: `Friend ${i}` },
      }))
    mockMembers = some(6)
    const { rerender } = await render(<Profile />)
    expect(screen.getByText('This circle is full: 6 is the most.')).toBeTruthy()
    expect(screen.queryByText('Invite someone')).toBeNull()
    mockMembers = some(5)
    await rerender(<Profile />)
    expect(screen.getByText('Invite someone')).toBeTruthy()
    mockMembers = []
  })

  it('shows a dash for each number the server did not give, never a gap', async () => {
    mockDown = true
    await render(<Profile />)
    for (const name of ['Streak –', 'Mixed seeds –', 'Days read –'])
      expect(screen.getByLabelText(name)).toBeTruthy()
    mockDown = false
  })
})
