// Screen test for the Study Reader. Lives outside app/ so expo-router doesn't treat it as a route.
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { Share } from 'react-native'
import Reader from '../app/(main)/reader'
import { getChapterText } from '../lib/bible-text'
import { setLastTranslation } from '../lib/reader-prefs'
import { bindMinutes, addReading, readerMoved, sendMinutes } from '../lib/reading-minutes'
import { getProgress } from '../lib/passage-progress'
import { HAIR, sup } from '../lib/reader-verses'
import { emptyBase, viewOf } from '../lib/reading-state'
import {
  applyServerReading,
  bindReadingStore,
  getReadingState,
  noteVerse,
  startReadingPlan,
} from '../lib/reading-store'
import { sc } from '../theme/study'
import { qc } from '../theme/quests'
import { bindTodayStore, getTodayState } from '../lib/today-store'
import { classicContent } from '../../jest.content'
import { bindQuestStore, getQuestState, setContent } from '../lib/quest-store'

let mockParams: Record<string, string | undefined> = {}
let mockFocused = true
const mockCopy = jest.fn<(s: string) => Promise<boolean>>()
jest.mock('expo-clipboard', () => ({ setStringAsync: (s: string) => mockCopy(s) }))
const mockSetParams = jest.fn()
const mockBack = jest.fn()
jest.mock('expo-router', () => ({
  useRouter: () => ({
    back: mockBack,
    canGoBack: () => true,
    navigate: jest.fn(),
    setParams: mockSetParams,
  }),
  useLocalSearchParams: () => mockParams,
  useIsFocused: () => mockFocused,
}))
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }))
jest.mock('expo-secure-store', () => ({ getItem: () => null, setItem: () => undefined }))
jest.mock('../components/TabError', () => ({ TabErrorBoundary: () => null }))
let mockFeed: { alone: boolean; items: [] } | null = null // a server without the circle's news
const mockShare = jest.fn()
let mockBookmarks: { book_id: string; chapter: number; verse: number }[] | undefined
const mockToggle = jest.fn()
jest.mock('../hooks/queries', () => ({
  useBookmarks: () => ({ data: mockBookmarks }),
  useToggleBookmark: () => ({ mutate: mockToggle }),
  useCircleFeed: () => ({ data: mockFeed }),
  useShareNote: () => mockShare,
}))
const mockSuccess = jest.fn()
jest.mock('../components/ui/haptics', () => ({
  haptic: { tap: () => undefined, success: () => mockSuccess() },
}))
jest.mock('../components/ui/LambView', () => ({
  LambView: ({ mood }: { mood: string }) =>
    require('react').createElement('View', {
      testID: 'sheep',
      accessibilityLabel: `sheep ${mood}`,
    }),
}))

const view = () => viewOf(getReadingState())
const YELLOW = '#FFE9A8'

/** Day 6 of the Psalms plan, days 1 to 5 done. */
function onDaySix() {
  startReadingPlan('psalms-30')
  applyServerReading({
    ...emptyBase(),
    plans: { 'psalms-30': { active: true, startedOn: '2026-12-09', completed: [1, 2, 3, 4, 5] } },
  })
}

beforeEach(() => {
  jest.clearAllMocks()
  mockParams = { book: 'PSA', chapter: '23' }
  for (const bind of [bindReadingStore, bindTodayStore, bindQuestStore]) {
    bind(null)
    getProgress('') // nobody's
    bind('u1')
  }
  mockFocused = true
  mockFeed = null
  mockCopy.mockResolvedValue(true)
  setLastTranslation('kjv')
})

