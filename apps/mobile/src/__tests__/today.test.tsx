// Screen test for the Today tab. Lives outside app/ so expo-router doesn't treat it as a route.
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals'
import { Dimensions, StyleSheet } from 'react-native'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import Today from '../app/(main)/(tabs)/today'
import {
  bindTodayStore,
  chapterRead,
  completeTodayGoal,
  getTodayState,
  pickWeather,
} from '../lib/today-store'
import { classicContent } from '../../jest.content'
import { setContent } from '../lib/quest-store'
import { bindSessionStore, leaveSession } from '../lib/session-store'
import { clearWelcome, getWelcome, setWelcome } from '../lib/welcome-store'
import { emptyBase } from '../lib/reading-state'
import {
  applyServerReading,
  bindReadingStore,
  finishReading,
  startReadingPlan,
} from '../lib/reading-store'

const mockNavigate = jest.fn()
let mockFocused = true
jest.mock('expo-router', () => ({
  useRouter: () => ({ navigate: mockNavigate }),
  useIsFocused: () => mockFocused,
  useNavigation: () => ({ getParent: () => undefined }),
  useFocusEffect: (cb: () => void) => require('react').useEffect(cb, [cb]),
}))
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }))
jest.mock('expo-secure-store', () => ({ getItem: () => null, setItem: () => undefined }))
jest.mock('../components/TabError', () => ({ TabErrorBoundary: () => null, TabError: () => null }))
const mockTap = jest.fn()
const mockSuccess = jest.fn()
jest.mock('../components/ui/haptics', () => ({
  haptic: { tap: () => mockTap(), success: () => mockSuccess() },
}))
jest.mock('../components/ui/LambView', () => ({
  LambView: ({ mood }: { mood: string }) =>
    require('react').createElement('View', {
      testID: 'sheep',
      accessibilityLabel: `sheep ${mood}`,
    }),
}))
const mockStudy: { data: unknown; isPending: boolean; isError: boolean } = {
  data: {
    id: 'cs1',
    started_on: '2000-01-01',
    study: {
      total_days: 7,
      days: [{ day_number: 7, book_id: 'PSA', chapter: 23, read_minutes: 3 }],
    },
  },
  isPending: false,
  isError: false,
}
let mockCircle: unknown = { id: 'c1' }
jest.mock('../hooks/queries', () => ({
  useMyCircle: () => ({ data: mockCircle }),
  useCircleStudy: () => ({ ...mockStudy, refetch: () => undefined }),
}))

beforeEach(() => {
  mockCircle = { id: 'c1' }
  clearWelcome()
  jest.useFakeTimers()
  jest.clearAllMocks()
  mockStudy.isPending = false
  mockStudy.isError = false
  bindTodayStore(null)
  bindTodayStore('u1')
  bindSessionStore(null)
  bindSessionStore('u1')
  bindReadingStore(null)
  bindReadingStore('u1')
  setContent({ daily: [], weekly: [] })
  applyServerReading(emptyBase()) // the server says: no plan
})
afterEach(() => {
  jest.useRealTimers()
})

const goal = (title: RegExp) => screen.getByRole('button', { name: title })
/** A goal finished in its session (or the reader): the screen shows it 650 ms after the user is back on the tab. */
const finish = async (key: 'read' | 'pray' | 'love') => {
  await act(async () => {
    completeTodayGoal(key)
    jest.advanceTimersByTime(700)
  })
}

