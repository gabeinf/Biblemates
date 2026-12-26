// What each tab shows while the server is slow, when it fails, offline, and on a cold start with or without a saved copy.
// The real hooks and stores run; only the services are fakes. The splash and the offline screen: main-layout-guard.test.tsx.
// The Pasture tab: pasture.test.tsx. Real frames in a browser: e2e/no-flashes.spec.ts.
import type { ComponentType } from 'react'
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals'
import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import Circle from '../app/(main)/(tabs)/circle'
import Quests from '../app/(main)/(tabs)/quests'
import Study from '../app/(main)/(tabs)/study'
import Today from '../app/(main)/(tabs)/today'
import { useReadingSync } from '../hooks/use-reading-sync'
import { useWarmTabs } from '../hooks/use-warm-tabs'
import { dayKey } from '../lib/quests'
import { emptyBase } from '../lib/reading-state'
import { applyServerReading, bindReadingStore } from '../lib/reading-store'
import { setGiftsOn } from '../lib/rewards'
import { bindSaved, flushSaved, keepSaved } from '../lib/saved-queries'

let mockUser = 'u1'
const mockStore = new Map<string, string>()
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), navigate: jest.fn() }),
  useIsFocused: () => true,
  useNavigation: () => ({ getParent: () => undefined }),
  useFocusEffect: () => undefined,
  useLocalSearchParams: () => ({}),
}))
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }))
jest.mock('expo-secure-store', () => ({
  getItem: (k: string) => mockStore.get(k) ?? null,
  setItem: (k: string, v: string) => void mockStore.set(k, v),
}))
jest.mock('../lib/supabase', () => ({ supabase: {} }))
jest.mock('../lib/online', () => ({
  ...jest.requireActual<typeof import('../lib/online')>('../lib/online'),
  checkOnline: async () => {
    const { onlineManager: net } =
      jest.requireActual<typeof import('@tanstack/react-query')>('@tanstack/react-query')
    net.setOnline(true)
  },
}))
jest.mock('../hooks/use-auth-context', () => ({
  useUserId: () => mockUser,
  useAuthContext: () => ({ userId: mockUser }),
}))
jest.mock('../hooks/use-paywall', () => ({}))
jest.mock('../hooks/use-pasture', () => ({ warmFarm: async () => undefined }))
jest.mock('../services/notifications', () => ({ getPrefs: () => new Promise(() => undefined) }))
jest.mock('../services/reflections', () => ({ getPrayerRequests: async () => [] }))
jest.mock('../components/circle/NoCircle', () => {
  const { Text } = jest.requireActual<typeof import('react-native')>('react-native')
  const { createElement } = jest.requireActual<typeof import('react')>('react')
  return { NoCircle: () => createElement(Text, { testID: 'no-circle' }) }
})

/** The fake server. A function answers, `hang` never does, `down` fails. */
const hang = () => new Promise<never>(() => undefined)
const down = async () => {
  throw new Error('Network request failed')
}
type Fake = () => Promise<unknown>
const mockServer: Record<string, Fake> = {}
const mockAsk = (what: string) => mockServer[what]()
jest.mock('../services/circles', () => ({
  getMyCircle: () => mockAsk('circle'),
  getMembers: async () => [{}, {}],
  getActivity: async () => [],
}))
jest.mock('../services/study', () => ({
  getActiveCircleStudy: () => mockAsk('study'),
  getCompletions: async () => [],
}))
jest.mock('../services/circle-fire', () => ({ getCircleTonight: () => mockAsk('tonight') }))
jest.mock('../services/sheep-look', () => ({ fetchLooks: () => mockAsk('looks') }))
jest.mock('../services/seeds', () => ({ getSeedBalance: () => mockAsk('seeds') }))
jest.mock('../services/streak', () => ({ getStreakHistory: () => mockAsk('streak') }))
jest.mock('../services/reading', () => ({ fetchReadingServer: () => mockAsk('reading') }))
jest.mock('../services/bibleAPI', () => ({ getChapter: async () => [] }))
jest.mock('../services/annotations', () => ({ getReadingPosition: async () => null }))

