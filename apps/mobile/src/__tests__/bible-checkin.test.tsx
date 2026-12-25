// Screen test: marking today's reading done opens the check-in celebration. Lives outside app/ so expo-router doesn't treat it as a route.
import { describe, expect, it, jest } from '@jest/globals'
import { fireEvent, render, screen } from '@testing-library/react-native'
import Bible from '../app/(main)/bible'
import { viewOf } from '../lib/reading-state'
import { bindReadingStore, getReadingState } from '../lib/reading-store'
import { highlightColors } from '../theme/tokens'

const mockPush = jest.fn()
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, navigate: jest.fn() }),
  useLocalSearchParams: () => ({ book: 'JHN', chapter: '3' }),
  useFocusEffect: jest.fn(),
}))
jest.mock('../hooks/use-auth-context', () => ({ useUserId: () => 'u1' }))
jest.mock('../services/annotations', () => ({ saveReadingPosition: jest.fn() }))
jest.mock('expo-secure-store', () => ({ getItem: () => null, setItem: () => undefined }))
jest.mock('../components/bible/VerseActionSheet', () => ({
  __esModule: true,
  default: ({ verse, onHighlight }: { verse: unknown; onHighlight: (c: string) => void }) =>
    verse
      ? ['sage', 'rose'].map((c) =>
          require('react').createElement(
            require('react-native').Text,
            { key: c, onPress: () => onHighlight(c) },
            `pick ${c}`,
          ),
        )
      : null,
}))
jest.mock('../components/bible/BookPicker', () => ({ __esModule: true, default: () => null }))
jest.mock('../lib/tab-bar', () => ({ setTabBarHidden: jest.fn() }))

const q = <T,>(data: T) => ({ data, isPending: false, isError: false })
let mockShared: unknown = null // a server without the shared streak
jest.mock('../hooks/queries', () => ({
  useSharedStreak: () => ({ data: mockShared }),
  useBookmarks: () => q([]),
  useChapter: () =>
    q({
      translation: 'web',
      verses: [{ verse: 1, text: 'For God so loved the world', bookId: 'JHN', chapter: 3 }],
    }),
  useChapterReflections: () => q([]),
  useCircle: () => ({ id: 'c1' }),
  useCircleStudy: () =>
    q({
      id: 'cs1',
      started_on: require('../lib/study-day').todayIso(),
      study: {
        total_days: 7,
        days: [
          {
            day_number: 1,
            title: 'T',
            book_id: 'JHN',
            chapter: 3,
            verse_start: 1,
            verse_end: 21,
            read_minutes: 5,
            question: 'q',
          },
        ],
      },
    }),
  useCompletions: () => q([]),
  useMarkDayComplete: () => ({
    mutate: (_day: number, opts?: { onSuccess?: () => void }) => opts?.onSuccess?.(),
  }),
  useReadingPosition: () => ({ data: undefined, isPending: true }),
  useToggleBookmark: () => ({ mutate: jest.fn() }),
}))

describe('Bible check-in', () => {
  it('opens the check-in celebration after Mark Day 1 as read', async () => {
    await render(<Bible />)
    await fireEvent.press(await screen.findByText('Mark Day 1 as read'))
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/celebrate', params: { kind: 'checkin' } })
  })

  it('with the shared streak nothing covers the reader: the moment waits for a tab', async () => {
    mockShared = { n: 3 }
    mockPush.mockClear()
    await render(<Bible />)
    await fireEvent.press(await screen.findByText('Mark Day 1 as read'))
    expect(mockPush).not.toHaveBeenCalled()
    mockShared = null
  })
})

describe('Bible highlights', () => {
  it('colors the verse on tap, without waiting for the server, and the last tap wins', async () => {
    bindReadingStore('u1')
    await render(<Bible />)
    await fireEvent.press(screen.getByText('For God so loved the world'))
    await fireEvent.press(screen.getByText('pick sage'))
    await fireEvent.press(screen.getByText('For God so loved the world'))
    await fireEvent.press(screen.getByText('pick rose'))
    expect(viewOf(getReadingState()).highlights['JHN:3:1']).toBe('rose')
    // closed the sheet, so only the verse itself can carry the color
    let node = screen.getByText('For God so loved the world').parent
    while (node && !JSON.stringify(node.props.style)?.includes(highlightColors.rose))
      node = node.parent
    expect(node).toBeTruthy()
  })
})