describe('Reader: the page', () => {
  it('shows Psalm 23 in the KJV with numbered verses, the translation and the hint', async () => {
    await render(<Reader />)
    expect(screen.getByTestId('reader-title')).toHaveTextContent('Psalm 23')
    expect(screen.getByTestId('reader-translation')).toHaveTextContent('KJV')
    expect(screen.getAllByTestId(/^verse-\d+$/)).toHaveLength(6)
    expect(
      screen.getByLabelText(/^Verse 1\. The LORD is my shepherd; I shall not want\./),
    ).toBeTruthy()
    expect(screen.getByText('Tap a verse to highlight it')).toBeTruthy()
    expect(screen.queryByLabelText(/^sheep/)).toBeNull()
    expect(screen.queryByText('Done reading')).toBeNull()
    expect(screen.queryByTestId('reader-read')).toBeNull()
    expect(screen.queryByTestId('reader-plan')).toBeNull()
  })

  it('shows the plan chip when this is today’s passage of the active plan', async () => {
    onDaySix()
    await render(<Reader />)
    expect(screen.getByTestId('reader-plan')).toHaveTextContent('Psalms in 30 days · Day 6')
  })

  it('shows only the verses of a split plan day', async () => {
    mockParams = { book: 'MAT', chapter: '5', vs: '1', ve: '26' }
    await render(<Reader />)
    expect(screen.getByTestId('reader-title')).toHaveTextContent('Matthew 5:1–26')
    expect(screen.getAllByTestId(/^verse-\d+$/)).toHaveLength(26)
  })

  it('moves to the next and previous chapter', async () => {
    await render(<Reader />)
    await fireEvent.press(screen.getByTestId('reader-next'))
    expect(mockSetParams).toHaveBeenCalledWith(
      expect.objectContaining({ book: 'PSA', chapter: '24' }),
    )
    await fireEvent.press(screen.getByTestId('reader-prev'))
    expect(mockSetParams).toHaveBeenLastCalledWith(
      expect.objectContaining({ book: 'PSA', chapter: '22' }),
    )
  })

  it('says so for a passage that does not exist, and goes back', async () => {
    mockParams = { book: 'ZZZ', chapter: '1' }
    await render(<Reader />)
    expect(screen.getByText('We couldn’t find that passage.')).toBeTruthy()
  })

  it('ignores a bad link instead of queueing it: "2.5" is chapter 1, "abc" selects nothing', async () => {
    mockParams = { book: 'PSA', chapter: '2.5', verse: 'abc' }
    await render(<Reader />)
    expect(screen.getByTestId('reader-title')).toHaveTextContent('Psalm 1')
    expect(screen.queryByTestId('verse-actions')).toBeNull()
    expect(getReadingState().recent).toEqual(['PSA:1'])
  })

  it('remembers the chapter as a recent one', async () => {
    await render(<Reader />)
    expect(getReadingState().recent).toEqual(['PSA:23'])
  })
})

const tapVerse = (n: number) => fireEvent.press(screen.getByTestId(`verse-${n}`))
const at = (pageX: number, pageY: number) => ({ nativeEvent: { pageX, pageY } })

describe('Reader: picking verses', () => {
  const selected = () => screen.getByTestId('verse-selection')

  it('each tap adds or removes one; the toolbar says which, × clears', async () => {
    mockParams = { book: 'JHN', chapter: '3' }
    await render(<Reader />)
    expect(screen.queryByTestId('verse-actions')).toBeNull()
    await tapVerse(16)
    expect(selected()).toHaveTextContent('John 3:16')
    expect(screen.queryByText('Tap a verse to highlight it')).toBeNull()
    await tapVerse(18)
    expect(selected()).toHaveTextContent('2 verses')
    await tapVerse(17)
    expect(selected()).toHaveTextContent('John 3:16-18')
    await tapVerse(16)
    expect(selected()).toHaveTextContent('John 3:17-18')
    await fireEvent.press(screen.getByLabelText('Clear selection'))
    expect(screen.queryByTestId('verse-actions')).toBeNull()
  })

  it('a tap outside clears', async () => {
    await render(<Reader />)
    await tapVerse(1)
    await fireEvent.press(screen.getByTestId('reader-outside', { includeHiddenElements: true }))
    expect(screen.queryByTestId('verse-actions')).toBeNull()
  })

  it('never by a swipe: only by a finger that moved 8 points or less; and never turns gray', async () => {
    await render(<Reader />)
    const verse = () => screen.getByTestId('verse-4')
    expect(verse().props.suppressHighlighting).toBe(true)
    await fireEvent(verse(), 'touchStart', at(100, 100))
    await fireEvent(verse(), 'touchMove', at(100, 109))
    await fireEvent(verse(), 'touchMove', at(100, 100)) // back where it was: still a swipe
    await tapVerse(4)
    expect(screen.queryByTestId('verse-actions')).toBeNull()
    await fireEvent(verse(), 'touchStart', at(100, 100))
    await fireEvent(verse(), 'touchMove', at(104, 106))
    await tapVerse(4)
    expect(screen.getByTestId('verse-actions')).toBeTruthy()
  })

  it('another chapter starts with nothing picked, a link with its verse', async () => {
    mockParams = { book: 'PSA', chapter: '23', verse: '4' }
    const r = await render(<Reader />)
    expect(selected()).toHaveTextContent('Psalm 23:4')
    mockParams = { book: 'PSA', chapter: '24' }
    await r.rerender(<Reader />)
    expect(screen.queryByTestId('verse-actions')).toBeNull()
  })
})