describe('Today screen', () => {
  it('shows the path, the heart strip and the three goals from the study', async () => {
    await render(<Today />)
    expect(screen.getByText('Today’s Path')).toBeTruthy()
    expect(screen.getByText('Good morning')).toBeTruthy()
    expect(screen.getByText('Read, pray, love. Three small steps today.')).toBeTruthy()
    expect(screen.getByText('3 goals left for today!')).toBeTruthy()
    expect(screen.getByText('Read Psalm 23')).toBeTruthy()
    expect(screen.getByText('Morning · 3 min')).toBeTruthy()
    expect(screen.getByText('Pray for a friend')).toBeTruthy()
    expect(screen.getByText('Show love to someone')).toBeTruthy()
    for (const w of ['Sunny', 'Partly cloudy', 'Cloudy', 'Rainy', 'Stormy'])
      expect(screen.getByRole('radio', { name: w })).toBeTruthy()
  })

  it('says what is scheduled for pray and love, and counts the same goals', async () => {
    await render(<Today />)
    const [day] = classicContent().daily as Record<string, unknown>[]
    const goals = { love: { title: 'Call someone you miss', tag: 'Before dinner' } }
    await act(async () => setContent({ daily: [{ ...day, goals }], weekly: [] }))
    expect(screen.getByText('Call someone you miss')).toBeTruthy()
    expect(screen.getByText('Before dinner')).toBeTruthy()
    expect(screen.queryByText('Show love to someone')).toBeNull()
    expect(screen.getByText('Pray for a friend')).toBeTruthy()
    expect(screen.getByText('Read Psalm 23')).toBeTruthy()
    await finish('love')
    expect(screen.getByText('2 goals left for today!')).toBeTruthy()
  })

  it.each([1, 1.3])('a title of two lines fits its card at %f text', async (fontScale) => {
    const window = Dimensions.get('window')
    Dimensions.set({ window: { ...window, fontScale } })
    await render(<Today />)
    const at = (el: { props: { style?: unknown } }) =>
      StyleSheet.flatten(el.props.style as never) as Record<string, number>
    const title = at(screen.getByText('Pray for a friend'))
    const tag = at(screen.getByTestId('goal-pray-tag'))
    const unit = title.fontSize / 11.5
    // the phone multiplies a line's height by the text scale
    const tall = (2 * title.lineHeight + tag.lineHeight) * fontScale + tag.marginTop
    expect(tall / unit).toBeLessThanOrEqual(50)
    expect(title.lineHeight * fontScale).toBeGreaterThanOrEqual(title.fontSize * fontScale)
    Dimensions.set({ window })
  })

  it('moves the path with each finished goal: label, message, count and progress value', async () => {
    await render(<Today />)
    await finish('read')
    expect(screen.getByText('Midday')).toBeTruthy()
    expect(screen.getByText('Morning Word is in. He goes ahead of you.')).toBeTruthy()
    expect(screen.getByText('2 goals left for today!')).toBeTruthy()
    await finish('pray')
    expect(screen.getByText('Afternoon')).toBeTruthy()
    expect(screen.getByText('1 goal left for today!')).toBeTruthy() // singular
    await finish('love')
    expect(screen.getByText('Evening rest')).toBeTruthy()
    expect(screen.getByText('You reached the evening. A star is waiting for you.')).toBeTruthy()
    expect(screen.getByText('All done for today!')).toBeTruthy()
    expect(screen.getByRole('progressbar').props.accessibilityValue).toMatchObject({
      now: 3,
      max: 3,
    })
  })

  it('opens a goal’s guided session instead of checking it off', async () => {
    await render(<Today />)
    await fireEvent.press(goal(/Read Psalm 23/))
    expect(mockNavigate).toHaveBeenLastCalledWith({ pathname: '/session', params: { id: 'read' } })
    await fireEvent.press(goal(/Pray for a friend/))
    expect(mockNavigate).toHaveBeenLastCalledWith({ pathname: '/session', params: { id: 'pray' } })
    await fireEvent.press(goal(/Show love/))
    expect(mockNavigate).toHaveBeenLastCalledWith({ pathname: '/session', params: { id: 'love' } })
    expect(getTodayState().done).toEqual([]) // only finishing the session finishes the goal
  })

  it('shows a saved session as "Resume · step 2 of 3" and still opens it', async () => {
    leaveSession('pray', 1, { who: 'Rachel' })
    await render(<Today />)
    expect(screen.getByText('Resume · step 2 of 3')).toBeTruthy()
    expect(screen.getByText('Evening · anything counts')).toBeTruthy() // other rows are untouched
    await fireEvent.press(goal(/Pray for a friend/))
    expect(mockNavigate).toHaveBeenLastCalledWith({ pathname: '/session', params: { id: 'pray' } })
  })

  it('waits for the user to be back on the tab, then walks the path one stop and cheers', async () => {
    await render(<Today />)
    expect(screen.getByText('Good morning')).toBeTruthy()
    await act(async () => void completeTodayGoal('pray'))
    expect(screen.getByText('Good morning')).toBeTruthy() // not yet: the session screen is closing
    expect(screen.getByLabelText('sheep idle')).toBeTruthy()
    await act(async () => void jest.advanceTimersByTime(700))
    expect(screen.getByText('Midday')).toBeTruthy()
    expect(screen.getByLabelText('sheep jump')).toBeTruthy()
  })

  it('never undoes a goal: a done goal only makes the sheep happy', async () => {
    await render(<Today />)
    await finish('pray')
    mockNavigate.mockClear()
    await fireEvent.press(goal(/Pray for a friend/))
    expect(mockNavigate).not.toHaveBeenCalled()
    expect(getTodayState().done).toEqual(['pray'])
    expect(getTodayState().pending).toHaveLength(1) // sent once
    expect(screen.getByLabelText('sheep happy')).toBeTruthy()
    expect(screen.getByText('2 goals left for today!')).toBeTruthy()
  })

  it('finishes the read goal from the Bible reader event, and only for today’s reading', async () => {
    await render(<Today />)
    await act(async () => void chapterRead('PSA', 22))
    expect(getTodayState().done).toEqual([])
    await act(async () => {
      chapterRead('PSA', 23)
      jest.advanceTimersByTime(700)
    })
    expect(getTodayState().done).toEqual(['read'])
    expect(screen.getByText('Midday')).toBeTruthy()
  })

  it('shows the weather message until the next goal changes, and keeps the pick', async () => {
    await render(<Today />)
    await fireEvent.press(screen.getByRole('radio', { name: 'Rainy' }))
    expect(screen.getByText('Even in the rain, he restores my soul.')).toBeTruthy()
    expect(screen.getByRole('radio', { name: 'Rainy' }).props.accessibilityState).toMatchObject({
      checked: true,
    })
    expect(getTodayState().weather).toBe(3)
    await finish('pray')
    expect(screen.getByText('Morning Word is in. He goes ahead of you.')).toBeTruthy()
    expect(screen.getByRole('radio', { name: 'Rainy' }).props.accessibilityState).toMatchObject({
      checked: true,
    }) // pick stays
  })

  it('restores a saved weather on reopen', async () => {
    pickWeather(0)
    await render(<Today />)
    expect(screen.getByRole('radio', { name: 'Sunny' }).props.accessibilityState).toMatchObject({
      checked: true,
    })
  })

  it('reacts with sheep moods: jump on a goal, celebrate on the third, weather mood', async () => {
    await render(<Today />)
    expect(screen.getByLabelText('sheep idle')).toBeTruthy()
    await finish('read')
    expect(screen.getByLabelText('sheep jump')).toBeTruthy()
    await finish('pray')
    await finish('love')
    expect(screen.getByLabelText('sheep celebrate')).toBeTruthy()
    await fireEvent.press(screen.getByRole('radio', { name: 'Cloudy' }))
    expect(screen.getByLabelText('sheep thinking')).toBeTruthy()
  })

  it('leaves the read goal out when the circle has no study, keeping pray and love', async () => {
    mockStudy.data = null
    await render(<Today />)
    expect(screen.queryByText(/Read /)).toBeNull()
    expect(screen.getByText('2 goals left for today!')).toBeTruthy()
    await finish('pray')
    await finish('love')
    expect(screen.getByText('All done for today!')).toBeTruthy()
    expect(screen.getByText('Evening rest')).toBeTruthy() // two goals reach the end
  })

  it('opens the closet at home in the pasture, and only while Today is in front', async () => {
    const { rerender } = await render(<Today />)
    const button = screen.getByRole('button', { name: 'Closet' })
    await fireEvent.press(button)
    expect(mockNavigate).toHaveBeenCalledWith({ pathname: '/pasture', params: { open: 'closet' } })
    mockFocused = false // the pasture is opening
    await rerender(<Today />)
    await fireEvent.press(button)
    mockFocused = true
    expect(mockNavigate).toHaveBeenCalledTimes(1)
  })

  it('has no menu (it is on the Circle tab) and no goal settings', async () => {
    await render(<Today />)
    expect(screen.queryByRole('button', { name: 'Menu' })).toBeNull()
    expect(screen.queryByLabelText(/Goal settings/)).toBeNull()
  })
})

