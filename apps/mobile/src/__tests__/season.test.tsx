// The Season tab with a season on the server: the road, collecting, and hearing the server. The real hooks and stores run;
// only the network is a fake. Without seasons: quests.test.tsx. In a browser at two sizes: e2e/season.spec.ts.
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { AccessibilityInfo, ScrollView, StyleSheet } from 'react-native'
import Quests from '../app/(main)/(tabs)/quests'
import { LINE, roadPlan } from '../components/quests/SeasonRoad'
import { qk } from '../hooks/queries'
import { useSeasonSync } from '../hooks/use-season'
import { bindClothes, getClothes, noteClothes } from '../lib/closet'
import { bindQuestStore } from '../lib/quest-store'
import { bindSeason, setSeason, type Season, type SeasonState } from '../lib/season'
import { qc as colors } from '../theme/quests'

let mockParams: { tab?: string } = {}
const mockSetParams = jest.fn((p: object) => void (mockParams = { ...mockParams, ...p }))
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), navigate: jest.fn() }),
  useIsFocused: () => true,
  useLocalSearchParams: () => mockParams,
  useNavigation: () => ({ getParent: () => undefined, setParams: mockSetParams }),
}))
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }))
jest.mock('expo-secure-store', () => ({ getItem: () => null, setItem: () => undefined }))
jest.mock('../components/TabError', () => ({ TabErrorBoundary: () => null }))
const mockHaptic = { success: jest.fn(), tap: jest.fn(), warning: jest.fn() }
jest.mock('../components/ui/haptics', () => ({
  haptic: {
    success: () => mockHaptic.success(),
    tap: () => mockHaptic.tap(),
    warning: () => mockHaptic.warning(),
  },
}))
jest.mock('../hooks/queries', () => ({ qk: { seeds: ['seeds'] } }))
const mockRpc = jest.fn<(name: string, args?: object) => Promise<unknown>>()
jest.mock('../lib/supabase', () => ({
  supabase: { rpc: (n: string, a?: object) => mockRpc(n, a) },
}))

const NOW = new Date('2026-12-20T11:30:00Z')
const SEASON: Season = {
  id: 'road',
  title: 'The Road to Bethlehem',
  starts: '2026-12-14T05:00:00Z',
  ends: '2027-01-04T05:00:00Z',
  stops: 4,
  rewards: [{ coins: 20 }, { rich: 3 }, { wear: 'neck:wreath' }, { starlantern: 1 }],
  levels: [
    { need: 30, gift: { coins: 50 } },
    { need: 100, gift: { rich: 5 } },
  ],
}
const walk = (over: Partial<SeasonState> = {}): SeasonState => ({
  season: SEASON,
  days: 3,
  got: [1],
  total: 40,
  ...over,
})
const ok = (data: unknown) => ({ data, error: null })
const offline = { data: null, error: { message: 'Network request failed' } }
const stop = (n: number) => screen.getByTestId(`road-stop-${n}`)
/** React Query tells its listeners in a timer. */
const settle = () => act(async () => void (await jest.advanceTimersByTimeAsync(50)))
const openSeason = async (s: SeasonState = walk()) => {
  setSeason('u1', s)
  await render(<Quests />)
  await fireEvent.press(screen.getByTestId('seg-2'))
}

beforeEach(() => {
  jest.useFakeTimers({ now: NOW })
  jest.clearAllMocks()
  mockParams = {}
  mockRpc.mockResolvedValue(ok(walk()))
  bindQuestStore(null)
  bindQuestStore('u1')
  bindSeason(null)
  bindSeason('u1')
  bindClothes(null)
  bindClothes('u1')
})
afterEach(() => {
  jest.useRealTimers()
  jest.restoreAllMocks()
})