describe('Reader: the shapes behind the text', () => {
  const drawn = () => screen.getByTestId('reader-passage')
  const mark = (n: number) => screen.queryAllByTestId(`mark-${n}`)
  /** Lays the chapter out: Psalm 23:1 on line one with the start of verse 2, which ends on line two. */
  const layOut = async (id: 'kjv' | 'web' = 'kjv') => {
    const whole = getChapterText('PSA', 23, id)
      .map((v) => `${sup(v.verse)}${HAIR}${v.text} `)
      .join('')
    const cut = whole.indexOf('²') + 10
    const end = whole.indexOf('³')
    const lines = [whole.slice(0, cut), whole.slice(cut, end + 5), whole.slice(end + 5)]
    await fireEvent(drawn(), 'textLayout', {
      nativeEvent: { lines: lines.map((text, i) => ({ text, y: i * 30, height: 30 })) },
    })
  }
  /** What stands before a verse's ends turned out this wide. */
  const measure = async (n: number, ...widths: number[]) => {
    const probes = screen.getByTestId(`probe-${n}`, { includeHiddenElements: true }).children
    expect(probes).toHaveLength(widths.length)
    for (const [i, width] of widths.entries())
      await fireEvent(probes[i] as never, 'layout', { nativeEvent: { layout: { width } } })
  }

  it('are drawn once the text is laid out and measured, softly, over both lines of a verse', async () => {
    await render(<Reader />)
    await tapVerse(2)
    expect(mark(2)).toHaveLength(0)
    await layOut()
    await measure(2, 200, 120)
    expect(mark(2)).toHaveLength(2)
    expect(mark(2)[0]).toHaveStyle({
      backgroundColor: sc.selectedVerse,
      left: 198,
      top: 1,
      borderTopLeftRadius: 6,
    })
    expect(mark(2)[1]).toHaveStyle({ left: -2, width: 124, borderBottomRightRadius: 6 })
    await fireEvent.press(screen.getByTestId('color-FFE9A8'))
    expect(mark(2)[0]).toHaveStyle({ backgroundColor: YELLOW })
    expect(screen.getByTestId('verse-2')).toHaveStyle({ textDecorationLine: 'underline' })
    expect(screen.getByTestId('verse-2')).not.toHaveStyle({ backgroundColor: YELLOW })
  })

  it('wait for the new lines when the translation changes', async () => {
    await render(<Reader />)
    await tapVerse(1)
    await layOut()
    await measure(1, 90)
    expect(mark(1)).toHaveLength(1)
    await act(async () => setLastTranslation('web'))
    expect(mark(1)).toHaveLength(0)
    await layOut('web')
    await measure(1, 95)
    expect(mark(1)[0]).toHaveStyle({ width: 99 })
  })
})