describe('Today screen with a reading plan', () => {
  const circleDay = {
    id: 'cs1',
    started_on: '2000-01-01',
    study: {
      total_days: 7,
      days: [{ day_number: 7, book_id: 'JHN', chapter: 3, read_minutes: 5 }],
    },
  }
  beforeEach(() => {
    mockStudy.data = circleDay
    bindReadingStore(null)
    bindReadingStore('u1')
    startReadingPlan('psalms-30')
    applyServerReading({
      ...emptyBase(),
      plans: { 'psalms-30': { active: true, startedOn: '2026-12-09', completed: [1, 2, 3, 4, 5] } },
    })
  })

  it('makes the plan day the read goal, ahead of the circle study', async () => {
    await render(<Today />)
    expect(screen.getByText('Read Psalm 23')).toBeTruthy()
    expect(screen.getByText('Morning · 3 min')).toBeTruthy()
    expect(screen.queryByText('Read John 3')).toBeNull()
  })

  it('ticks when the plan day is finished and keeps showing that reading, not tomorrow’s', async () => {
    await render(<Today />)
    expect(goal(/Read Psalm 23, Morning · 3 min, not done/)).toBeTruthy()
    await act(async () => {
      expect(finishReading('PSA', 23).finished).toMatchObject({ day: 6 }) // what the Reader does once it counts as read
      completeTodayGoal('read')
      jest.advanceTimersByTime(700)
    })
    expect(goal(/Read Psalm 23, .*, done/)).toBeTruthy()
    expect(screen.queryByText('Read Psalm 24')).toBeNull()
  })

  it('falls back to the circle study once there is no plan', async () => {
    bindReadingStore(null)
    bindReadingStore('u2')
    applyServerReading(emptyBase())
    await render(<Today />)
    expect(screen.getByText('Read John 3')).toBeTruthy()
  })
})

