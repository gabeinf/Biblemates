// Screen test for Notes and highlights. Lives outside app/ so expo-router doesn't treat it as a route.
import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { fireEvent, render, screen } from '@testing-library/react-native'
import Notes from '../app/(main)/notes'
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
jest.mock('../components/TabError', () => ({ TabErrorBoundary: () => null }))
jest.mock('../hooks/queries', () => ({
  useCircleFeed: () => ({ data: null }),
  useShareNote: () => jest.fn(),
}))

const view = () => viewOf(getReadingState())
const rows = () => screen.queryAllByTestId(/^kept-[A-Z0-9]{3}:/).map((r) => r.props.testID)

beforeEach(() => {
  jest.clearAllMocks()
  mockParams = {}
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

describe('Notes and highlights', () => {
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

  it('Back leaves the page', async () => {
    await render(<Notes />)
    await fireEvent.press(screen.getByLabelText('Back'))
    expect(mockBack).toHaveBeenCalled()
  })
})