const today = dayKey(new Date())
const night = (over: object = {}) => ({
  circleId: 'c1',
  memberCount: 2,
  streak: 12,
  members: [
    { userId: 'u1', displayName: 'Ruth', joinedAt: '', lit: true, litAt: null, nudged: false },
    { userId: 'u2', displayName: 'Boaz', joinedAt: '', lit: true, litAt: null, nudged: true },
  ],
  prayer: null,
  praise: null,
  ...over,
})
const answers: Record<string, Fake> = {
  circle: async () => ({ id: 'c1' }),
  study: async () => null,
  tonight: async () => night(),
  looks: async () => ({}),
  seeds: async () => 170,
  streak: async () => ({ completedAt: [], frozen: [] }),
  reading: async () => emptyBase(),
}
const serve = (over: Record<string, Fake> = {}) => Object.assign(mockServer, answers, over)
const every = (fake: Fake) => serve(Object.fromEntries(Object.keys(answers).map((k) => [k, fake])))

let qc: QueryClient
/** A cold start of the app on the same device, signed in as `user`. */
function start(user = 'u1') {
  flushSaved()
  mockUser = user
  qc = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity, staleTime: 30_000 } },
  })
  bindSaved(new QueryClient(), 'nobody else') // the module's memory of the last start
  mockStore.delete('saved-queries_v1')
}
const show = async (Tab: ComponentType) => {
  const App = () => {
    useReadingSync(mockUser)
    return <Tab />
  }
  return render(
    <QueryClientProvider client={qc}>
      <App />
    </QueryClientProvider>,
  )
}
const settle = () => act(async () => void (await new Promise((ok) => setTimeout(ok, 20))))

beforeEach(() => {
  mockStore.clear()
  serve()
  start()
  bindReadingStore(null)
  onlineManager.setOnline(true)
})
afterEach(async () => {
  await cleanup()
  onlineManager.setOnline(true)
})

describe('nothing saved, and the server is slow', () => {
  beforeEach(() => {
    every(hang)
  })

  it('Circle keeps its scene and a blank card, and never offers a circle to someone who may have one', async () => {
    await show(Circle)
    await settle()
    expect(screen.queryByTestId('no-circle')).toBeNull()
    expect(screen.getByTestId('circle-loading')).toBeTruthy()
    expect(screen.getByTestId('campfire')).toBeTruthy()
    expect(screen.getByLabelText('THE EVENING CIRCLE')).toBeTruthy()
    expect(screen.queryByTestId('chip')).toBeNull() // no "Day   together" around a number that is not there
    expect(screen.queryByTestId('sheep-main')).toBeNull() // where you stand depends on how many you are
  })

  it('Study shows no number and no "no plan" yet', async () => {
    await show(Study)
    await settle()
    expect(screen.getByLabelText('Seeds')).toBeTruthy()
    expect(screen.getByTestId('chips')).not.toHaveTextContent(/\d/)
    expect(screen.getByTestId('plans-waiting')).toBeTruthy()
    expect(screen.queryByText('START A PLAN')).toBeNull()
    expect(screen.queryByText('New')).toBeNull()
    expect(screen.getByTestId('week-count')).not.toHaveTextContent(/\d/)
    await fireEvent.press(screen.getByLabelText('Open your profile'))
    expect(screen.getByTestId('profile-sheet')).not.toHaveTextContent(/\d/)
  })

  it('Today shows its scene, the two goals of every day and a place for the reading', async () => {
    await show(Today)
    await settle()
    expect(screen.getByTestId('path-card')).toBeTruthy()
    expect(screen.getByTestId('goal-waiting')).toBeTruthy()
    expect(screen.getByTestId('goal-pray')).toBeTruthy()
    expect(screen.getByTestId('goals-left')).not.toHaveTextContent(/\d/)
  })

  it('Today never shows the place of the reading and a reading at once: the plan may still change it', async () => {
    const day = { day_number: 1, book_id: 'JHN', chapter: 3, read_minutes: 5 }
    serve({
      reading: hang,
      study: async () => ({ started_on: today, study: { total_days: 1, days: [day] } }),
    })
    await show(Today)
    await settle()
    expect(screen.getByTestId('goal-waiting')).toBeTruthy()
    expect(screen.queryByTestId('goal-read')).toBeNull()
    await act(async () => applyServerReading(emptyBase()))
    expect(screen.queryByTestId('goal-waiting')).toBeNull()
    expect(screen.getByText('Read John 3')).toBeTruthy()
  })

  it('Quests has it all on the device', async () => {
    await show(Quests)
    expect(screen.getByTestId('card-read-luke-2')).toBeTruthy()
  })
})

