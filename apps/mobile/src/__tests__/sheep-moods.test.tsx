import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { render, screen } from '@testing-library/react-native'
import Streak from '../app/(main)/streak'

let mockStreak = 0
const ok = (data: unknown) => ({ isError: false, isPending: false, data })

jest.mock('expo-router', () => ({
  Stack: { Screen: () => null },
  useRouter: () => ({ back: jest.fn() }),
}))
jest.mock('@expo/vector-icons/Ionicons', () => () => null)
jest.mock('../components/ui/LambView', () => ({ LambView: () => null }))
jest.mock('../components/ui/Chibi', () => ({
  Chibi: ({ sheep }: { sheep?: string }) => {
    const { Text } = jest.requireActual<typeof import('react-native')>('react-native')
    return <Text>{`sheep:${sheep}`}</Text>
  },
}))
jest.mock('../hooks/queries', () => ({
  useStreakHistory: () => ok({ completedAt: [], frozen: [] }),
  useStreak: () => mockStreak,
  useSharedStreak: () => ({ data: null }), // a server without the shared streak
}))

describe('sheep moods', () => {
  beforeEach(() => {
    mockStreak = 0
  })
  it('streak: idle with no streak, proud while one runs, celebrate on a milestone', async () => {
    await render(<Streak />)
    expect(screen.getByText('sheep:idle')).toBeTruthy()
    mockStreak = 2
    await render(<Streak />)
    expect(screen.getByText('sheep:proud')).toBeTruthy()
    mockStreak = 7
    await render(<Streak />)
    expect(screen.getByText('sheep:celebrate')).toBeTruthy()
  })
})