describe('the road', () => {
  it('says what every stop gives and where you are, for the eye and for a screen reader', async () => {
    await openSeason()
    expect(screen.getByRole('header', { name: 'The Road to Bethlehem' })).toBeTruthy()
    expect(screen.getByText('14d 17h left · stop 3 of 4')).toBeTruthy()
    expect(screen.getByText('Together: 40 of 100 stops')).toBeTruthy()
    for (const label of [
      'Stop 1, 20 coins, collected',
      'Stop 2, 3 rich packets, ready to collect',
      'Stop 3, Evergreen wreath, ready to collect',
      'Stop 4, Star lantern, not reached yet',
    ])
      expect(screen.getByRole('button', { name: label })).toBeTruthy()
    expect(
      screen.getByLabelText('At 30 stops, for everyone on the road: 50 coins, reached'),
    ).toBeTruthy()
    expect(
      screen.getByLabelText(
        'At 100 stops, for everyone on the road: 5 rich packets, not reached yet',
      ),
    ).toBeTruthy()
    expect(screen.getByRole('progressbar', { name: 'Together: 40 of 100 stops' })).toBeTruthy()
    expect(screen.queryByText('View Event')).toBeNull()
  })

  it('opens at your sheep, and comes back where it was left until the sheep walks on', async () => {
    const scrollTo = jest.spyOn(
      ScrollView.prototype as unknown as { scrollTo: (to: { y: number }) => void },
      'scrollTo',
    )
    await openSeason()
    const first = scrollTo.mock.lastCall![0].y
    expect(first).toBeGreaterThan(0)
    await fireEvent.scroll(screen.getByTestId('tab-scroll'), {
      nativeEvent: { contentOffset: { x: 0, y: 12 } },
    })
    await fireEvent.press(screen.getByTestId('seg-0'))
    await fireEvent.press(screen.getByTestId('seg-2'))
    expect(scrollTo.mock.lastCall![0].y).toBe(12)
    await act(async () => setSeason('u1', walk({ days: 4 })))
    expect(scrollTo.mock.lastCall![0].y).toBeGreaterThan(first)
  })

  it('has a red dot only while something waits', async () => {
    setSeason('u1', walk())
    await render(<Quests />)
    expect(screen.getByRole('tab', { name: 'Season, something to collect' })).toBeTruthy()
    await fireEvent.press(screen.getByTestId('seg-2'))
    expect(screen.getByTestId('season-dot')).toBeTruthy() // looking is not collecting
    await act(async () => setSeason('u1', walk({ got: [1, 2, 3] })))
    expect(screen.queryByTestId('season-dot')).toBeNull()
  })

  it('is calm between two seasons, also when the season ends in front of you', async () => {
    await openSeason()
    await act(async () => {
      jest.setSystemTime(new Date(SEASON.ends))
      jest.advanceTimersByTime(30_000)
    })
    expect(screen.queryByTestId('season-road')).toBeNull()
    expect(screen.getByText('The next season is on its way')).toBeTruthy()
    expect(screen.queryByTestId('season-dot')).toBeNull()
  })

  it('has one slim line that stays: where you are, how far everyone is, and what was collected', async () => {
    const scrollTo = jest.spyOn(
      ScrollView.prototype as unknown as { scrollTo: (to: { y: number }) => void },
      'scrollTo',
    )
    await openSeason()
    const line = screen.getByRole('button', {
      name: 'The Road to Bethlehem. Stop 3 of 4, 14d left. Together: 40 of 100 stops',
    })
    expect(line).toHaveTextContent('Stop 3 of 4 · 14d left')
    await fireEvent.press(line)
    expect(scrollTo.mock.lastCall![0].y).toBe(0)
    await fireEvent.press(stop(2))
    expect(line).toHaveTextContent('3 rich packets. In your bag at the pasture')
  })

  it('starts before the first stop', async () => {
    await openSeason(walk({ days: 0, got: [], total: 0 }))
    expect(screen.getByText('14d 17h left · stop 0 of 4')).toBeTruthy()
    expect(screen.getByText('Together: 0 of 30 stops')).toBeTruthy()
    await fireEvent.press(stop(1))
    expect(mockRpc).not.toHaveBeenCalled()
  })
})

describe('the next season', () => {
  const NEXT: Season = {
    ...SEASON,
    id: 'new',
    title: 'New Beginnings',
    starts: SEASON.ends,
    ends: '2027-02-01T05:00:00Z',
    look: 'meadow',
  }
  it('is announced below the road, then is the road, and nothing of it says Bethlehem', async () => {
    jest.setSystemTime(new Date(Date.parse(SEASON.ends) - 3 * 86_400_000))
    await openSeason(walk({ next: NEXT }))
    expect(screen.getByText('New Beginnings starts in 3 days')).toBeTruthy()
    const night = StyleSheet.flatten(screen.getByTestId('panel').props.style).backgroundColor
    await act(async () => {
      jest.setSystemTime(new Date(NEXT.starts))
      jest.advanceTimersByTime(30_000)
    })
    expect(screen.getByRole('header', { name: 'New Beginnings' })).toBeTruthy()
    expect(screen.getByLabelText('Stop 1, 20 coins, not reached yet')).toBeTruthy()
    expect(screen.queryByTestId('season-note')).toBeNull()
    expect(screen.queryByText(/Bethlehem/)).toBeNull()
    const now = StyleSheet.flatten(screen.getByTestId('panel').props.style).backgroundColor
    expect(now).not.toBe(night)
  })

  it('is announced between two seasons', async () => {
    jest.setSystemTime(new Date(Date.parse(NEXT.starts) - 86_400_000))
    await openSeason(walk({ season: null, days: 0, got: [], total: 0, next: NEXT }))
    expect(screen.getByText('New Beginnings starts tomorrow')).toBeTruthy()
    expect(screen.queryByText('The next season is on its way')).toBeNull()
  })
})

