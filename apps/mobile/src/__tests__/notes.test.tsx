// Screen test for Notes and highlights. Lives outside app/ so expo-router doesn't treat it as a route.
import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { Alert } from 'react-native'
import Notes from '../app/(main)/notes'
import { bindJournalStore, forgetJournal, getJournal, saveEntry } from '../lib/journal-store'
import { emptyBase, viewOf } from '../lib/reading-state'
import {
  bindReadingStore,
  getReadingState,
  highlightVerse,
  noteVerse,
  setReadingFailed,
  applyServerReading,
} from '../lib/reading-store'

let mockParams: { tab?: string } = {}
const mockNavigate = jest.fn()
const mockBack = jest.fn()
jest.mock('expo-router', () => ({
  useRouter: () => ({ navigate: mockNavigate, back: mockBack, canGoBack: () => true }),
  useLocalSearchParams: () => mockParams,
}))
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }))
jest.mock('expo-secure-store', () => ({ getItem: () => null, setItem: () => undefined }))
jest.mock('../components/ui/LambView', () => ({ LambView: () => null }))
jest.mock('@expo/vector-icons/Ionicons', () => ({ __esModule: true, default: () => null }))
jest.mock('../hooks/use-auth-context', () => ({ useUserId: () => 'u1' }))
type Q = { data?: unknown[]; isError: boolean; refetch: () => void }
let mockBookmarks: Q
let mockReflections: Q
const mockToggle = jest.fn()
const mockDelete = jest.fn()
jest.mock('../hooks/queries', () => ({
  useBookmarks: () => mockBookmarks,
  useToggleBookmark: () => ({ mutate: mockToggle }),
  useReflections: () => mockReflections,
  useMyCircle: () => ({ data: { id: 'c1' } }),
  useMembers: () => ({ data: [{ user_id: 'u2', profile: { display_name: 'Boaz Ben' } }] }),
  useEncourage: () => ({ mutate: jest.fn() }),
  useDeleteReflection: () => ({ mutate: mockDelete }),
  useCircleFeed: () => ({ data: null }),
  useShareNote: () => jest.fn(),
}))

const view = () => viewOf(getReadingState())
const rows = () => screen.queryAllByTestId(/^kept-[A-Z0-9]{3}:/).map((r) => r.props.testID)

beforeEach(() => {
  jest.clearAllMocks()
  mockParams = { tab: 'notes' }
  bindJournalStore('u1')
  forgetJournal()
  mockBookmarks = { data: [], isError: false, refetch: jest.fn() }
  mockReflections = { data: [], isError: false, refetch: jest.fn() }
  setReadingFailed(false)
  bindReadingStore(null)
  bindReadingStore('u1')
  applyServerReading(emptyBase())
})

/** Three notes, the Psalm one written last. */
function three() {
  noteVerse('JHN', 3, 16, 'Loved.', 1000)
  noteVerse('PSA', 23, 1, 'Shepherd.', 3000)
  noteVerse('JHN', 1, 1, 'Word.', 2000)
}

