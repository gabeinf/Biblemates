// Screen test for the Study tab (Plans | Bible, the profile sheet). Lives outside app/ so expo-router doesn't treat it as a route.
import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { act, fireEvent, render, screen, within } from '@testing-library/react-native'
import Study from '../app/(main)/(tabs)/study'
import { setLastTranslation } from '../lib/reader-prefs'
import { emptyBase } from '../lib/reading-state'
import { bindRewards, setBag, setGiftsOn } from '../lib/rewards'
import {
  applyServerReading,
  bindReadingStore,
  finishReading,
  getReadingState,
  openedChapter,
  startReadingPlan,
} from '../lib/reading-store'
import { dayKey } from '../lib/quests'

const mockPush = jest.fn()
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, navigate: mockPush }),
  useIsFocused: () => true,
  useNavigation: () => ({ getParent: () => undefined }),
}))
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }))
jest.mock('expo-secure-store', () => ({ getItem: () => null, setItem: () => undefined }))
jest.mock('../components/TabError', () => ({ TabErrorBoundary: () => null, TabError: () => null }))
jest.mock('../components/ui/haptics', () => ({
  haptic: { tap: () => undefined, success: () => undefined },
}))
jest.mock('../components/ui/LambView', () => ({
  LambView: ({ mood }: { mood: string }) =>
    require('react').createElement('View', {
      testID: 'sheep',
      accessibilityLabel: `sheep ${mood}`,
    }),
}))
const yesterday = (n: number) => dayKey(new Date(Date.now() - n * 86_400_000))
let mockShared: { n: number } | null | undefined = null // a server without the shared streak
jest.mock('../hooks/queries', () => ({
  useSharedStreak: () => ({ data: mockShared }),
  qk: { seeds: ['seeds'] },
  useMyCircle: () => ({ data: { id: 'c1' } }),
  useMembers: () => ({ data: [{}, {}, {}, {}] }),
  usePrefs: () => ({ data: { daily_reminder: true, reminder_hour: 8 } }),
  useStreakHistory: () => ({
    data: { completedAt: [1, 2, 3, 4, 5].map((n) => `${yesterday(n)}T12:00:00`), frozen: [] },
  }),
}))

/** Day 6 of the Psalms plan, days 1 to 5 done: the lab's first state. */
function onDaySix() {
  startReadingPlan('psalms-30')
  applyServerReading({
    ...emptyBase(),
    plans: { 'psalms-30': { active: true, startedOn: '2026-12-09', completed: [1, 2, 3, 4, 5] } },
  })
}

beforeEach(() => {
  jest.clearAllMocks()
  bindReadingStore(null)
  bindReadingStore('u1')
  bindRewards('u1')
  setGiftsOn(true)
  setBag('u1', { mixed: 24, farm: null, week: null })
})