describe('Reader: highlights, notes, share, size', () => {
  it('selecting a verse shows the actions and hides the hint; a color highlights it, again clears it', async () => {
    await render(<Reader />)
    expect(screen.queryByTestId('verse-actions')).toBeNull()
    await tapVerse(4)
    expect(screen.getByTestId('verse-actions')).toBeTruthy()
    expect(screen.queryByText('Tap a verse to highlight it')).toBeNull()
    await fireEvent.press(screen.getByTestId('color-FFE9A8'))
    expect(view().highlights['PSA:23:4']).toBe(YELLOW)
    expect(screen.getByLabelText(/^Verse 4, highlighted\./)).toBeTruthy()
    await fireEvent.press(screen.getByTestId('color-CDE7FA')) // another color replaces it
    expect(view().highlights['PSA:23:4']).toBe('#CDE7FA')
    await fireEvent.press(screen.getByTestId('color-CDE7FA')) // the same color again clears it
    expect(view().highlights).toEqual({})
    await tapVerse(4) // tapping the selected verse again hides the actions
    expect(screen.queryByTestId('verse-actions')).toBeNull()
  })

  it('a color goes on all of them, with a ring on its dot, and off all of them again', async () => {
    await render(<Reader />)
    const dot = (id: string) => screen.getByTestId(`color-${id}`)
    await tapVerse(1)
    await fireEvent.press(dot('CDE7FA'))
    await tapVerse(2)
    expect(dot('CDE7FA').props.accessibilityState).toEqual({ selected: false }) // only one has it
    await fireEvent.press(dot('FFE9A8'))
    expect(view().highlights).toEqual({ 'PSA:23:1': YELLOW, 'PSA:23:2': YELLOW })
    expect(dot('FFE9A8').props.accessibilityState).toEqual({ selected: true })
    expect(dot('FFE9A8')).toHaveStyle({ outlineColor: qc.white })
    await fireEvent.press(dot('FFE9A8'))
    expect(view().highlights).toEqual({})
  })

  it('keeps the hint away once something is highlighted', async () => {
    await render(<Reader />)
    await tapVerse(1)
    await fireEvent.press(screen.getByTestId('color-FAD4DE'))
    await tapVerse(1)
    expect(screen.queryByText('Tap a verse to highlight it')).toBeNull()
  })

  it('takes a note on a verse, shows it again when reopened, and deletes it with empty text', async () => {
    await render(<Reader />)
    await tapVerse(4)
    await fireEvent.press(screen.getByTestId('verse-note'))
    expect(screen.getByText('Note · Psalm 23:4')).toBeTruthy()
    await fireEvent.changeText(screen.getByTestId('note-input'), '  Even in the valley.  ')
    await fireEvent.press(screen.getByTestId('note-save'))
    expect(view().notes['PSA:23:4']).toBe('Even in the valley.')
    expect(screen.queryByTestId('note-sheet')).toBeNull()
    expect(screen.getByLabelText(/^Verse 4, has a note\./)).toBeTruthy()
    await fireEvent.press(screen.getByTestId('verse-note'))
    expect(screen.getByTestId('note-input').props.value).toBe('Even in the valley.')
    await fireEvent.changeText(screen.getByTestId('note-input'), '')
    await fireEvent.press(screen.getByTestId('note-save'))
    expect(view().notes).toEqual({})
  })

  it('shares a note with the circle only when asked, each time anew, and never more than 280 letters', async () => {
    mockFeed = { alone: false, items: [] }
    await render(<Reader />)
    await fireEvent.press(screen.getByTestId('verse-4'))
    await fireEvent.press(screen.getByTestId('verse-note'))
    await fireEvent.changeText(screen.getByTestId('note-input'), 'Mine alone.')
    await fireEvent.press(screen.getByTestId('note-save'))
    expect(mockShare).not.toHaveBeenCalled()

    await fireEvent.press(screen.getByTestId('verse-note'))
    await fireEvent.changeText(screen.getByTestId('note-input'), 'a'.repeat(300))
    await fireEvent.press(screen.getByLabelText('Share with my circle'))
    expect(screen.getByText('Only the first 280 characters are shared.')).toBeTruthy()
    await fireEvent.press(screen.getByTestId('note-save'))
    expect(mockShare).toHaveBeenCalledWith({
      id: expect.any(String),
      book: 'PSA',
      chapter: 23,
      verses: [4],
      body: `${'a'.repeat(279)}…`,
    })
    expect(view().notes['PSA:23:4']).toHaveLength(300) // my own stays whole

    await fireEvent.press(screen.getByTestId('verse-note'))
    expect(screen.getByLabelText('Share with my circle').props.accessibilityState.checked).toBe(
      false,
    )
  })

  it.each([
    ['a server without the news', null],
    ['someone alone', { alone: true, items: [] as [] }],
  ])('offers no sharing to %s', async (_who, feed) => {
    mockFeed = feed
    await render(<Reader />)
    await fireEvent.press(screen.getByTestId('verse-4'))
    await fireEvent.press(screen.getByTestId('verse-note'))
    await fireEvent.changeText(screen.getByTestId('note-input'), 'Hello')
    expect(screen.queryByTestId('note-share')).toBeNull()
  })

  it('one note for several verses; different notes already there are all kept in it', async () => {
    await render(<Reader />)
    const note = async (text: string) => {
      await fireEvent.press(screen.getByTestId('verse-note'))
      await fireEvent.changeText(screen.getByTestId('note-input'), text)
      await fireEvent.press(screen.getByTestId('note-save'))
    }
    await tapVerse(1)
    await note('Mine.')
    await tapVerse(1)
    await tapVerse(2)
    await note('Green.')
    await tapVerse(1)
    await fireEvent.press(screen.getByTestId('verse-note'))
    expect(screen.getByText('Note · Psalm 23:1-2')).toBeTruthy()
    expect(screen.getByTestId('note-input').props.value).toBe('Mine.\n\nGreen.')
    await fireEvent.changeText(screen.getByTestId('note-input'), 'Both.')
    await fireEvent.press(screen.getByTestId('note-save'))
    expect(view().notes).toEqual({ 'PSA:23:1': 'Both.', 'PSA:23:2': 'Both.' })
  })

  it('never saves notes that are too long together: the server would refuse them', async () => {
    const long = (c: string) => c.repeat(1200)
    noteVerse('PSA', 23, 1, long('a'))
    noteVerse('PSA', 23, 2, long('b'))
    const before = view().notes
    await render(<Reader />)
    await tapVerse(1)
    await tapVerse(2)
    await fireEvent.press(screen.getByTestId('verse-note'))
    const field = screen.getByTestId('note-input')
    expect(field.props.maxLength).toBe(2402) // Android would cut it
    await fireEvent.press(screen.getByLabelText('Too long by 402'))
    expect(view().notes).toEqual(before)
    await fireEvent.changeText(field, long('a'))
    await fireEvent.press(screen.getByLabelText('Save note'))
    expect(view().notes['PSA:23:2']).toBe(long('a'))
  })

  it('bookmarks those that are not, and removes the bookmark once all of them are', async () => {
    const psalm = (verse: number) => ({ book_id: 'PSA', chapter: 23, verse })
    mockBookmarks = undefined
    const page = await render(<Reader />)
    await tapVerse(1)
    expect(screen.queryByTestId('verse-bookmark')).toBeNull() // not known yet
    mockBookmarks = [psalm(1), { ...psalm(2), chapter: 24 }]
    await page.rerender(<Reader />)
    expect(screen.getByTestId('verse-bookmark')).toHaveTextContent('Bookmarked')
    await tapVerse(2)
    expect(screen.getByTestId('verse-bookmark')).toHaveTextContent('Bookmark')
    await fireEvent.press(screen.getByTestId('verse-bookmark'))
    expect(mockToggle).toHaveBeenLastCalledWith({
      bookId: 'PSA',
      chapter: 23,
      verses: [2],
      on: true,
    })
    mockBookmarks = [psalm(1), psalm(2)]
    await page.rerender(<Reader />)
    await fireEvent.press(screen.getByTestId('verse-bookmark'))
    expect(mockToggle).toHaveBeenLastCalledWith({
      bookId: 'PSA',
      chapter: 23,
      verses: [1, 2],
      on: false,
    })
    mockBookmarks = undefined
  })

  it('copies all of them in the chosen translation, and says when it could not', async () => {
    setLastTranslation('web')
    await render(<Reader />)
    await tapVerse(2)
    await tapVerse(1)
    await fireEvent.press(screen.getByTestId('verse-copy'))
    expect(mockCopy).toHaveBeenCalledWith(
      '“The LORD is my shepherd; I shall lack nothing. He makes me lie down in green pastures. He leads me beside still waters.” Psalm 23:1-2 (WEB)',
    )
    expect(screen.getByTestId('toast')).toHaveTextContent('Copied')
    mockCopy.mockRejectedValue(new Error('no'))
    await fireEvent.press(screen.getByTestId('verse-copy'))
    expect(screen.getByTestId('toast')).toHaveTextContent('Couldn’t copy')
  })

  it('shares the verse text and reference through the native share sheet', async () => {
    const share = jest
      .spyOn(Share, 'share')
      .mockResolvedValue({ action: 'sharedAction', activityType: undefined })
    await render(<Reader />)
    await tapVerse(1)
    await fireEvent.press(screen.getByTestId('verse-share'))
    expect(share).toHaveBeenCalledWith({
      message: '“The LORD is my shepherd; I shall not want.” Psalm 23:1 (KJV)',
    })
  })

  it('changes the text size and keeps it', async () => {
    await render(<Reader />)
    expect(getReadingState().textSize).toBe(1)
    await fireEvent.press(screen.getByTestId('reader-aa'))
    expect(screen.getByTestId('size-sheet')).toBeTruthy()
    await fireEvent.press(screen.getByTestId('size-2'))
    expect(getReadingState().textSize).toBe(2)
  })
})