describe('the server has answered', () => {
  it.each([
    ['nothing', null, 'no-circle'],
    ['a circle', { id: 'c1' }, 'fire-card'],
  ])('Circle: %s', async (_n, circle, shows) => {
    serve({ circle: async () => circle })
    await show(Circle)
    expect(await screen.findByTestId(shows)).toBeTruthy()
  })

  it('Study: zero seeds and no plan are said once they are true', async () => {
    setGiftsOn(false) // the server gives the old seeds
    serve({ seeds: async () => 0 })
    await show(Study)
    expect(await screen.findByLabelText('0 seeds')).toBeTruthy()
    expect(await screen.findByText('START A PLAN')).toBeTruthy()
  })

  it('Circle waits for the friends’ own sheep, and goes on without them when they cannot be had', async () => {
    serve({ looks: hang })
    const first = await show(Circle)
    await settle()
    expect(screen.queryByTestId('members-row')).toBeNull()
    await first.unmount()
    start()
    serve({ looks: down })
    await show(Circle)
    expect(await screen.findByTestId('members-row')).toBeTruthy()
    // back from the background, the looks are asked for again: nobody leaves the screen meanwhile
    serve({ looks: hang })
    await act(async () => void qc.refetchQueries({ queryKey: ['sheep-looks'] }))
    expect(screen.getByTestId('members-row')).toBeTruthy()
    // someone joins: a new question, and still nobody leaves
    const joined = { ...night().members[1], userId: 'u3', displayName: 'Naomi' }
    await act(async () =>
      qc.setQueryData(
        ['circleTonight', 'u1', today],
        night({ members: [...night().members, joined] }),
      ),
    )
    expect(await screen.findByText('Naomi')).toBeTruthy()
  })
})

describe('nothing saved, and the server fails', () => {
  it('Circle says so in its panel, and Try again brings the circle', async () => {
    serve({ circle: down, tonight: down })
    await show(Circle)
    expect(await screen.findByTestId('circle-error')).toBeTruthy()
    expect(screen.queryByTestId('no-circle')).toBeNull()
    serve()
    await fireEvent.press(screen.getByLabelText('Try again'))
    expect(await screen.findByTestId('fire-card')).toBeTruthy()
  })

  it('Circle does the same with no connection at all', async () => {
    onlineManager.setOnline(false)
    await show(Circle)
    await settle()
    expect(screen.getByTestId('circle-error')).toBeTruthy()
    expect(screen.queryByTestId('no-circle')).toBeNull()
    await fireEvent.press(screen.getByLabelText('Try again')) // the connection is back, and nobody had noticed
    expect(await screen.findByTestId('fire-card')).toBeTruthy()
  })

  it('Study says so on the plan’s card, and Try again brings the plan', async () => {
    every(down)
    await show(Study)
    expect(await screen.findByTestId('plans-failed')).toBeTruthy()
    expect(screen.getByTestId('chips')).not.toHaveTextContent(/\d/)
    serve()
    await fireEvent.press(screen.getByLabelText('Try again'))
    expect(await screen.findByText('START A PLAN')).toBeTruthy()
  })

  it('Today offers a retry, and works without the plans', async () => {
    serve({ circle: down })
    const first = await show(Today)
    const again = await screen.findByText('Try again')
    serve()
    await fireEvent.press(again)
    expect(await screen.findByText('2 goals left for today!')).toBeTruthy()
    await first.unmount()
    start()
    bindReadingStore(null)
    mockStore.clear()
    serve({ reading: down })
    await show(Today)
    expect(await screen.findByText('2 goals left for today!')).toBeTruthy()
  })
})