describe('Study: Plans', () => {
  it('suggests the first plan when the server says none is active, and Start begins it and opens day 1', async () => {
    applyServerReading(emptyBase())
    await render(<Study />)
    expect(screen.getByText('STUDY')).toBeTruthy()
    expect(screen.getByText('Open the Word. Walk a plan.')).toBeTruthy()
    expect(screen.getByTestId('continue-label')).toHaveTextContent('START A PLAN')
    expect(screen.getByTestId('continue-sub')).toHaveTextContent('Day 1 · Psalm 1 · 3 min')
    await fireEvent.press(screen.getByLabelText('Start'))
    expect(getReadingState().outbox[0]).toMatchObject({ t: 'start', plan: 'psalms-30' })
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/reader',
      params: { book: 'PSA', chapter: '1' },
    })
  })

  it('shows the Continue card, the chips and the week for day 6, and Read opens Psalm 23', async () => {
    onDaySix()
    await render(<Study />)
    expect(screen.getByTestId('continue-label')).toHaveTextContent('CONTINUE')
    expect(screen.getAllByText('Psalms in 30 days').length).toBe(2) // the card and the plan on the shelf
    expect(screen.getByTestId('continue-sub')).toHaveTextContent('Day 6 · Psalm 23 · 3 min')
    expect(screen.getByTestId('continue-count')).toHaveTextContent('5 / 30')
    expect(screen.queryByText(/^\+/)).toBeNull() // a chapter gives nothing by itself
    expect(screen.getByLabelText('5 day streak')).toBeTruthy()
    expect(screen.getByLabelText('24 mixed seeds in the bag')).toBeTruthy()
    expect(screen.getByText('5 of 30 days')).toBeTruthy() // on the active plan's card
    for (const t of [
      'Psalms in 30 days',
      'Gospel of Luke',
      'Proverbs for a week',
      'Sermon on the Mount',
    ])
      expect(screen.getAllByText(t).length).toBeGreaterThan(0)
    expect(screen.getByText('Active')).toBeTruthy()
    expect(screen.getAllByText('New').length).toBe(3)
    expect(screen.getByText('This week')).toBeTruthy()
    await fireEvent.press(screen.getByTestId('continue-read'))
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/reader',
      params: { book: 'PSA', chapter: '23' },
    })
  })

  it('turns to "done today" after the reading: the card, the week and the streak all move', async () => {
    onDaySix()
    await render(<Study />)
    expect(screen.getByTestId('week-count')).toHaveTextContent('0 of 7 days')
    await act(async () => {
      finishReading('PSA', 23)
    })
    expect(screen.getByTestId('continue-label')).toHaveTextContent('DONE TODAY')
    expect(screen.getByTestId('continue-sub')).toHaveTextContent(
      'Day 6 complete. See you tomorrow.',
    )
    expect(screen.getByTestId('continue-count')).toHaveTextContent('6 / 30')
    expect(screen.queryByTestId('continue-read')).toBeNull()
    expect(screen.getByTestId('week-count')).toHaveTextContent('1 of 7 days')
    expect(screen.getByLabelText('6 day streak')).toBeTruthy() // +1 on the first reading of the day
  })

  it('shows the circle’s streak, which a reading of mine alone does not move', async () => {
    mockShared = { n: 12 }
    onDaySix()
    const view = await render(<Study />)
    await act(async () => {
      finishReading('PSA', 23)
    })
    expect(screen.getByLabelText('12 day streak')).toBeTruthy()
    mockShared = undefined // not known yet: never my own number instead
    await view.rerender(<Study />)
    expect(screen.queryByLabelText(/day streak/)).toBeNull()
    mockShared = null
  })

  it('starts the first plan card where the "Your plans" heading starts, with the same gap on the right', async () => {
    await render(<Study />)
    const heading = Object.assign({}, ...[screen.getByTestId('plans-heading').props.style].flat(3))
    const list = screen.getByTestId('plans-list').props.contentContainerStyle
    expect(list.paddingLeft).toBe(heading.marginHorizontal)
    expect(list.paddingRight).toBe(heading.marginHorizontal)
  })

  it('opens a plan from its card', async () => {
    onDaySix()
    await render(<Study />)
    await fireEvent.press(screen.getByTestId('plan-luke-24'))
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/plan', params: { id: 'luke-24' } })
  })

  it('Browse all lists every plan; starting another asks first, and switching keeps the progress', async () => {
    onDaySix()
    await render(<Study />)
    await fireEvent.press(screen.getByLabelText('Browse all plans'))
    expect(screen.getByTestId('browse-sheet')).toBeTruthy()
    await fireEvent.press(screen.getByTestId('start-sermon-5'))
    expect(screen.getByText('Switch to Sermon on the Mount?')).toBeTruthy()
    expect(getReadingState().outbox).toHaveLength(1) // asked, nothing changed yet (just the first plan's start)
    await fireEvent.press(screen.getByTestId('switch-confirm'))
    expect(getReadingState().outbox[1]).toMatchObject({ t: 'start', plan: 'sermon-5' })
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/reader',
      params: { book: 'MAT', chapter: '5', vs: '1', ve: '26' },
    })
  })

  it('keeps the active plan when the switch is cancelled', async () => {
    onDaySix()
    await render(<Study />)
    await fireEvent.press(screen.getByLabelText('Browse all plans'))
    await fireEvent.press(screen.getByTestId('start-luke-24'))
    await fireEvent.press(screen.getByLabelText('Keep my plan'))
    expect(getReadingState().outbox).toHaveLength(1) // only the original start
    expect(mockPush).not.toHaveBeenCalled()
  })
})