describe('the page', () => {
  const lum = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const ratio = (a: string, b: string) => {
    const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x)
    return (hi + 0.05) / (lo + 0.05)
  }
  it.each(Object.entries(colors.roads))('can be read on the %s road: text 4.5, rings 3', (_, c) => {
    for (const on of [c.bg, c.bed])
      for (const text of ['#ffffff', c.sub, colors.yellow])
        expect(ratio(text, on)).toBeGreaterThanOrEqual(4.5)
    for (const ring of [c.sub, colors.gold, colors.green])
      expect(ratio(ring, c.bg)).toBeGreaterThanOrEqual(3)
  })

  it('has a slim line that is a finger high on the smallest phone', () =>
    expect((LINE * 375) / 299).toBeGreaterThanOrEqual(44))

  it.each([
    [289, 1.254],
    [440, 1.314],
    [480, 1.472],
    [330, 1],
  ])('opens with whole stops only, yours and the next in view (%s pt high)', (height, u) => {
    const long = { ...SEASON, stops: 14 }
    for (let days = 0; days <= 14; days++) {
      const p = roadPlan(long, days, height, u)
      const goal = 14 + 104
      const y = (n: number) => (goal + p.start + n * p.step) * u - p.top
      const row = p.step * u
      expect(y(days) - row / 2).toBeGreaterThanOrEqual(-0.01)
      expect(y(Math.min(days + 1, 14)) + row / 2).toBeLessThanOrEqual(height + 0.01)
      const cut = ((height - y(0) + row / 2) % row) / row
      expect(Math.min(cut, 1 - cut)).toBeCloseTo(0) // the lower edge is between two stops
      // it can be scrolled that far
      expect(p.top + height).toBeLessThanOrEqual(
        (goal + p.start + 14.5 * p.step) * u + p.end + 24.01,
      )
    }
  })
})

