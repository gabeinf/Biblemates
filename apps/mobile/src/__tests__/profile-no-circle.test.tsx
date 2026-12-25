// Account settings for someone with no circle: this is where they join or create one.
import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { fireEvent, render, screen } from '@testing-library/react-native'
import Profile from '../app/(main)/profile'

let mockCircle: { id: string; name: string; invite_code: string } | null = null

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
  useMyCircle: () => ({ data: mockCircle }),
  useMembers: () => ({ isPending: false, data: [] }),
  usePrefs: () => ({ data: undefined }),
  useUpdatePrefs: () => ({ mutate: jest.fn() }),
  useLeaveCircle: () => ({ mutate: jest.fn() }),
  useCreateCircle: () => ({ mutate: jest.fn(), isPending: false }),
  useJoinCircle: () => ({ mutate: jest.fn(), isPending: false }),
  useStreakHistory: () => ({ data: { completedAt: [], frozen: [] } }),
  useStreak: () => 0,
  useSharedStreak: () => ({ data: null }), // a server without the shared streak
  useSeedBalance: () => ({ data: 0 }),
}))
const mockReplace = jest.fn()
jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn(), replace: mockReplace }) }))
jest.mock('expo-clipboard', () => ({}))

describe('Profile without a circle', () => {
  beforeEach(() => {
    mockReplace.mockClear()
  })

  it('offers join or create, and hides the circle-only parts', async () => {
    mockCircle = null
    await render(<Profile />)
    expect(screen.getByText('Join or create a circle')).toBeTruthy()
    await fireEvent.press(screen.getByRole('button', { name: 'I have an invite code' }))
    expect(screen.getByPlaceholderText('ABC123')).toBeTruthy()
    expect(screen.queryByText('Leave circle')).toBeNull()
    expect(screen.queryByLabelText(/^Streak/)).toBeNull()
    // Account actions stay available.
    expect(screen.getByRole('button', { name: 'Edit profile' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeTruthy()
  })

  it('shows the invite code and leave button once in a circle', async () => {
    mockCircle = { id: 'c1', name: 'Grace Group', invite_code: 'ABC123' }
    await render(<Profile />)
    expect(screen.getByText('ABC123')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Leave circle' })).toBeTruthy()
    expect(screen.queryByText('Join or create a circle')).toBeNull()
  })

  it('moves you on when the circle changes while you are here', async () => {
    mockCircle = null
    const view = await render(<Profile />)
    expect(mockReplace).not.toHaveBeenCalled()
    mockCircle = { id: 'c1', name: 'Grace Group', invite_code: 'ABC123' }
    await view.rerender(<Profile />)
    expect(mockReplace).toHaveBeenLastCalledWith('/today')
    mockCircle = null
    await view.rerender(<Profile />)
    expect(mockReplace).toHaveBeenLastCalledWith('/circle-setup')
    expect(mockReplace).toHaveBeenCalledTimes(2)
  })

  it('does not redirect a member who just opens the screen', async () => {
    mockCircle = { id: 'c1', name: 'Grace Group', invite_code: 'ABC123' }
    await render(<Profile />)
    expect(mockReplace).not.toHaveBeenCalled()
  })
})