describe('a cold start with a saved copy', () => {
  /** What the last session left on the device: a full round of answers, then the app is closed. */
  const lastTime = async () => {
    bindSaved(qc, 'u1')
    const stop = keepSaved(qc)
    qc.setQueryData(['circle', 'u1'], { id: 'c1' })
    qc.setQueryData(['circleStudy', 'c1'], null)
    qc.setQueryData(['circleTonight', 'u1', today], night())
    qc.setQueryData(['sheep-looks', ['u2']], {})
    qc.setQueryData(['seeds', 'balance', 'u1'], 170)
    qc.setQueryData(['streak', 'u1', 'history'], { completedAt: [], frozen: [] })
    bindReadingStore('u1')
    applyServerReading(emptyBase())
    flushSaved()
    stop()
    const copy = mockStore.get('saved-queries_v1')!
    bindReadingStore(null)
    return (user: string) => {
      start(user)
      mockStore.set('saved-queries_v1', copy)
      bindSaved(qc, user)
    }
  }

  it.each([
    ['slow', hang],
    ['failing', down],
  ])('is whole in the first frame and stays, with a %s server', async (_n, fake) => {
    const reopen = await lastTime()
    every(fake)
    reopen('u1')
    const circle = await show(Circle)
    const whole = () => {
      expect(screen.getByTestId('chip-text')).toHaveTextContent('Day 12 together')
      expect(screen.getByTestId('members-row')).toBeTruthy()
    }
    whole()
    await settle()
    whole()
    expect(screen.queryByTestId('circle-error')).toBeNull()
    await circle.unmount()

    const study = await show(Study)
    expect(screen.getByLabelText('170 seeds')).toBeTruthy()
    expect(screen.getByText('START A PLAN')).toBeTruthy()
    await settle()
    expect(screen.getByLabelText('170 seeds')).toBeTruthy()
    await study.unmount()

    await show(Today)
    expect(screen.getByText('2 goals left for today!')).toBeTruthy()
    await settle()
    expect(screen.queryByText('Try again')).toBeNull()
  })

  it('refreshes quietly', async () => {
    const reopen = await lastTime()
    serve({ tonight: async () => night({ streak: 13 }) })
    reopen('u1')
    await show(Circle)
    await waitFor(() =>
      expect(screen.getByTestId('chip-text')).toHaveTextContent('Day 13 together'),
    )
    expect(screen.getByTestId('toast')).toHaveTextContent('') // nobody "just" lit
  })

  it('shows another account nothing of it', async () => {
    const reopen = await lastTime()
    every(hang)
    reopen('u2')
    const circle = await show(Circle)
    expect(screen.getByTestId('circle-loading')).toBeTruthy()
    await circle.unmount()
    await show(Study)
    expect(screen.getByLabelText('Seeds')).toBeTruthy()
    expect(screen.getByTestId('plans-waiting')).toBeTruthy()
  })
})

describe('things that change while the app is closed or away', () => {
  it('a new day starts from last night’s circle with every fire out', async () => {
    every(hang)
    qc.setQueryData(['circle', 'u1'], { id: 'c1' })
    qc.setQueryData(['circleTonight', 'u1', '2020-01-01'], night({ streak: 2 }))
    qc.setQueryData(['circleTonight', 'u1', '2020-01-02'], night())
    qc.setQueryData(['circleTonight', 'u2', '2020-01-03'], night({ streak: 99 }))
    qc.setQueryData(['sheep-looks', ['u2']], {})
    await show(Circle)
    expect(screen.getByTestId('chip-text')).toHaveTextContent('Day 12 together')
    expect(screen.getByText('Nobody is in yet')).toBeTruthy()
    expect(screen.getByLabelText('Boaz, asleep. Send a nudge')).toBeTruthy()
  })

  it('a circle just joined never shows the people of the last one', async () => {
    every(hang)
    qc.setQueryData(['circle', 'u1'], { id: 'c2' })
    qc.setQueryData(['circleTonight', 'u1', today], night())
    await show(Circle)
    expect(screen.queryByText('Boaz')).toBeNull()
    expect(screen.getByTestId('circle-loading')).toBeTruthy()
  })
})

describe('the other tabs', () => {
  const Warm = ({ on }: { on: boolean }) => {
    useWarmTabs(on, 'u1', 'c1')
    return null
  }
  it('are fetched a moment after the first one has painted, not before', async () => {
    jest.useFakeTimers()
    const at = (on: boolean) => (
      <QueryClientProvider client={qc}>
        <Warm on={on} />
      </QueryClientProvider>
    )
    const { rerender } = await render(at(false))
    await act(async () => void (await jest.advanceTimersByTimeAsync(5000)))
    expect(qc.getQueryCache().getAll()).toEqual([])
    await rerender(at(true))
    await act(async () => void (await jest.advanceTimersByTimeAsync(2000)))
    jest.useRealTimers()
    expect(qc.getQueryData(['circleTonight', 'u1', today])).toBeTruthy()
    expect(qc.getQueryData(['sheep-looks', ['u2']])).toEqual({})
    expect(qc.getQueryData(['seeds', 'balance', 'u1'])).toBe(170)
    expect(qc.getQueryData(['streak', 'u1', 'history'])).toBeTruthy()
  })
})