describe('Study: Bible', () => {
  const bible = async () => {
    await render(<Study />)
    await fireEvent.press(screen.getByTestId('seg-1'))
  }

  it('shows search, the testament toggle and the first sixteen books', async () => {
    await bible()
    expect(screen.getByLabelText('Search a verse or word')).toBeTruthy()
    expect(screen.getByText('Gen')).toBeTruthy()
    expect(screen.getByText('Ps')).toBeTruthy()
    expect(screen.queryByText('Mal')).toBeNull()
    expect(screen.getByText('Show all 39 books')).toBeTruthy()
    await fireEvent.press(screen.getByText('Show all 39 books'))
    expect(screen.getByText('Mal')).toBeTruthy()
    await fireEvent.press(screen.getByTestId('testament-1'))
    expect(screen.getByText('Matt')).toBeTruthy()
    expect(screen.getByText('Show all 27 books')).toBeTruthy()
  })

  it('opens a book through the chapter picker, and a one-chapter book straight away', async () => {
    await bible()
    await fireEvent.press(screen.getByTestId('book-GEN'))
    expect(screen.getByTestId('chapter-sheet')).toBeTruthy()
    expect(screen.getByTestId('chapter-50')).toBeTruthy()
    await fireEvent.press(screen.getByTestId('chapter-3'))
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/reader',
      params: { book: 'GEN', chapter: '3' },
    })
    await fireEvent.press(screen.getByText('Show all 39 books'))
    await fireEvent.press(screen.getByTestId('book-OBA'))
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/reader',
      params: { book: 'OBA', chapter: '1' },
    })
  })

  it('searches verse text and opens the Reader at the verse', async () => {
    await bible()
    await fireEvent.changeText(
      screen.getByLabelText('Search a verse or word'),
      'shepherd shall not want',
    )
    const hit = screen.getByLabelText(/^Psalms 23:1\./)
    await fireEvent.press(hit)
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/reader',
      params: { book: 'PSA', chapter: '23', verse: '1' },
    })
  })

  it('jumps straight to a typed reference, and says so when nothing matches', async () => {
    await bible()
    await fireEvent.changeText(screen.getByLabelText('Search a verse or word'), 'john 3:16')
    await fireEvent.press(screen.getByTestId('search-jump'))
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/reader',
      params: { book: 'JHN', chapter: '3', verse: '16' },
    })
    await fireEvent.changeText(screen.getByLabelText('Search a verse or word'), 'qqzzxx')
    expect(screen.getByTestId('search-empty')).toHaveTextContent('No verses match those words.')
  })

  it('lists the last three chapters as Recent chips, and puts the gold dot on the last book', async () => {
    await render(<Study />)
    await act(async () => {
      for (const [b, c] of [
        ['LUK', 2],
        ['JHN', 3],
        ['PSA', 23],
        ['GEN', 1],
      ] as const)
        openedChapter(b, c)
    })
    await fireEvent.press(screen.getByTestId('seg-1'))
    const chips = ['recent-GEN:1', 'recent-PSA:23', 'recent-JHN:3']
    for (const id of chips) expect(screen.getByTestId(id)).toBeTruthy()
    expect(screen.queryByTestId('recent-LUK:2')).toBeNull()
    expect(within(screen.getByTestId('book-GEN')).getByTestId('last-read')).toBeTruthy()
    await fireEvent.press(screen.getByTestId('recent-PSA:23'))
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/reader',
      params: { book: 'PSA', chapter: '23' },
    })
  })

  it('moves the sheep: curious on Bible, happy on Plans, then back to curious', async () => {
    await render(<Study />)
    expect(screen.getByLabelText('sheep curious')).toBeTruthy()
    await fireEvent.press(screen.getByTestId('seg-1'))
    expect(screen.getByLabelText('sheep curious')).toBeTruthy()
    await fireEvent.press(screen.getByTestId('seg-0'))
    expect(screen.getByLabelText('sheep happy')).toBeTruthy()
  })
})

describe('Study: profile sheet', () => {
  const open = async () => {
    onDaySix()
    await render(<Study />)
    await fireEvent.press(screen.getByLabelText('Open your profile'))
  }

  it('opens from the avatar with your page, the four numbers and the rows', async () => {
    await open()
    expect(screen.getByTestId('profile-sheet')).toBeTruthy()
    expect(screen.getByText('Your shepherd page')).toBeTruthy()
    expect(screen.getByTestId('profile-streak-line')).toHaveTextContent('5 day streak')
    const sheet = within(screen.getByTestId('profile-sheet'))
    expect(sheet.getByLabelText('5 streak')).toBeTruthy()
    expect(sheet.getByLabelText('24 seeds')).toBeTruthy()
    expect(sheet.getByLabelText('4 flock')).toBeTruthy()
    expect(sheet.getByLabelText('0 chapters')).toBeTruthy()
    for (const l of [
      'Streak, 5 days',
      'Gifts',
      'Season',
      'Reminders, 8:00 am',
      'Translation, KJV',
      'Settings',
    ])
      expect(screen.getByLabelText(l)).toBeTruthy()
  })

  it.each([
    ['Streak, 5 days', '/streak'],
    ['Gifts', '/seeds'],
    ['Season', '/quests?tab=season'],
    ['Reminders, 8:00 am', '/profile'],
    ['Settings', '/profile'],
  ])('the "%s" row opens %s', async (label, to) => {
    await open()
    await fireEvent.press(screen.getByLabelText(label))
    expect(mockPush).toHaveBeenCalledWith(to)
  })

  it('has no seeds and no gifts on a server that gives none', async () => {
    setGiftsOn(false)
    await open()
    expect(screen.getByTestId('stat-chapters')).toBeTruthy()
    expect(screen.queryByTestId('stat-seeds')).toBeNull()
    expect(screen.queryByTestId('profile-shop')).toBeNull()
    expect(screen.getByTestId('chips')).not.toHaveTextContent('24')
  })

  it('the Translation row opens the picker on top; a choice is kept, and the search uses it', async () => {
    await open()
    await fireEvent.press(screen.getByLabelText('Translation, KJV'))
    expect(mockPush).not.toHaveBeenCalled()
    await fireEvent.press(screen.getByLabelText('WEB, World English Bible'))
    expect(screen.getByLabelText('Translation, WEB')).toBeTruthy()
    await fireEvent.press(screen.getByTestId('seg-1'))
    await fireEvent.changeText(screen.getByLabelText('Search a verse or word'), 'lack nothing')
    expect(
      screen.getByLabelText('Psalms 23:1. The LORD is my shepherd; I shall lack nothing.'),
    ).toBeTruthy()
    await act(async () => setLastTranslation('kjv'))
  })
})
