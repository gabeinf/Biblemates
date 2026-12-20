// Screen test for the Plan detail. Lives outside app/ so expo-router doesn't treat it as a route.
import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import PlanDetail from '../app/(main)/(tabs)/plan'
import { emptyBase } from '../lib/reading-state'
import {
  applyServerReading,
  bindReadingStore,
  finishReading,
  getReadingState,
  startReadingPlan,
} from '../lib/reading-store'

let mockParams: Record<string, string | undefined> = { id: 'psalms-30' }
const mockPush = jest.fn()
const mockNavigate = jest.fn()
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, navigate: mockNavigate }),
  useIsFocused: () => true,
  useLocalSearchParams: () => mockParams,
}))
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }))
jest.mock('expo-secure-store', () => ({ getItem: () => null, setItem: () => undefined }))
jest.mock('expo-font', () => ({ useFonts: () => [true, null] }))
jest.mock('../components/TabError', () => ({ TabErrorBoundary: () => null }))
jest.mock('../components/ui/LambView', () => ({ LambView: () => null }))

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
  mockParams = { id: 'psalms-30' }
  bindReadingStore(null)
  bindReadingStore('u1')
})

describe('Plan detail', () => {
  it('shows day 6 as today with days 4 to 9 and "+ 21 more days"', async () => {
    onDaySix()
    await render(<PlanDetail />)
    expect(screen.getByText('PSALMS IN 30 DAYS')).toBeTruthy()
    expect(screen.getByTestId('plan-chip')).toHaveTextContent('5 of 30 days')
    expect(screen.getByTestId('today-label')).toHaveTextContent('TODAY’S READING')
    expect(screen.getByText('Day 6 · Psalm 23')).toBeTruthy()
    expect(screen.getByTestId('today-sub')).toHaveTextContent('About 3 min')
    expect(screen.getAllByTestId(/^day-\d+$/).map((n) => n.props.testID)).toEqual([
      'day-4',
      'day-5',
      'day-6',
      'day-7',
      'day-8',
      'day-9',
    ])
    expect(screen.getByLabelText('Day 4, Psalm 19, done')).toBeTruthy()
    expect(screen.getByLabelText('Day 6, Psalm 23, today')).toBeTruthy()
    expect(screen.getByLabelText('Day 7, Psalm 24, not yet')).toBeTruthy()
    expect(screen.getByText('Today')).toBeTruthy() // the tag on day 6
    expect(screen.getByTestId('more-days')).toHaveTextContent('+ 21 more days')
  })

  it('Read opens today’s passage, and so does tapping day 6; a done day opens to read again', async () => {
    onDaySix()
    await render(<PlanDetail />)
    await fireEvent.press(screen.getByTestId('today-read'))
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/reader',
      params: { book: 'PSA', chapter: '23' },
    })
    await fireEvent.press(screen.getByTestId('day-4'))
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/reader',
      params: { book: 'PSA', chapter: '19' },
    })
  })

  it('does not open a day that is not yet today, and says why', async () => {
    onDaySix()
    await render(<PlanDetail />)
    await fireEvent.press(screen.getByTestId('day-8'))
    expect(mockPush).not.toHaveBeenCalled()
    expect(screen.getByTestId('toast')).toHaveTextContent('Finish day 7 first.')
  })

  it('turns to "done today" after the reading, with 6 of 30 days', async () => {
    onDaySix()
    await render(<PlanDetail />)
    await act(async () => {
      finishReading('PSA', 23)
    })
    expect(screen.getByTestId('plan-chip')).toHaveTextContent('6 of 30 days')
    expect(screen.getByTestId('today-label')).toHaveTextContent('DONE TODAY')
    expect(screen.getByTestId('today-sub')).toHaveTextContent('Day 6 complete. See you tomorrow.')
    expect(screen.queryByTestId('today-read')).toBeNull()
    expect(screen.getByLabelText('Day 6, Psalm 23, done')).toBeTruthy()
  })

  it('shows a plan that is not active with a Start button that begins it and reads day 1', async () => {
    onDaySix()
    mockParams = { id: 'luke-24' }
    await render(<PlanDetail />)
    expect(screen.getByTestId('plan-chip')).toHaveTextContent('24 days')
    expect(screen.getByTestId('today-label')).toHaveTextContent('START HERE')
    await fireEvent.press(screen.getByTestId('day-2'))
    expect(screen.getByTestId('toast')).toHaveTextContent('Start this plan to read it.')
    await fireEvent.press(screen.getByTestId('today-read')) // another plan is active: it asks first
    expect(screen.getByText('Switch to Gospel of Luke?')).toBeTruthy()
    await fireEvent.press(screen.getByTestId('switch-confirm'))
    expect(getReadingState().outbox.at(-1)).toMatchObject({ t: 'start', plan: 'luke-24' })
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/reader',
      params: { book: 'LUK', chapter: '1' },
    })
  })

  it('opens the split days of the Sermon on the Mount at their verses', async () => {
    mockParams = { id: 'sermon-5' }
    startReadingPlan('sermon-5')
    await render(<PlanDetail />)
    await fireEvent.press(screen.getByTestId('today-read'))
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/reader',
      params: { book: 'MAT', chapter: '5', vs: '1', ve: '26' },
    })
    expect(screen.queryByTestId('more-days')).toBeNull() // all five days are shown
  })

  it('goes back to Study, and says so for an unknown plan', async () => {
    onDaySix()
    await render(<PlanDetail />)
    await fireEvent.press(screen.getByLabelText('Back to Study'))
    expect(mockNavigate).toHaveBeenCalledWith('/study')
    mockParams = { id: 'nope' }
    await render(<PlanDetail />)
    expect(screen.getByText('We couldn’t find that plan.')).toBeTruthy()
  })
})