describe('Today after onboarding', () => {
  it('greets the new player: Day 1, the first goal already done (locally, no seeds queued), then the bubble leaves', async () => {
    setWelcome('Ana')
    await render(<Today />)
    expect(screen.getByLabelText(/Day 1, Ana\. Welcome to the flock!/)).toBeTruthy()
    await act(async () => void jest.advanceTimersByTime(700))
    expect(getTodayState().done).toEqual(['read'])
    expect(getTodayState().pending).toEqual([]) // the lesson's seed was given at sign-up
    expect(screen.getByText('2 goals left for today!')).toBeTruthy()
    await act(async () => void jest.advanceTimersByTime(9000))
    expect(getWelcome()).toBeNull()
    expect(screen.queryByLabelText(/Welcome to the flock/)).toBeNull()
  })

  it('shows nothing special on an ordinary visit', async () => {
    await render(<Today />)
    expect(screen.queryByLabelText(/Welcome to the flock/)).toBeNull()
    expect(getTodayState().done).toEqual([])
  })

  it('works for a player with no circle yet: the goals, without a study to read', async () => {
    mockCircle = null
    mockStudy.isPending = true // a disabled query is "pending" forever; Today must not wait on it
    await render(<Today />)
    expect(screen.getByText('Today’s Path')).toBeTruthy()
    expect(screen.getByText('Pray for a friend')).toBeTruthy()
  })
})
