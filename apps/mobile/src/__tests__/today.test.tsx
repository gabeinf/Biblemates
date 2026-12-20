// Screen test for the Today tab. Lives outside app/ so expo-router doesn't treat it as a route.
import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import Today from '../app/(main)/(tabs)/today'
import {
  bindTodayStore,
  chapterRead,
  completeTodayGoal,
  getTodayState,
  pickWeather,
} from '../lib/today-store'
import { emptyBase } from '../lib/reading-state'
import {
  applyServerReading,
  bindReadingStore,
  finishReading,
  startReadingPlan,
} from '../lib/reading-store'

const mockPush = jest.fn()
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
  useIsFocused: () => true,
  useFocusEffect: (cb: () => void) => require('react').useEffect(cb, [cb]),
}))
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }))
jest.mock('expo-secure-store', () => ({ getItem: () => null, setItem: () => undefined }))
jest.mock('expo-font', () => ({ useFonts: () => [true, null] }))
jest.mock('../components/TabError', () => ({ TabErrorBoundary: () => null, TabError: () => null }))
const mockTap = jest.fn()
const mockSuccess = jest.fn()
jest.mock('../components/ui/haptics', () => ({
  haptic: { tap: () => mockTap(), success: () => mockSuccess() },
}))
jest.mock('../components/ui/LambView', () => ({
  LambView: ({ mood }: { mood: string }) => require('react').createElement('View', { testID: 'sheep', accessibilityLabel: `sheep ${mood}` }),
}))
const mockStudy: { data: unknown; isPending: boolean; isError: boolean } = {
  data: {
    id: 'cs1',
    started_on: '2000-01-01',
    study: { total_days: 7, days: [{ day_number: 7, book_id: 'PSA', chapter: 23, read_minutes: 3 }] },
  },
  isPending: false,
  isError: false,
}
jest.mock('../hooks/queries', () => ({
  useCircle: () => ({ id: 'c1' }),
  useCircleStudy: () => ({ ...mockStudy, refetch: () => undefined }),
}))

beforeEach(() => {
  jest.clearAllMocks()
  mockStudy.isPending = false
  mockStudy.isError = false
  bindTodayStore(null)
  bindTodayStore('u1')
})

