import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { fireEvent, render, screen } from '@testing-library/react-native'
import Profile from '../app/(main)/profile'

const mockPush = jest.fn()
let mockDown = false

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
  useMyCircle: () => ({ data: ({ id: 'c1', name: 'Circle', invite_code: 'ABC123' }) }),
  useMembers: () => ({ isPending: false, data: [] }),
  usePrefs: () => ({ data: undefined }),
  useUpdatePrefs: () => ({ mutate: jest.fn() }),
  useLeaveCircle: () => ({ mutate: jest.fn() }),
  useStreakHistory: () =>
    mockDown ? { isError: true } : { data: { completedAt: ['a', 'b', 'c', 'd'], frozen: [] } },
  useStreak: () => (mockDown ? undefined : 3),
  useSharedStreak: () => (mockDown ? { isError: true } : { data: null }), // a server without the shared streak
  useSeedBalance: () => (mockDown ? { isError: false } : { data: 42 }), // never asked for
}))
jest.mock('expo-router', () => ({ useRouter: () => ({ navigate: mockPush }) }))

beforeEach(() => {
  jest.clearAllMocks()
})

describe('Profile stats header', () => {
  it('shows streak, seeds and days read, each linking to its screen', async () => {
    await render(<Profile />)
    await fireEvent.press(screen.getByLabelText('Streak 3'))
    expect(mockPush).toHaveBeenLastCalledWith('/streak')
    await fireEvent.press(screen.getByLabelText('Seeds 42'))
    expect(mockPush).toHaveBeenLastCalledWith('/seeds')
    await fireEvent.press(screen.getByLabelText('Days read 4'))
    expect(mockPush).toHaveBeenLastCalledWith('/streak')
  })

  it('shows a dash for each number the server did not give, never a gap', async () => {
    mockDown = true
    await render(<Profile />)
    for (const name of ['Streak –', 'Seeds –', 'Days read –'])
      expect(screen.getByLabelText(name)).toBeTruthy()
    mockDown = false
  })
})
