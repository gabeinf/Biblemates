// Every screen that shows a reward, once the server gives gifts for the pasture. Before that: each screen's own test.
import { StyleSheet } from 'react-native'
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import Quests from '../app/(main)/(tabs)/quests'
import Seeds from '../app/(main)/seeds'
import { DoneView } from '../components/session/DoneView'
import { StudyHeader } from '../components/study/StudyHeader'
import { GoalCard } from '../components/today/Goals'
import { classicContent } from '../../jest.content'
import {
  bindQuestStore,
  completeDaily,
  countWeekly,
  readChapter,
  setCircleNow,
  setContent,
} from '../lib/quest-store'
import { weekKey } from '../lib/quests'
import { SEED_MIN_HEIGHT } from '../components/ui/SeedIcon'
import { bindRewards, getRewards, setBag, setGiftsOn, type GiftRow } from '../lib/rewards'
import { goalsFor } from '../lib/today-goals'

const mockDismissTo = jest.fn()
jest.mock('expo-router', () => ({
  Stack: { Screen: () => null },
  Redirect: ({ href }: { href: string }) => {
    const { Text } = jest.requireActual<typeof import('react-native')>('react-native')
    return <Text>{`to ${href}`}</Text>
  },
  useRouter: () => ({ push: jest.fn(), navigate: jest.fn(), dismissTo: mockDismissTo }),
  useIsFocused: () => true,
  useLocalSearchParams: () => ({}),
  useNavigation: () => ({ getParent: () => undefined }),
}))
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }))
jest.mock('expo-secure-store', () => ({ getItem: () => null, setItem: () => undefined }))
jest.mock('../services/season', () => ({}))
jest.mock('../components/ui/haptics', () => ({
  haptic: { success: () => undefined, tap: () => undefined },
}))
jest.mock('../components/ui/LambView', () => ({ LambView: () => null }))
let mockGifts: { data?: GiftRow[] | null; isPending?: boolean; isError?: boolean; error?: Error }
const mockRefetch = jest.fn()
jest.mock('../hooks/queries', () => ({
  useGifts: () => ({ isPending: false, isError: false, refetch: mockRefetch, ...mockGifts }),
}))

const bag = (n = { 'read-word': 2, pray: 0, 'circle-fire': 0 }) => ({
  mixed: 6,
  farm: null,
  week: { week: weekKey(new Date()), n },
})

beforeEach(() => {
  jest.useFakeTimers()
  mockDismissTo.mockClear()
  mockGifts = { data: [] }
  setContent(classicContent())
  bindQuestStore(null)
  bindQuestStore('u1')
  setCircleNow({ team: true, circle: { who: 'Rachel', whoId: 'r', line: 'Exam this week' } })
  bindRewards('u1')
  setGiftsOn(true)
  setBag('u1', bag())
})
afterEach(() => {
  setGiftsOn(false)
  bindRewards(null)
  jest.useRealTimers()
})

describe('Quests', () => {
  it('shows one mixed seed for each quest, and what each crate holds', async () => {
    await render(<Quests />)
    expect(screen.getByLabelText('Read Luke 2, 1 mixed seed, not done')).toBeTruthy()
    expect(screen.getByTestId('card-read-luke-2-reward')).toHaveTextContent('1')
    expect(
      screen.getByLabelText('Pray for Rachel, Exam this week, 1 mixed seed, not done'),
    ).toBeTruthy()
    expect(screen.getAllByLabelText(/^Crate \d, 1 mixed seed, locked$/)).toHaveLength(3)
    for (const i of [0, 1, 2])
      expect(screen.getByTestId(`crate-${i}-label`)).toHaveTextContent('+1')
    // The packet row starts 63 reference px down and must end inside the card.
    const card = StyleSheet.flatten(screen.getByTestId('hero').props.style)
    expect(card.height).toBe((66 * card.marginTop) / 4 + SEED_MIN_HEIGHT)
  })

  it('says once where the opened crate went, also after a double tap', async () => {
    completeDaily('answer-question')
    completeDaily('memorize-verse')
    await render(<Quests />)
    const crate = screen.getByLabelText('Crate 1, 1 mixed seed, ready to open')
    await fireEvent.press(crate)
    await fireEvent.press(crate)
    expect(screen.getByTestId('hero-message')).toHaveTextContent(
      '1 mixed seed. In your bag at the pasture',
    )
    await act(async () => void jest.advanceTimersByTime(4100))
    expect(screen.getByTestId('hero-message')).toHaveTextContent(
      '2 more quests to open the next crate',
    )
  })

  it('a server that cannot count the new kinds keeps the week it pays for', async () => {
    setContent({
      daily: [],
      weekly: [
        {
          week: weekKey(new Date()),
          quests: ['gratitude', 'verse', 'circle-fire'].map((kind) => ({
            kind,
            target: 2,
            title: `New ${kind}`,
          })),
        },
      ],
    })
    await render(<Quests />)
    await fireEvent.press(screen.getByText('Weekly'))
    expect(screen.queryByText(/^New/)).toBeNull()
    expect(screen.getByText('Light the Circle fire 5 nights')).toBeTruthy()
    await act(async () => setCircleNow({ team: false, circle: null }))
    expect(screen.queryByText(/fire/)).toBeNull()
    const n = { 'read-word': 0, pray: 0, 'circle-fire': 0, gratitude: 1, verse: 2, question: 0 }
    await act(async () => setBag('u1', bag(n)))
    expect(screen.getByText('New verse')).toBeTruthy()
    expect(screen.getAllByText('In your bag at the pasture')).toHaveLength(1)
  })

  it('counts the week as the server does, and names what each quest gives, with no prize for all three', async () => {
    for (let i = 0; i < 5; i++) {
      readChapter('JHN', 3) // the phone thinks it has read more, or less: the server pays
      countWeekly('circle-fire')
    }
    await render(<Quests />)
    await fireEvent.press(screen.getByText('Weekly'))
    const { weekly } = getRewards()!
    expect(
      screen.getByLabelText(`Read the Word 5 days, 2 of 5, reward ${weekly['read-word'].words}`),
    ).toBeTruthy()
    expect(screen.getByText(weekly['read-word'].name)).toBeTruthy()
    expect(screen.getByLabelText('Pray 3 times, 0 of 3, reward 5 mixed seeds')).toBeTruthy()
    expect(screen.queryByText(/All three/)).toBeNull()
    await act(async () => setBag('u1', bag({ 'read-word': 7, pray: 3, 'circle-fire': 5 })))
    expect(
      screen.getByLabelText(
        `Read the Word 5 days, 5 of 5, reward ${weekly['read-word'].words}. In your bag at the pasture`,
      ),
    ).toBeTruthy()
    expect(screen.getAllByText('In your bag at the pasture')).toHaveLength(3)
  })
})