describe('Activity log: notes, highlights and bookmarks', () => {
  it('says how to save one, and opens the Bible', async () => {
    await render(<Notes />)
    expect(screen.getByText('Tap a verse while you read to save it here.')).toBeTruthy()
    await fireEvent.press(screen.getByLabelText('Open the Bible'))
    expect(mockNavigate).toHaveBeenCalledWith({
      pathname: '/reader',
      params: { book: 'JHN', chapter: '1' },
    })
  })

  it('lists newest first, grouped by book, with the verse, and a tap opens the reader there', async () => {
    three()
    await render(<Notes />)
    expect(rows()).toEqual(['kept-PSA:23:1', 'kept-JHN:1:1', 'kept-JHN:3:16'])
    expect(screen.getByText('Psalms')).toBeTruthy()
    expect(screen.getByText('The LORD is my shepherd; I shall not want.')).toBeTruthy()
    await fireEvent.press(screen.getByLabelText(/^John 3:16\./))
    expect(mockNavigate).toHaveBeenCalledWith({
      pathname: '/reader',
      params: { book: 'JHN', chapter: '3', verse: '16' },
    })
  })

  it('searches the reference, the verse and the note', async () => {
    three()
    await render(<Notes />)
    await fireEvent.changeText(screen.getByTestId('kept-search'), 'so loved')
    expect(rows()).toEqual(['kept-JHN:3:16'])
    await fireEvent.changeText(screen.getByTestId('kept-search'), 'zzz')
    expect(screen.getByText('Nothing found.')).toBeTruthy()
  })

  it('edits a note, and deletes one with Undo, back in its old place', async () => {
    three()
    await render(<Notes />)
    await fireEvent.press(screen.getByLabelText('Edit John 1:1'))
    await fireEvent.changeText(screen.getByTestId('note-input'), 'In the beginning.')
    await fireEvent.press(screen.getByTestId('note-save'))
    expect(view().notes['JHN:1:1']).toBe('In the beginning.')

    await fireEvent.press(screen.getByLabelText('Delete Psalm 23:1'))
    expect(view().notes['PSA:23:1']).toBeUndefined()
    await fireEvent.press(screen.getByLabelText('Undo'))
    expect(view().notes['PSA:23:1']).toBe('Shepherd.')
    expect(view().noteAt['PSA:23:1']).toBe(3000)
    expect(screen.queryByTestId('kept-undo')).toBeNull()
  })

  it('opens on Highlights when asked, changes a color and removes with Undo', async () => {
    mockParams = { tab: 'highlights' }
    highlightVerse('PSA', 23, 1, '#FFE9A8', 5000)
    await render(<Notes />)
    await fireEvent.press(screen.getByLabelText('Edit Psalm 23:1'))
    await fireEvent.press(screen.getByLabelText('Highlight #D6F0C2'))
    expect(view().highlights['PSA:23:1']).toBe('#D6F0C2')
    expect(view().hlAt['PSA:23:1']).toBe(5000) // another color, same day
    await fireEvent.press(screen.getByLabelText('Delete Psalm 23:1'))
    expect(view().highlights).toEqual({})
    await fireEvent.press(screen.getByLabelText('Undo'))
    expect(view().highlights['PSA:23:1']).toBe('#D6F0C2')
  })

  it('lists the bookmarks, and removes one with Undo', async () => {
    mockParams = { tab: 'bookmarks' }
    const row = (book_id: string, chapter: number, verse: number, created_at: string) => ({
      user_id: 'u1',
      book_id,
      chapter,
      verse,
      created_at,
    })
    mockBookmarks.data = [row('PSA', 23, 1, '2026-12-02'), row('JHN', 3, 16, '2026-12-03')]
    await render(<Notes />)
    expect(rows()).toEqual(['kept-JHN:3:16', 'kept-PSA:23:1'])
    expect(screen.queryByLabelText('Edit John 3:16')).toBeNull()
    await fireEvent.press(screen.getByLabelText('Delete John 3:16'))
    const at = { bookId: 'JHN', chapter: 3, verses: [16] }
    expect(mockToggle).toHaveBeenLastCalledWith({ ...at, on: false }, expect.anything())
    expect(screen.getByText('Bookmark removed')).toBeTruthy()
    await fireEvent.press(screen.getByLabelText('Undo'))
    expect(mockToggle).toHaveBeenLastCalledWith({ ...at, on: true, at: '2026-12-03T00:00:00.000Z' })
  })

  it.each(['bookmarks', 'reflections'])(
    '%s that did not load can be asked for again',
    async (tab) => {
      mockParams = { tab }
      const refetch = jest.fn()
      mockBookmarks = mockReflections = { isError: true, refetch }
      await render(<Notes />)
      expect(screen.queryByText(/Tap a verse/)).toBeNull()
      await fireEvent.press(screen.getByText('Try again'))
      expect(refetch).toHaveBeenCalledTimes(1)
    },
  )

  it('has no Reflections tab for who has none, and an old link then opens All', async () => {
    mockParams = { tab: 'reflections' }
    three()
    await render(<Notes />)
    expect(screen.queryByRole('tab', { name: 'Reflections' })).toBeNull()
    expect(screen.getAllByTestId(/^log-Note-/)).toHaveLength(3)
  })

  it('shows my reflections and those shared with me; mine can be deleted, and a verse opens', async () => {
    mockParams = { tab: 'reflections' }
    const base = {
      circle_id: 'c1',
      circle_study_id: null,
      day_number: null,
      book_id: 'JHN',
      chapter: 15,
      verse: 4,
      visibility: 'private',
      created_at: '2026-12-01T10:00:00Z',
      encouragements: [],
    }
    mockReflections.data = [
      { ...base, id: 'r1', user_id: 'u1', body: 'Stay close.' },
      {
        ...base,
        id: 'r2',
        user_id: 'u2',
        body: 'He is near.',
        visibility: 'circle',
        book_id: null,
        chapter: null,
        verse: null,
        day_number: 3,
      },
    ]
    const alert = jest.spyOn(Alert, 'alert')
    await render(<Notes />)
    expect(screen.getByText('“He is near.”')).toBeTruthy()
    expect(screen.getByText('Boaz')).toBeTruthy()
    expect(screen.getByText('Day 3')).toBeTruthy()
    expect(screen.getAllByLabelText('Delete reflection')).toHaveLength(1)
    await fireEvent.press(screen.getByLabelText('Delete reflection'))
    alert.mock.calls.at(-1)![2]!.find((b) => b.text === 'Delete')!.onPress!()
    expect(mockDelete).toHaveBeenCalledWith('r1')
    await fireEvent.press(screen.getByText('John 15:4'))
    expect(mockNavigate).toHaveBeenCalledWith({
      pathname: '/reader',
      params: { book: 'JHN', chapter: '15', verse: '4' },
    })
    await fireEvent.changeText(screen.getByTestId('kept-search'), 'near')
    expect(screen.queryByText('“Stay close.”')).toBeNull()
  })

  it('Back leaves the page', async () => {
    await render(<Notes />)
    await fireEvent.press(screen.getByLabelText('Back'))
    expect(mockBack).toHaveBeenCalled()
  })
})