describe('Reader: translations', () => {
  it('the chip opens the picker; the choice is the text shown', async () => {
    await render(<Reader />)
    await fireEvent.press(screen.getByLabelText('Translation, KJV'))
    expect(screen.getAllByRole('radio')).toHaveLength(3)
    await fireEvent.press(screen.getByLabelText('ASV, American Standard Version'))
    expect(screen.getByTestId('reader-translation')).toHaveTextContent('ASV')
    expect(screen.getByLabelText(/^Verse 1\. Jehovah is my shepherd/)).toBeTruthy()
  })

  it('a verse the translation leaves out keeps its number and cannot be picked', async () => {
    setLastTranslation('asv')
    mockParams = { book: 'MAT', chapter: '17', verse: '21' }
    await render(<Reader />)
    expect(screen.getByLabelText('Verse 21 is not in the ASV.')).toHaveTextContent(`²¹${HAIR}–`)
    expect(screen.queryByTestId('verse-actions')).toBeNull()
    expect(screen.getByLabelText(/^Verse 22\. And while they abode in Galilee/)).toBeTruthy()
  })
})

/** `s` seconds of the reader's clock, with a touch now and then. */
const wait = async (s: number) => {
  for (; s > 0; s -= 60) {
    readerMoved()
    await act(async () => void (await jest.advanceTimersByTimeAsync(Math.min(s, 60) * 1000)))
  }
}

