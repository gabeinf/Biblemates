// Screen test for the Quests tab. Lives outside app/ so expo-router doesn't treat it as a route.
import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import Quests from '../app/(main)/(tabs)/quests'
import { bindQuestStore, completeDaily, getQuestState } from '../lib/quest-store'

const mockPush = jest.fn()
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
  useIsFocused: () => true,
}))
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }))
jest.mock('expo-secure-store', () => ({ getItem: () => null, setItem: () => undefined }))
jest.mock('../components/TabError', () => ({ TabErrorBoundary: () => null }))
const mockSuccess = jest.fn()
jest.mock('../components/ui/haptics', () => ({ haptic: { success: () => mockSuccess(), tap: () => undefined } }))

beforeEach(() => {
  jest.clearAllMocks()
  bindQuestStore(null)
  bindQuestStore('u1')
})

describe('Quests screen', () => {
  it('shows the harvest, four quest cards and the Circle quest', async () => {
    await render(<Quests />)
    expect(screen.getByText('Today’s Harvest')).toBeTruthy()
    expect(screen.getByText('2 more quests to open the next crate')).toBeTruthy()
    for (const t of ['Read Luke 2', 'Answer one question', 'Memorize a verse', 'Practice gratitude', 'Pray for Rachel’s exam']) {
      expect(screen.getByText(t)).toBeTruthy()
    }
    expect(screen.getByText('Your flock grows with every quest.')).toBeTruthy()
  })

  it('updates the message, the card and the crates when a quest finishes', async () => {
    await render(<Quests />)
    await act(async () => {
      completeDaily('read-luke-2')
      completeDaily('answer-question')
    })
    expect(screen.getByText('2 more quests to open the next crate')).toBeTruthy() // 2 done: next crate is the 4-quest one
    expect(screen.getByLabelText('Crate, 10 seeds, ready to open')).toBeTruthy()
    expect(screen.getByLabelText('Read Luke 2, 5 seeds, done')).toBeTruthy()
    expect(screen.getByLabelText('Crate, 20 seeds, locked')).toBeTruthy()
  })

  it('opens a ready crate once, even when tapped twice', async () => {
    await render(<Quests />)
    await act(async () => {
      completeDaily('read-luke-2')
      completeDaily('answer-question')
    })
    const crate = screen.getByLabelText('Crate, 10 seeds, ready to open')
    await fireEvent.press(crate)
    await fireEvent.press(crate)
    expect(getQuestState().claimed).toEqual([0])
    expect(getQuestState().pending).toHaveLength(1)
    expect(screen.getByLabelText('Crate, 10 seeds, opened')).toBeTruthy()
  })

  it('does not open a locked crate', async () => {
    await render(<Quests />)
    await fireEvent.press(screen.getByLabelText('Crate, 10 seeds, locked'))
    expect(getQuestState().claimed).toEqual([])
  })

  it('swaps the subtitle and body per segment, and clears the Season dot once opened', async () => {
    await render(<Quests />)
    expect(screen.getByTestId('season-dot')).toBeTruthy()
    await fireEvent.press(screen.getByRole('tab', { name: 'Weekly' }))
    expect(screen.getByText('Slow and steady wins the pasture.')).toBeTruthy()
    expect(screen.getByText('Read the Word 5 days')).toBeTruthy()
    expect(screen.getByText('Weekly quests reset on Sunday evening')).toBeTruthy()
    await fireEvent.press(screen.getByRole('tab', { name: 'Season, new' }))
    expect(screen.getByText('A story you walk together.')).toBeTruthy()
    expect(screen.getByText('The Road to Bethlehem')).toBeTruthy()
    expect(screen.getByText('New season stops unlock as the flock keeps walking')).toBeTruthy()
    expect(screen.queryByTestId('season-dot')).toBeNull()
    expect(getQuestState().seasonSeen).toBe(true)
  })

  it('opens the season stub from View Event', async () => {
    await render(<Quests />)
    await fireEvent.press(screen.getByRole('tab', { name: 'Season, new' }))
    await fireEvent.press(screen.getByLabelText('View Event'))
    expect(mockPush).toHaveBeenCalledWith('/season-event')
  })

  it('deep-links Read Luke 2 to the Bible and disables quests with no screen yet', async () => {
    await render(<Quests />)
    await fireEvent.press(screen.getByLabelText('Do quest: Read Luke 2'))
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/bible', params: { book: 'LUK', chapter: '2' } })
    await fireEvent.press(screen.getByLabelText('Memorize a verse, coming soon'))
    expect(mockPush).toHaveBeenCalledTimes(1)
  })

  it('shows every crate opened and the closing line after five quests', async () => {
    await render(<Quests />)
    await act(async () => {
      for (const id of ['read-luke-2', 'answer-question', 'memorize-verse', 'practice-gratitude', 'circle-prayed'] as const) completeDaily(id)
    })
    expect(screen.getByText('Every crate is yours today!')).toBeTruthy()
    expect(screen.getByLabelText('Pray for Rachel’s exam, Circle quest · 5 seeds, done')).toBeTruthy()
  })

  it('buzzes once when a crate opens and not for a locked one', async () => {
    await render(<Quests />)
    await fireEvent.press(screen.getByLabelText('Crate, 10 seeds, locked'))
    expect(mockSuccess).not.toHaveBeenCalled()
    await act(async () => {
      completeDaily('read-luke-2')
      completeDaily('answer-question')
    })
    const crate = screen.getByLabelText('Crate, 10 seeds, ready to open')
    await fireEvent.press(crate)
    await fireEvent.press(crate)
    expect(mockSuccess).toHaveBeenCalledTimes(1)
  })

  it('exposes the segments as tabs with the selected one marked', async () => {
    await render(<Quests />)
    expect(screen.getByTestId('seg').props.accessibilityRole).toBe('tablist') // a container, so not itself an accessibility element
    expect(screen.getByRole('tab', { name: 'Daily' }).props.accessibilityState.selected).toBe(true)
    expect(screen.getByRole('tab', { name: 'Weekly' }).props.accessibilityState.selected).toBe(false)
  })

  it('labels the harvest and season progress for screen readers', async () => {
    await render(<Quests />)
    await act(async () => void completeDaily('read-luke-2'))
    const harvest = screen.getByRole('progressbar', { name: 'Today’s harvest' })
    expect(harvest.props.accessibilityValue).toEqual({ min: 0, max: 5, now: 1 })
    await fireEvent.press(screen.getByRole('tab', { name: 'Season, new' }))
    const season = screen.getByRole('progressbar', { name: 'The Road to Bethlehem, stop 1 of 14' })
    expect(season.props.accessibilityValue).toEqual({ min: 0, max: 14, now: 1 })
  })

  it('names the title as a heading and every quest arrow as a button', async () => {
    await render(<Quests />)
    expect(screen.getByRole('header', { name: 'QUESTS' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Do quest: Answer one question' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Open Circle' })).toBeTruthy()
  })
})
