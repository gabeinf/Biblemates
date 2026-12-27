// Screen test for the Quests tab. Lives outside app/ so expo-router doesn't treat it as a route.
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import Quests from '../app/(main)/(tabs)/quests'
import { classicContent } from '../../jest.content'
import {
  bindQuestStore,
  completeDaily as complete,
  getQuestState,
  refreshQuests,
  setCircleNow,
  setContent,
} from '../lib/quest-store'
import { bindSessionStore, leaveSession } from '../lib/session-store'
import type { DailyQuestId } from '../lib/quests'

const mockNavigate = jest.fn()
jest.mock('expo-router', () => ({
  useRouter: () => ({ navigate: mockNavigate }),
  useIsFocused: () => true,
  useLocalSearchParams: () => ({}),
  useNavigation: () => ({ getParent: () => undefined }),
}))
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }))
jest.mock('expo-secure-store', () => ({ getItem: () => null, setItem: () => undefined }))
jest.mock('../hooks/use-season', () => ({ useCollect: () => jest.fn() }))
jest.mock('../components/TabError', () => ({ TabErrorBoundary: () => null }))
const mockSuccess = jest.fn()
jest.mock('../components/ui/haptics', () => ({
  haptic: { success: () => mockSuccess(), tap: () => undefined },
}))

beforeEach(() => {
  jest.useFakeTimers()
  jest.clearAllMocks()
  setContent(classicContent())
  bindQuestStore(null)
  bindQuestStore('u1')
  setCircleNow({ team: true, circle: { who: 'Rachel', whoId: 'r', line: 'Exam this week' } })
  bindSessionStore(null)
  bindSessionStore('u1')
})
afterEach(() => {
  jest.useRealTimers()
})

/** Finishes quests the way a session does; the screen shows them 650 ms after the user is back on the tab. */
const completeDaily = (id: DailyQuestId) => {
  complete(id)
  jest.advanceTimersByTime(700)
}