describe('collecting', () => {
  it('collects a stop once, however fast it is tapped, and says where it went', async () => {
    const said = jest.spyOn(AccessibilityInfo, 'announceForAccessibility')
    let answer: (v: unknown) => void = () => undefined
    mockRpc.mockReturnValue(new Promise((yes) => (answer = yes)))
    await openSeason()
    await fireEvent.press(stop(2))
    await fireEvent.press(stop(2))
    expect(mockRpc.mock.calls).toEqual([['season_collect', { p_season: 'road', p_stop: 2 }]])
    await act(async () => answer(ok(walk({ got: [1, 2] }))))
    expect(screen.getByLabelText('Stop 2, 3 rich packets, collected')).toBeTruthy()
    expect(screen.getByText('3 rich packets. In your bag at the pasture')).toBeTruthy()
    expect(said).toHaveBeenCalledWith('3 rich packets. In your bag at the pasture')
    expect(mockHaptic.success).toHaveBeenCalledTimes(1)
    await fireEvent.press(stop(2))
    expect(mockRpc).toHaveBeenCalledTimes(1)
    await act(async () => void jest.advanceTimersByTime(4100))
    expect(screen.getByText('Together: 40 of 100 stops')).toBeTruthy()
  })

  it('puts clothes in the closet at once', async () => {
    noteClothes({ have: ['wool:cream'], free: false })
    mockRpc.mockResolvedValue(ok(walk({ got: [1, 3] })))
    await openSeason()
    await fireEvent.press(stop(3))
    expect(screen.getByText('Evergreen wreath. In your closet')).toBeTruthy()
    expect(getClothes()!.have).toEqual(['wool:cream', 'neck:wreath'])
  })

  it('says so when it does not go through, changes nothing, and can be tried again', async () => {
    mockRpc.mockResolvedValueOnce(offline)
    await openSeason()
    await fireEvent.press(stop(2))
    expect(screen.getByText('That did not go through. Tap to try again.')).toBeTruthy()
    expect(screen.getByLabelText('Stop 2, 3 rich packets, ready to collect')).toBeTruthy()
    expect(mockHaptic.success).not.toHaveBeenCalled()
    mockRpc.mockResolvedValueOnce(ok(walk({ got: [1, 2] })))
    await fireEvent.press(stop(2))
    expect(screen.getByLabelText('Stop 2, 3 rich packets, collected')).toBeTruthy()
  })

  it('lets go of a tap the network has swallowed, and never blocks the other stops', async () => {
    mockRpc.mockReturnValueOnce(new Promise(() => undefined))
    await openSeason()
    await fireEvent.press(stop(2))
    mockRpc.mockResolvedValueOnce(ok(walk({ got: [1, 3] })))
    await fireEvent.press(stop(3))
    expect(screen.getByLabelText('Stop 3, Evergreen wreath, collected')).toBeTruthy()
    await act(async () => void (await jest.advanceTimersByTimeAsync(12_000)))
    expect(screen.getByText('That did not go through. Tap to try again.')).toBeTruthy()
    mockRpc.mockResolvedValueOnce(ok(walk({ got: [1, 2, 3] })))
    await fireEvent.press(stop(2))
    expect(screen.getByLabelText('Stop 2, 3 rich packets, collected')).toBeTruthy()
  })

  it('keeps its message off the other segments, and survives leaving the tab', async () => {
    let answer: (v: unknown) => void = () => undefined
    mockRpc.mockReturnValue(new Promise((yes) => (answer = yes)))
    await openSeason()
    await fireEvent.press(stop(2))
    await fireEvent.press(screen.getByTestId('seg-0'))
    await act(async () => answer(ok(walk({ got: [1, 2] }))))
    expect(screen.getByTestId('hero-message')).toHaveTextContent(
      '2 more quests to open the next crate',
    )
    await fireEvent.press(screen.getByTestId('seg-2'))
    expect(screen.getByLabelText('Stop 2, 3 rich packets, collected')).toBeTruthy()
  })
})

describe('/quests?tab=season', () => {
  it('opens Season once: coming back later does not', async () => {
    mockParams = { tab: 'season' }
    setSeason('u1', walk())
    const view = await render(<Quests />)
    expect(screen.getByTestId('season-road')).toBeTruthy()
    expect(mockSetParams).toHaveBeenCalledWith({ tab: undefined })
    await fireEvent.press(screen.getByTestId('seg-0'))
    await view.rerender(<Quests />)
    expect(screen.queryByTestId('season-road')).toBeNull()
  })
})

describe('hearing the server', () => {
  const listen = async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } })
    const Sync = ({ children }: { children: ReactNode }) => (useSeasonSync('u1'), children)
    await render(
      <QueryClientProvider client={qc}>
        <Sync>
          <Quests />
        </Sync>
      </QueryClientProvider>,
    )
    await fireEvent.press(screen.getByTestId('seg-2'))
    await settle()
    return qc
  }

  it('shows the road, and walks on when something was earned', async () => {
    const qc = await listen()
    expect(screen.getByText('14d 17h left · stop 3 of 4')).toBeTruthy()
    mockRpc.mockResolvedValue(ok(walk({ days: 4, total: 41 })))
    void qc.invalidateQueries({ queryKey: qk.seeds })
    await settle()
    expect(screen.getByText('14d 17h left · stop 4 of 4')).toBeTruthy()
  })

  it.each(['PGRST202', 'PGRST204', '42703', '42883'])(
    'keeps the old card, without a dot, while the migration is missing (%s)',
    async (code) => {
      mockRpc.mockResolvedValue({ data: null, error: { code, message: 'no such function' } })
      await listen()
      expect(screen.getByTestId('season-card')).toBeTruthy()
      expect(screen.queryByTestId('season-road')).toBeNull()
      expect(screen.queryByTestId('season-dot')).toBeNull()
    },
  )

  it('keeps its last copy offline', async () => {
    setSeason('u1', walk())
    mockRpc.mockResolvedValue(offline)
    await listen()
    expect(screen.getByTestId('season-road')).toBeTruthy()
  })

  it('says that the next season is on its way when the server has none now', async () => {
    mockRpc.mockResolvedValue(ok(walk({ season: null, days: 0, got: [], total: 0 })))
    await listen()
    expect(screen.getByText('The next season is on its way')).toBeTruthy()
  })
})
