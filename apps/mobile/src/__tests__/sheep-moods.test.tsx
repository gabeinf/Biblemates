import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { render, screen } from '@testing-library/react-native'
import Streak from '../app/(main)/streak'
import Seeds from '../app/(main)/seeds'
import Reflect from '../app/(main)/reflect'

let mockStreak = 0
const ok = (data: unknown) => ({ isError: false, isPending: false, data })

jest.mock('expo-router', () => ({
  Stack: { Screen: () => null },
  useRouter: () => ({ back: jest.fn() }),
  useLocalSearchParams: () => ({ mode: 'verse', book: 'JHN', chapter: '15', verse: '4' }),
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
  useSeedBalance: () => ok(10),
  useSeedHistory: () => ok([]),
  useBankedFreezes: () => ok(0),
  useBuyStreakFreeze: () => ({ mutate: jest.fn(), isPending: false, error: null }),
  useCircle: () => ({ id: 'c', name: 'Circle' }),
  useCircleStudy: () => ({ isError: false, data: undefined }),
  useCreateReflection: () => ({ mutate: jest.fn(), isPending: false, error: null }),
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
  it('seeds is happy', async () => {
    await render(<Seeds />)
    expect(screen.getByText('sheep:happy')).toBeTruthy()
  })
  it('reflect is thinking', async () => {
    await render(<Reflect />)
    expect(screen.getByText('sheep:thinking')).toBeTruthy()
  })
})