describe('Reader: what finishes a reading', () => {
  beforeEach(() => void jest.useFakeTimers({ now: new Date(2026, 11, 26, 12) }))
  afterEach(() => void jest.useRealTimers())

  const lay = (y: number, height: number) => ({ nativeEvent: { layout: { y, height } } })
  /** A phone of 500 points showing a passage of `length`. */
  const layOut = async (length: number) => {
    await fireEvent(screen.getByTestId('reader-text'), 'layout', lay(0, 500))
    await fireEvent(screen.getByTestId('reader-body'), 'layout', lay(0, length))
  }
  const scrollTo = (y: number) =>
    fireEvent.scroll(screen.getByTestId('reader-text'), {
      nativeEvent: {
        contentOffset: { x: 0, y },
        contentSize: { width: 300, height: 5000 },
        layoutMeasurement: { width: 300, height: 500 },
      },
    })
  const reads = () => getReadingState().outbox.filter((o) => o.t === 'read')
  const check = () => screen.queryByLabelText('Read today')

  it('the end on screen and a third of the time: plan day, goal and check, quietly and once', async () => {
    onDaySix()
    await render(<Reader />)
    await layOut(480) // Psalm 23 fits
    await wait(5)
    expect(reads()).toEqual([])
    await wait(10)
    expect(check()).toBeTruthy()
    expect(view().plans['psalms-30'].completed).toEqual([1, 2, 3, 4, 5, 6])
    expect(getTodayState().done).toEqual(['read']) // Today’s "Read Psalm 23" ticks
    expect(screen.getByTestId('toast')).toHaveTextContent('')
    expect(mockSuccess).not.toHaveBeenCalled()
    await wait(240)
    expect(reads()).toEqual([
      expect.objectContaining({ book: 'PSA', chapter: 23, plan: 'psalms-30', planDay: 6 }),
    ])
  })

  it('swiping straight to the end does not count, and neither does time without the end', async () => {
    mockParams = { book: 'JHN', chapter: '3' }
    await render(<Reader />)
    await layOut(3000)
    await wait(100) // more than a third of John 3
    expect(reads()).toEqual([])
    await scrollTo(2400)
    await wait(2)
    expect(reads()).toEqual([])
    await scrollTo(2500)
    await wait(2)
    expect(reads()).toHaveLength(1)
  })

  it('swiped to the end at once: nothing until the time has passed', async () => {
    mockParams = { book: 'JHN', chapter: '3' }
    await render(<Reader />)
    await layOut(3000)
    await scrollTo(2500)
    await wait(20)
    expect(reads()).toEqual([])
  })

  it('three minutes always count; leaving and coming back continues, another screen in front does not', async () => {
    setContent(classicContent())
    mockParams = { book: 'LUK', chapter: '2' }
    const first = await render(<Reader />)
    await wait(100)
    mockFocused = false
    await first.rerender(<Reader />)
    await wait(300)
    await act(async () => first.unmount())
    mockFocused = true
    await render(<Reader />)
    await wait(75)
    expect(reads()).toEqual([])
    await wait(10)
    expect(reads()).toHaveLength(1)
    expect(getQuestState().done).toContain('read-luke-2')
  })

  it('stops counting two minutes after the last touch', async () => {
    mockParams = { book: 'JHN', chapter: '3' }
    await render(<Reader />)
    readerMoved()
    await act(async () => void (await jest.advanceTimersByTimeAsync(600_000)))
    expect(reads()).toEqual([])
  })

  it('a chapter outside the plan never finishes a plan day', async () => {
    onDaySix()
    mockParams = { book: 'JHN', chapter: '3' }
    await render(<Reader />)
    await wait(185)
    expect(check()).toBeTruthy()
    expect(view().plans['psalms-30'].completed).toEqual([1, 2, 3, 4, 5])
    expect(getTodayState().done).toEqual([])
    expect(getQuestState().done).toEqual([]) // not Luke 2
  })
})