describe('Activity log: All and Journal', () => {
  const now = new Date()
  const ago = (days: number) =>
    new Date(now.getFullYear(), now.getMonth(), now.getDate() - days, 12).getTime()
  const key = (at: number) => {
    const d = new Date(at)
    const two = (n: number) => String(n).padStart(2, '0')
    return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`
  }
  const write = (id: string, at: number, body: string, kind: 'gratitude' | 'journal' = 'journal') =>
    saveEntry({
      id,
      day: key(at),
      kind,
      question: kind === 'gratitude' ? 'What are you thankful for?' : '',
      body,
      ref: null,
      createdAt: at,
    })
  const cards = () => screen.queryAllByTestId(/^log-/).map((r) => r.props.testID)

  beforeEach(() => {
    mockParams = {}
  })

  it('is what an old link opens: everything newest first, by day', async () => {
    write('a', ago(1), 'Rain.', 'gratitude')
    noteVerse('PSA', 23, 1, 'Shepherd.', ago(0))
    highlightVerse('JHN', 3, 16, '#FFE9A8', ago(3))
    await render(<Notes />)
    expect(screen.getByRole('header', { name: 'Activity log' })).toBeTruthy()
    expect(cards()).toEqual(['log-Note-PSA:23:1', 'log-a', 'log-Highlight-JHN:3:16'])
    expect(screen.getByText('Today')).toBeTruthy()
    expect(screen.getByText('Yesterday')).toBeTruthy()
    expect(screen.getByText('What are you thankful for?')).toBeTruthy()
    await fireEvent.changeText(screen.getByTestId('kept-search'), 'rain')
    expect(cards()).toEqual(['log-a'])
  })

  it('has Woolly and one button when there is nothing, and writes a free entry', async () => {
    await render(<Notes />)
    await fireEvent.press(screen.getByRole('button', { name: 'New entry' }))
    await fireEvent.changeText(screen.getByTestId('entry-input'), 'A quiet day.')
    await fireEvent.press(screen.getByTestId('entry-save'))
    expect(screen.queryByTestId('entry-page')).toBeNull()
    expect(screen.getByText('A quiet day.')).toBeTruthy()
    expect(Object.values(getJournal().entries)).toEqual([
      expect.objectContaining({ kind: 'journal', body: 'A quiet day.' }),
    ])
  })

  it('filters by kind, opens to read whole, edits, and deletes with Undo', async () => {
    mockParams = { tab: 'journal' }
    write('a', ago(1), 'Rain.', 'gratitude')
    write('b', ago(0), 'Long day.')
    await render(<Notes />)
    await fireEvent.press(screen.getByRole('tab', { name: 'Gratitude' }))
    expect(cards()).toEqual(['log-a'])
    await fireEvent.press(screen.getByTestId('log-a'))
    expect(screen.getByTestId('entry-body').props.children).toBe('Rain.')
    await fireEvent.press(screen.getByTestId('entry-save')) // Edit
    await fireEvent.changeText(screen.getByTestId('entry-input'), 'Warm rain.')
    await fireEvent.press(screen.getByTestId('entry-save'))
    expect(getJournal().entries.a.body).toBe('Warm rain.')
    await fireEvent.press(screen.getByRole('button', { name: 'Delete entry' }))
    expect(cards()).toEqual([])
    await fireEvent.press(screen.getByLabelText('Undo'))
    expect(cards()).toEqual(['log-a'])
    expect(getJournal().entries.a).toMatchObject({ body: 'Warm rain.' })
    expect(getJournal().entries.a.deleted).toBeUndefined()
  })

  it('brings back what was written one month ago', async () => {
    const last = new Date(now.getFullYear(), now.getMonth(), 0).getDate()
    const then = new Date(
      now.getFullYear(),
      now.getMonth() - 1,
      Math.min(now.getDate(), last),
      12,
    ).getTime()
    write('m', then, 'Praying for peace.')
    await render(<Notes />)
    await fireEvent.press(screen.getByTestId('month-ago'))
    expect(screen.getByTestId('entry-body').props.children).toBe('Praying for peace.')
  })
})