const goal = (title: RegExp) => screen.getByRole('checkbox', { name: title })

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
    for (const w of ['Sunny', 'Partly cloudy', 'Cloudy', 'Rainy', 'Stormy']) expect(screen.getByRole('radio', { name: w })).toBeTruthy()
  })

  it('moves the path with each goal: label, message, count and progress value', async () => {
    await render(<Today />)
    await fireEvent.press(goal(/Read Psalm 23/))
    expect(screen.getByText('Midday')).toBeTruthy()
    expect(screen.getByText('Morning Word is in. He goes ahead of you.')).toBeTruthy()
    expect(screen.getByText('2 goals left for today!')).toBeTruthy()
    await fireEvent.press(goal(/Pray for a friend/))
    expect(screen.getByText('Afternoon')).toBeTruthy()
    expect(screen.getByText('1 goal left for today!')).toBeTruthy() // singular
    await fireEvent.press(goal(/Show love/))
    expect(screen.getByText('Evening rest')).toBeTruthy()
    expect(screen.getByText('You reached the evening. A star is waiting for you.')).toBeTruthy()
    expect(screen.getByText('All done for today!')).toBeTruthy()
    expect(screen.getByRole('progressbar').props.accessibilityValue).toMatchObject({ now: 3, max: 3 })
    expect(mockSuccess).toHaveBeenCalledTimes(1) // only the third goal gets the success haptic
    expect(mockTap).toHaveBeenCalledTimes(3)
  })

  it('never undoes a goal: tapping a done goal changes nothing', async () => {
    await render(<Today />)
    await fireEvent.press(goal(/Pray for a friend/))
    await fireEvent.press(goal(/Pray for a friend/))
    expect(getTodayState().done).toEqual(['pray'])
    expect(getTodayState().pending).toHaveLength(1) // sent once
    expect(screen.getByRole('checkbox', { name: /Pray for a friend/ }).props.accessibilityState).toMatchObject({ checked: true })
    expect(screen.getByText('2 goals left for today!')).toBeTruthy()
    expect(mockTap).toHaveBeenCalledTimes(1)
  })

  it('finishes the read goal from the Bible reader event, and only for today’s reading', async () => {
    await render(<Today />)
    await act(async () => void chapterRead('PSA', 22))
    expect(getTodayState().done).toEqual([])
    await act(async () => void chapterRead('PSA', 23))
    expect(getTodayState().done).toEqual(['read'])
    expect(screen.getByText('Midday')).toBeTruthy()
  })

  it('shows the weather message until the next goal changes, and keeps the pick', async () => {
    await render(<Today />)
    await fireEvent.press(screen.getByRole('radio', { name: 'Rainy' }))
    expect(screen.getByText('Even in the rain, he restores my soul.')).toBeTruthy()
    expect(screen.getByRole('radio', { name: 'Rainy' }).props.accessibilityState).toMatchObject({ checked: true })
    expect(getTodayState().weather).toBe(3)
    await fireEvent.press(goal(/Pray for a friend/))
    expect(screen.getByText('Morning Word is in. He goes ahead of you.')).toBeTruthy()
    expect(screen.getByRole('radio', { name: 'Rainy' }).props.accessibilityState).toMatchObject({ checked: true }) // pick stays
  })

  it('restores a saved weather on reopen', async () => {
    pickWeather(0)
    await render(<Today />)
    expect(screen.getByRole('radio', { name: 'Sunny' }).props.accessibilityState).toMatchObject({ checked: true })
  })

  it('reacts with sheep moods: jump on a goal, celebrate on the third, weather mood', async () => {
    await render(<Today />)
    expect(screen.getByLabelText('sheep idle')).toBeTruthy()
    await fireEvent.press(goal(/Read Psalm 23/))
    expect(screen.getByLabelText('sheep jump')).toBeTruthy()
    await fireEvent.press(goal(/Pray for a friend/))
    await fireEvent.press(goal(/Show love/))
    expect(screen.getByLabelText('sheep celebrate')).toBeTruthy()
    await fireEvent.press(screen.getByRole('radio', { name: 'Cloudy' }))
    expect(screen.getByLabelText('sheep thinking')).toBeTruthy()
  })

  it('leaves the read goal out when the circle has no study, keeping pray and love', async () => {
    mockStudy.data = null
    await render(<Today />)
    expect(screen.queryByText(/Read /)).toBeNull()
    expect(screen.getByText('2 goals left for today!')).toBeTruthy()
    await fireEvent.press(goal(/Pray for a friend/))
    await fireEvent.press(goal(/Show love/))
    expect(screen.getByText('All done for today!')).toBeTruthy()
    expect(screen.getByText('Evening rest')).toBeTruthy() // two goals reach the end
  })

  it('opens the profile from the menu icon and labels the inert goal settings icon', async () => {
    await render(<Today />)
    await fireEvent.press(screen.getByRole('button', { name: 'Menu' }))
    expect(mockPush).toHaveBeenCalledWith('/profile')
    expect(screen.getByLabelText('Goal settings, not available yet')).toBeTruthy()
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
    expect(goal(/Read Psalm 23/)).not.toBeChecked()
    await act(async () => {
      expect(finishReading('PSA', 23).finished).toMatchObject({ day: 6 }) // what the Reader does on "Done reading"
      completeTodayGoal('read')
    })
    expect(goal(/Read Psalm 23/)).toBeChecked()
    expect(screen.queryByText('Read Psalm 24')).toBeNull()
  })

  it('falls back to the circle study once there is no plan', async () => {
    bindReadingStore(null)
    bindReadingStore('u2')
    await render(<Today />)
    expect(screen.getByText('Read John 3')).toBeTruthy()
  })
})
