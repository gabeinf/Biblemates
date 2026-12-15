import { describe, expect, it, jest } from '@jest/globals'
import { render, screen } from '@testing-library/react-native'
import Profile from './profile'

let mockStreak = 0
jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }))
jest.mock('expo-clipboard', () => ({}))
jest.mock('expo-constants', () => ({ expoConfig: { version: '1.0.0' } }))
jest.mock('@expo/vector-icons/Ionicons', () => () => null)
jest.mock('../../lib/purchases', () => ({ privacyUrl: () => null, restore: jest.fn(), termsUrl: () => '' }))
jest.mock('../../lib/supabase', () => ({ supabase: {} }))
jest.mock('../../services/notifications', () => ({ unregisterPush: jest.fn() }))
jest.mock('../../services/profile', () => ({ deleteAccount: jest.fn() }))
jest.mock('../../hooks/use-auth-context', () => ({
  useAuthContext: () => ({ profile: { display_name: 'Gabe', avatar_url: null } }),
  useUserId: () => 'me',
}))
jest.mock('../../hooks/queries', () => ({
  useCircle: () => ({ id: 'c1', name: 'Grace Group', invite_code: 'ABC' }),
  useLeaveCircle: () => ({ mutate: jest.fn() }),
  useMembers: () => ({ isPending: false, data: [] }),
  usePrefs: () => ({ data: undefined }),
  useSeedBalance: () => ({ data: 0 }),
  useStreak: () => mockStreak,
  useStreakHistory: () => ({ data: { completedAt: [] } }),
  useUpdatePrefs: () => ({ mutate: jest.fn() }),
}))
jest.mock('../../components/ui/Chibi', () => ({
  Chibi: ({ sheep }: { sheep?: string }) => {
    const { Text } = jest.requireActual<typeof import('react-native')>('react-native')
    return <Text>{`sheep:${sheep}`}</Text>
  },
}))

describe('Profile header sheep', () => {
  it('is proud while a streak is running', async () => {
    mockStreak = 3
    await render(<Profile />)
    expect(screen.getByText('sheep:proud')).toBeTruthy()
  })

  it('rests with no streak', async () => {
    mockStreak = 0
    await render(<Profile />)
    expect(screen.getByText('sheep:idle')).toBeTruthy()
  })
})