describe('a server that is not known to give gifts', () => {
  it('shows no number and no packet on Quests, Today and a finished session', async () => {
    setGiftsOn(false)
    const quests = await render(<Quests />)
    expect(screen.getByLabelText('Read Luke 2, not done')).toBeTruthy()
    expect(screen.queryByTestId('card-read-luke-2-reward')).toBeNull()
    expect(screen.getAllByLabelText(/^Crate \d, locked$/)).toHaveLength(3)
    expect(screen.queryByTestId('crate-0-label')).toBeNull()
    await fireEvent.press(screen.getByText('Weekly'))
    expect(screen.getByLabelText('Pray 3 times, 0 of 3')).toBeTruthy()
    expect(screen.queryByTestId('weekly-pray-reward')).toBeNull()
    await quests.unmount()
    await render(<GoalCard goal={goalsFor(null)[0]} done={false} steps={3} onPress={jest.fn()} />)
    expect(screen.getByLabelText('Pray for a friend, Midday · 1 min, not done')).toBeTruthy()
  })
})

describe('Today, sessions and Study', () => {
  it('a goal gives one mixed seed', async () => {
    await render(<GoalCard goal={goalsFor(null)[0]} done={false} steps={3} onPress={jest.fn()} />)
    expect(
      screen.getByLabelText('Pray for a friend, Midday · 1 min, 1 mixed seed, not done'),
    ).toBeTruthy()
  })

  it('a finished session says what it gave and where it is', async () => {
    await render(
      <DoneView
        d={{
          headline: 'Done',
          line: '',
          sprouts: 1,
          reward: '2 mixed seeds',
          streak: '',
          streakDays: '',
          left: '',
        }}
      />,
    )
    expect(screen.getByLabelText('2 mixed seeds earned. In your bag at the pasture')).toBeTruthy()
    expect(screen.getByText('+2 mixed seeds')).toBeTruthy()
  })

  it('the Study chip counts the mixed seeds in the bag', async () => {
    await render(<StudyHeader streak={3} seeds={6} onProfile={jest.fn()} />)
    expect(screen.getByLabelText('6 mixed seeds in the bag')).toBeTruthy()
  })
})

describe('the page of gifts', () => {
  const row = (ref: string, source: string, contents: GiftRow['contents'], claimed = false) => ({
    ref,
    source,
    contents,
    created_at: new Date().toISOString(),
    claimed_at: claimed ? new Date().toISOString() : null,
  })
  it('lists them and leads to the pasture; the old balance and its shop are gone', async () => {
    mockGifts = {
      data: [row('goal:x', 'goal', { mixed: 1 }), row('old-seeds', 'old', { mixed: 12 }, true)],
    }
    await render(<Seeds />)
    expect(screen.getByLabelText('6 mixed seeds. In your bag at the pasture')).toBeTruthy()
    expect(screen.getByLabelText('From your goals, 1 mixed seed')).toBeTruthy()
    expect(screen.getByLabelText('Barnaby, for your old seeds, 12 mixed seeds')).toBeTruthy()
    expect(screen.queryByText('Streak freeze')).toBeNull()
    await fireEvent.press(screen.getByRole('button', { name: 'Go to the pasture' }))
    expect(mockDismissTo).toHaveBeenCalledWith('/pasture')
  })
  it('is not there on a server without gifts', async () => {
    mockGifts = { data: null }
    await render(<Seeds />)
    expect(screen.getByText('to /today')).toBeTruthy()
  })
  it('says what to do when there are none, and can be retried when it fails', async () => {
    const view = await render(<Seeds />)
    expect(screen.getByText(/No gifts yet/)).toBeTruthy()
    mockGifts = { isError: true, error: new Error('Network request failed') }
    await view.rerender(<Seeds />)
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }))
    expect(mockRefetch).toHaveBeenCalledTimes(1)
  })
})