describe('Quests screen', () => {
  it('shows the harvest, four quest cards and the Circle quest', async () => {
    await render(<Quests />)
    expect(screen.getByText('Today’s Harvest')).toBeTruthy()
    expect(screen.getByText('2 more quests to open the next crate')).toBeTruthy()
    for (const t of [
      'Read Luke 2',
      'Answer one question',
      'Memorize a verse',
      'Practice gratitude',
      'Pray for Rachel',
      'Exam this week',
    ]) {
      expect(screen.getByText(t)).toBeTruthy()
    }
    expect(screen.getByText('Your flock grows with every quest.')).toBeTruthy()
  })

  it('without a request the Circle card leaves quietly, and a ready crate stays ready', async () => {
    await render(<Quests />)
    await act(async () => {
      completeDaily('read-luke-2')
      completeDaily('circle-prayed')
    })
    expect(screen.getByLabelText('Crate 1, ready to open')).toBeTruthy()
    await act(async () => setCircleNow({ team: true, circle: null }))
    expect(screen.queryByTestId('card-circle')).toBeNull()
    expect(screen.queryByText(/Rachel/)).toBeNull()
    expect(screen.getByLabelText('Crate 1, ready to open')).toBeTruthy()
    expect(
      screen.getByRole('progressbar', { name: 'Today’s harvest' }).props.accessibilityValue,
    ).toEqual({ min: 0, max: 4, now: 1 })
  })

  it('the weekly fire is for a circle of two or more; others get a quest for one', async () => {
    await render(<Quests />)
    await fireEvent.press(screen.getByRole('tab', { name: 'Weekly' }))
    expect(screen.getByText('Light the Circle fire 5 nights')).toBeTruthy()
    await act(async () => setCircleNow({ team: false, circle: null }))
    expect(screen.queryByText(/fire/)).toBeNull()
    expect(screen.getByLabelText('Practice gratitude 5 days, 0 of 5')).toBeTruthy()
  })

  it('shows the new quests at midnight while it is open, and says when they come', async () => {
    jest.setSystemTime(new Date(2026, 11, 27, 12))
    refreshQuests()
    const note = () => screen.queryByTestId('chip-note')?.props.children
    setContent({ daily: [], weekly: [] })
    refreshQuests()
    await render(<Quests />)
    expect(note()).toBe('New quests tomorrow')
    jest.setSystemTime(new Date(2026, 11, 28, 0, 0, 1))
    await act(async () => refreshQuests())
    expect(screen.getByText('Read Luke 2')).toBeTruthy()
    expect(note()).toBe('New quests tonight')
    await fireEvent.press(screen.getByRole('tab', { name: 'Weekly' }))
    expect(note()).toBeUndefined() // it is about the daily ones
    await fireEvent.press(screen.getByRole('tab', { name: 'Daily' }))
    jest.setSystemTime(new Date(2026, 11, 29, 0, 0, 1))
    await act(async () => refreshQuests())
    expect(screen.queryByText('Read Luke 2')).toBeNull()
    expect(screen.getByText('Read Psalm 23')).toBeTruthy()
    expect(screen.getByTestId('card-read-luke-2-bar').props.children).toBe('3 steps')
  })

  it('updates the message, the card and the crates when a quest finishes', async () => {
    await render(<Quests />)
    await act(async () => {
      completeDaily('read-luke-2')
      completeDaily('answer-question')
    })
    expect(screen.getByText('2 more quests to open the next crate')).toBeTruthy() // 2 done: next crate is the 4-quest one
    expect(screen.getByLabelText('Crate 1, ready to open')).toBeTruthy()
    expect(screen.getByLabelText('Read Luke 2, done')).toBeTruthy()
    expect(screen.getByLabelText('Crate 2, locked')).toBeTruthy()
  })

  it('opens a ready crate once, even when tapped twice', async () => {
    await render(<Quests />)
    await act(async () => {
      completeDaily('read-luke-2')
      completeDaily('answer-question')
    })
    const crate = screen.getByLabelText('Crate 1, ready to open')
    await fireEvent.press(crate)
    await fireEvent.press(crate)
    expect(getQuestState().claimed).toEqual([0])
    expect(getQuestState().pending).toHaveLength(1)
    expect(screen.getByLabelText('Crate 1, opened')).toBeTruthy()
  })

  it('does not open a locked crate', async () => {
    await render(<Quests />)
    await fireEvent.press(screen.getByLabelText('Crate 1, locked'))
    expect(getQuestState().claimed).toEqual([])
  })

  // the Season tab while a season runs: season.test.tsx
  it('swaps the subtitle and body per segment; without seasons on the server, Season keeps its card and has no dot', async () => {
    jest.setSystemTime(new Date(2026, 11, 20, 12))
    await render(<Quests />)
    expect(screen.queryByTestId('season-dot')).toBeNull()
    await fireEvent.press(screen.getByRole('tab', { name: 'Weekly' }))
    expect(screen.getByText('Slow and steady wins the pasture.')).toBeTruthy()
    expect(screen.getByText('Read the Word 5 days')).toBeTruthy()
    expect(screen.getByText('Weekly quests reset on Sunday evening')).toBeTruthy()
    await fireEvent.press(screen.getByRole('tab', { name: 'Season' }))
    expect(screen.getByText('A story you walk together.')).toBeTruthy()
    expect(screen.getByText('The Road to Bethlehem')).toBeTruthy()
    expect(screen.getByText('New season stops unlock as the flock keeps walking')).toBeTruthy()
    expect(screen.queryByText('View Event')).toBeNull()
  })

  it('is calm once that first season is over', async () => {
    jest.setSystemTime(new Date(2027, 0, 5, 12))
    await render(<Quests />)
    await fireEvent.press(screen.getByRole('tab', { name: 'Season' }))
    expect(screen.getByText('The next season is on its way')).toBeTruthy()
    expect(screen.queryByTestId('season-card')).toBeNull()
  })

  it('opens each quest card’s guided session, and a done quest only cheers', async () => {
    await render(<Quests />)
    await fireEvent.press(screen.getByLabelText('Start quest: Read Luke 2'))
    expect(mockNavigate).toHaveBeenLastCalledWith({ pathname: '/session', params: { id: 'q0' } })
    await fireEvent.press(screen.getByTestId('card-memorize-verse-open')) // the whole card is the target
    expect(mockNavigate).toHaveBeenLastCalledWith({ pathname: '/session', params: { id: 'q2' } })
    await fireEvent.press(screen.getByTestId('card-circle-open'))
    expect(mockNavigate).toHaveBeenLastCalledWith({ pathname: '/session', params: { id: 'qc' } })
    await fireEvent.press(screen.getByLabelText('Open Circle'))
    expect(mockNavigate).toHaveBeenCalledWith('/circle') // the Circle button still goes to the tab
    await act(async () => void completeDaily('answer-question'))
    mockNavigate.mockClear()
    await fireEvent.press(screen.getByTestId('card-answer-question-open'))
    expect(mockNavigate).not.toHaveBeenCalled()
  })

  it('shows the bar text: "n steps", "Step 2 of 3" with a partial fill, then "Done"', async () => {
    leaveSession('q2', 1, {})
    await render(<Quests />)
    expect(screen.getByTestId('card-read-luke-2-bar').props.children).toBe('2 steps')
    expect(screen.getByTestId('card-memorize-verse-bar').props.children).toBe('Step 2 of 3')
    expect(screen.getByTestId('card-memorize-verse-fill')).toHaveStyle({
      width: '33.33333333333333%',
    })
    expect(screen.getByLabelText('Resume quest: Memorize a verse')).toBeTruthy()
    expect(screen.getByLabelText('Pray for Rachel, Exam this week, not done')).toBeTruthy()
    await act(async () => void completeDaily('memorize-verse'))
    expect(screen.getByTestId('card-memorize-verse-bar').props.children).toBe('Done')
  })

  it('shows a saved prayer as a step on the Circle card', async () => {
    leaveSession('qc', 1, {})
    await render(<Quests />)
    expect(screen.getByText('Resume · step 2 of 2')).toBeTruthy()
  })

  it('ticks a finished quest over a moment after the tab is back in front', async () => {
    await render(<Quests />)
    await act(async () => void complete('read-luke-2'))
    expect(screen.getByTestId('card-read-luke-2-bar').props.children).toBe('2 steps') // not yet
    await act(async () => void jest.advanceTimersByTime(700))
    expect(screen.getByTestId('card-read-luke-2-bar').props.children).toBe('Done')
  })

  it('shows every crate opened and the closing line after five quests', async () => {
    await render(<Quests />)
    await act(async () => {
      for (const id of [
        'read-luke-2',
        'answer-question',
        'memorize-verse',
        'practice-gratitude',
        'circle-prayed',
      ] as const)
        completeDaily(id)
    })
    expect(screen.getByText('Every crate is yours today!')).toBeTruthy()
    expect(screen.getByLabelText('Pray for Rachel, Exam this week, done')).toBeTruthy()
  })

  it('buzzes once when a crate opens and not for a locked one', async () => {
    await render(<Quests />)
    await fireEvent.press(screen.getByLabelText('Crate 1, locked'))
    expect(mockSuccess).not.toHaveBeenCalled()
    await act(async () => {
      completeDaily('read-luke-2')
      completeDaily('answer-question')
    })
    const crate = screen.getByLabelText('Crate 1, ready to open')
    await fireEvent.press(crate)
    await fireEvent.press(crate)
    expect(mockSuccess).toHaveBeenCalledTimes(1)
  })

  it('exposes the segments as tabs with the selected one marked', async () => {
    await render(<Quests />)
    expect(screen.getByTestId('seg').props.accessibilityRole).toBe('tablist') // a container, so not itself an accessibility element
    expect(screen.getByRole('tab', { name: 'Daily' }).props.accessibilityState.selected).toBe(true)
    expect(screen.getByRole('tab', { name: 'Weekly' }).props.accessibilityState.selected).toBe(
      false,
    )
  })

  it('labels the harvest and season progress for screen readers', async () => {
    jest.setSystemTime(new Date(2026, 11, 20, 12))
    await render(<Quests />)
    await act(async () => void completeDaily('read-luke-2'))
    const harvest = screen.getByRole('progressbar', { name: 'Today’s harvest' })
    expect(harvest.props.accessibilityValue).toEqual({ min: 0, max: 5, now: 1 })
    await fireEvent.press(screen.getByRole('tab', { name: 'Season' }))
    const season = screen.getByRole('progressbar', { name: 'The Road to Bethlehem, stop 1 of 14' })
    expect(season.props.accessibilityValue).toEqual({ min: 0, max: 14, now: 1 })
  })

  it('names the title as a heading and every quest arrow as a button', async () => {
    await render(<Quests />)
    expect(screen.getByRole('header', { name: 'QUESTS' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Start quest: Answer one question' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Open Circle' })).toBeTruthy()
  })
})