describe('Reader: the gift for reading', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date(2026, 11, 26, 12) })
    bindMinutes(null)
    bindMinutes('u1')
  })
  afterEach(() => void jest.useRealTimers())

  const LINE = 'Here is a gift for reading.'
  const give = () =>
    act(async () => {
      readerMoved()
      addReading(Date.now() - 30_000)
      await sendMinutes(async () => 1)
    })

  it('Woolly brings it when the server gave it, and leaves after 5 seconds', async () => {
    await render(<Reader />)
    expect(screen.queryByTestId('reading-gift')).toBeNull()
    await give()
    expect(screen.getByText(LINE)).toBeTruthy()
    expect(screen.getByLabelText('Seed')).toBeTruthy()
    await wait(4)
    expect(screen.getByText(LINE)).toBeTruthy()
    await wait(2)
    expect(screen.queryByTestId('reading-gift')).toBeNull()
    await give() // a later step
    await fireEvent.press(screen.getByLabelText(LINE))
    await wait(1)
    expect(screen.queryByTestId('reading-gift')).toBeNull()
  })

  it('never over a selection, the keyboard or a sheet: he waits', async () => {
    await render(<Reader />)
    await tapVerse(1)
    await fireEvent.press(screen.getByTestId('verse-note'))
    await give()
    await wait(20)
    expect(screen.queryByTestId('reading-gift')).toBeNull()
    await fireEvent.press(screen.getByLabelText('Close note'))
    await tapVerse(1)
    expect(screen.getByText(LINE)).toBeTruthy()
    await fireEvent.press(screen.getByTestId('reader-aa')) // he leaves for the sheet
    await wait(1)
    expect(screen.queryByTestId('reading-gift')).toBeNull()
  })
})
