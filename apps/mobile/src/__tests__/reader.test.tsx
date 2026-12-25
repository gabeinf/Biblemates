// Screen test for the Study Reader. Lives outside app/ so expo-router doesn't treat it as a route.
import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { Share } from 'react-native'
import Reader from '../app/(main)/reader'
import { setGiftsOn } from '../lib/rewards'
import { emptyBase, viewOf } from '../lib/reading-state'
import {
  applyServerReading,
  bindReadingStore,
  getReadingState,
  startReadingPlan,
} from '../lib/reading-store'
import { sc } from '../theme/study'
import { qc } from '../theme/quests'
import { bindTodayStore, getTodayState } from '../lib/today-store'
import { bindQuestStore, getQuestState } from '../lib/quest-store'

let mockParams: Record<string, string | undefined> = {}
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
}))
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }))
jest.mock('expo-secure-store', () => ({ getItem: () => null, setItem: () => undefined }))
jest.mock('../components/TabError', () => ({ TabErrorBoundary: () => null }))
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
    bind('u1')
  }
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
    expect(screen.getByLabelText('sheep thinking')).toBeTruthy()
    expect(screen.getByTestId('reader-done')).toBeTruthy()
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
    await fireEvent.press(screen.getByLabelText('Done reading'))
    expect(getReadingState().outbox).toEqual([expect.objectContaining({ t: 'read', chapter: 1 })])
    expect(getReadingState().recent).toEqual(['PSA:1'])
  })

  it('remembers the chapter as a recent one', async () => {
    await render(<Reader />)
    expect(getReadingState().recent).toEqual(['PSA:23'])
  })
})

describe('Reader: highlights, notes, share, size', () => {
  const tapVerse = (n: number) => fireEvent.press(screen.getByTestId(`verse-${n}`))

  it('selecting a verse shows the actions and hides the hint; a color highlights it, again clears it', async () => {
    await render(<Reader />)
    expect(screen.queryByTestId('verse-actions')).toBeNull()
    await tapVerse(4)
    expect(screen.getByTestId('verse-actions')).toBeTruthy()
    expect(screen.queryByText('Tap a verse to highlight it')).toBeNull()
    expect(screen.getByLabelText('sheep curious')).toBeTruthy()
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

  it('shows the highlight on the selected verse at once, with a ring on its dot', async () => {
    await render(<Reader />)
    await tapVerse(4)
    const verse = () => screen.getByTestId('verse-4')
    const dot = (id: string) => screen.getByTestId(`color-${id}`)
    expect(verse()).toHaveStyle({ backgroundColor: sc.selectedVerse })
    await fireEvent.press(dot('FFE9A8'))
    expect(verse()).toHaveStyle({ backgroundColor: YELLOW, textDecorationLine: 'underline' })
    expect(dot('FFE9A8').props.accessibilityState).toEqual({ selected: true })
    expect(dot('FFE9A8')).toHaveStyle({ outlineColor: qc.white })
    await fireEvent.press(dot('D6F0C2'))
    await fireEvent.press(dot('CDE7FA'))
    expect(verse()).toHaveStyle({ backgroundColor: '#CDE7FA' })
    await fireEvent.press(dot('CDE7FA'))
    expect(verse()).toHaveStyle({ backgroundColor: sc.selectedVerse })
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

describe('Reader: Done reading', () => {
  it('finishes the plan day once: toast, seeds, sheep, Today’s goal, and the button turns done', async () => {
    onDaySix()
    await render(<Reader />)
    await fireEvent.press(screen.getByLabelText('Done reading'))
    expect(screen.getByTestId('toast')).toHaveTextContent('+15 seeds. Psalms day 6 is done')
    expect(screen.getByLabelText('sheep celebrate')).toBeTruthy()
    expect(screen.getByLabelText('Nice work. See you tomorrow')).toBeTruthy()
    expect(view().plans['psalms-30'].completed).toEqual([1, 2, 3, 4, 5, 6])
    expect(getReadingState().outbox.filter((o) => o.t === 'read')).toEqual([
      expect.objectContaining({ book: 'PSA', chapter: 23, plan: 'psalms-30', planDay: 6 }),
    ])
    expect(getTodayState().done).toEqual(['read']) // Today’s "Read Psalm 23" ticks
    expect(mockSuccess).toHaveBeenCalledTimes(1)
  })

  it('says what waits in the bag once rewards go to the pasture, and offers nothing for a second chapter', async () => {
    setGiftsOn(true)
    onDaySix()
    const first = await render(<Reader />)
    expect(screen.getByText('+1')).toBeTruthy()
    await fireEvent.press(screen.getByLabelText('Done reading'))
    // the first chapter of the day, and Today's goal with it
    expect(screen.getByTestId('toast')).toHaveTextContent(
      /Psalms day 6 is done\s*2 mixed seeds. In your bag at the pasture/,
    )
    await act(async () => first.unmount())
    mockParams = { book: 'JHN', chapter: '3' }
    await render(<Reader />)
    expect(screen.queryByText('+1')).toBeNull()
    await fireEvent.press(screen.getByLabelText('Done reading'))
    expect(screen.getByTestId('toast')).toHaveTextContent('John 3 read')
    setGiftsOn(false)
  })

  it('pays nothing the second time: a double tap, then a reopen', async () => {
    onDaySix()
    const first = await render(<Reader />)
    const done = screen.getByLabelText('Done reading')
    await fireEvent.press(done)
    await fireEvent.press(screen.getByLabelText('Nice work. See you tomorrow')) // double tap on the done button
    expect(getReadingState().outbox.filter((o) => o.t === 'read')).toHaveLength(1)
    await act(async () => first.unmount())
    await render(<Reader />) // reopen
    expect(screen.getByLabelText('Nice work. See you tomorrow')).toBeTruthy()
    expect(screen.queryByLabelText('Done reading')).toBeNull()
    expect(getReadingState().outbox.filter((o) => o.t === 'read')).toHaveLength(1)
    expect(mockSuccess).toHaveBeenCalledTimes(1)
  })

  it('a chapter outside the plan pays once and never finishes a plan day', async () => {
    onDaySix()
    mockParams = { book: 'JHN', chapter: '3' }
    await render(<Reader />)
    await fireEvent.press(screen.getByLabelText('Done reading'))
    expect(screen.getByTestId('toast')).toHaveTextContent('+15 seeds. John 3 read')
    expect(view().plans['psalms-30'].completed).toEqual([1, 2, 3, 4, 5])
    expect(getTodayState().done).toEqual([])
    expect(getQuestState().done).toEqual([]) // not Luke 2
  })

  it('finishes the Luke 2 quest when that chapter is read', async () => {
    mockParams = { book: 'LUK', chapter: '2' }
    await render(<Reader />)
    await fireEvent.press(screen.getByLabelText('Done reading'))
    expect(getQuestState().done).toContain('read-luke-2')
  })

  it('opened from the Bible, today’s plan passage still finishes the plan day', async () => {
    onDaySix()
    await render(<Reader />) // same chapter, no plan params: it is the Bible entry
    await fireEvent.press(screen.getByLabelText('Done reading'))
    expect(view().plans['psalms-30'].completed).toContain(6)
  })
})
