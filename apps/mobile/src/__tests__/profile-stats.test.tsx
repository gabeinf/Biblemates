import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { fireEvent, render, screen } from '@testing-library/react-native'
import Profile from '../app/(main)/profile'

const mockPush = jest.fn()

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
  useStreakHistory: () => ({ data: { completedAt: ['a', 'b', 'c', 'd'], frozen: [] } }),
  useStreak: () => 3,
  useSharedStreak: () => ({ data: null }), // a server without the shared streak
  useSeedBalance: () => ({ data: 42 }),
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
})
