// The four main tabs share one layout: a header that is not part of the scroll view, and a body that is. Real positions
// (nothing cut off, nothing under the tab bar) are measured in e2e/screens.spec.ts; Jest has no layout.
import type { ReactElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals'
import { act, fireEvent, render, screen, within } from '@testing-library/react-native'
import { ScrollView, StyleSheet } from 'react-native'
import { riveViews, vmValues } from '../../jest.rive'
import Circle from '../app/(main)/(tabs)/circle'
import Quests from '../app/(main)/(tabs)/quests'
import Study from '../app/(main)/(tabs)/study'
import Today from '../app/(main)/(tabs)/today'
import { QuestsHeader } from '../components/quests/Header'
import { StudyHeader, StudySheep } from '../components/study/StudyHeader'
import { PathCard } from '../components/today/PathCard'
import { setMyLook } from '../lib/look-store'
import { emptyBase } from '../lib/reading-state'
import { applyServerReading } from '../lib/reading-store'
import { DEFAULT_LOOK, ringColor } from '../lib/sheepLook'
import { clearWelcome, setWelcome } from '../lib/welcome-store'

let mockSize = { width: 393, height: 852, fontScale: 1 }
let mockFocused = true
const mockSetOptions = jest.fn()
const mockNavigation = { getParent: () => ({ setOptions: mockSetOptions }) }

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => mockSize,
}))
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 59, bottom: 34, left: 0, right: 0 }),
}))
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), navigate: jest.fn() }),
  useIsFocused: () => mockFocused,
  useNavigation: () => mockNavigation,
  useFocusEffect: () => undefined,
  useLocalSearchParams: () => ({}),
}))
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }))
jest.mock('expo-secure-store', () => ({ getItem: () => null, setItem: () => undefined }))
jest.mock('../components/TabError', () => ({ TabErrorBoundary: () => null, TabError: () => null }))
jest.mock('../services/season', () => ({}))
jest.mock('../components/OfflineNotice', () => ({ OfflineNotice: () => null }))
jest.mock('../components/circle/NoCircle', () => ({ NoCircle: () => null }))
jest.mock('../hooks/use-auth-context', () => ({
  useUserId: () => 'u1',
  useAuthContext: () => ({ userId: 'u1' }),
}))
jest.mock('../hooks/use-my-look', () => ({
  useLooks: () => ({}),
  useMyLook: () =>
    jest.requireActual<typeof import('../lib/look-store')>('../lib/look-store').useMyLook(),
}))
jest.mock('../hooks/use-circle-fire', () => ({
  useLocalDay: () => '2026-12-21',
  useCircleFire: () => ({ lighting: false }),
  useCircleTonight: () => ({
    data: {
      circleId: 'c1',
      streak: 3,
      members: [
        { userId: 'u1', displayName: 'Ruth', lit: true, litAt: null, nudged: false },
        { userId: 'u2', displayName: 'Boaz', lit: false, litAt: null, nudged: false },
      ],
      prayer: {
        id: 'p1',
        authorName: 'Boaz',
        body: 'For the harvest.',
        prayedCount: 1,
        newCount: 1,
        prayerUserIds: ['u2'],
      },
      praise: null,
    },
  }),
}))
jest.mock('../hooks/use-circle-wall', () => ({
  useCircleWall: () => ({ data: null, isPending: false }),
  useWallWrites: () => ({ posting: false }),
}))
jest.mock('../hooks/queries', () => ({
  useSharedStreak: () => ({ data: null }), // a server without the shared streak
  qk: { seeds: ['seeds'] },
  useMyCircle: () => ({ data: { id: 'c1' } }),
  useCircleStudy: () => ({ data: undefined, isPending: false, isError: false }),
  useMembers: () => ({ data: [{}] }),
  usePrefs: () => ({ data: undefined }),
  useSeedBalance: () => ({ data: 0 }),
  useStreakHistory: () => ({ data: { completedAt: [], frozen: [] } }),
}))

const TABS = [
  [
    'Today',
    Today,
    'light',
    ['menu', 'closet', 'sheep-main', 'path-card', 'heart-strip', 'goals-header'],
    'goal-love',
  ],
  ['Quests', Quests, 'light', ['chip', 'sheep-main', 'seg', 'hero'], 'card-read-luke-2'],
  ['Circle', Circle, 'light', ['chip', 'sheep-main', 'fire-card', 'members-row'], 'card-prayer'],
  ['Study', Study, 'dark', ['chips', 'sheep-main', 'open-profile', 'seg'], 'continue-card'],
] as const

const size = (width: number, height: number) => (mockSize = { width, height, fontScale: 1 })

beforeEach(() => {
  size(393, 852)
  setMyLook(DEFAULT_LOOK)
  applyServerReading(emptyBase())
  mockSetOptions.mockClear()
  mockFocused = true
})
afterEach(() => {
  clearWelcome()
  jest.restoreAllMocks()
})

describe.each(TABS)('%s', (_name, Tab, bar, still, inBody) => {
  it('keeps the still part out of the scroll view', async () => {
    await render(<Tab />)
    const scroll = screen.getByTestId('tab-scroll')
    for (const id of still) {
      expect(screen.getByTestId(id)).toBeTruthy()
      expect(within(scroll).queryByTestId(id)).toBeNull()
    }
    expect(within(scroll).getByTestId(inBody)).toBeTruthy()
  })

  it('fills the screen with short content and ends a little above the tab bar', async () => {
    await render(<Tab />)
    const content = StyleSheet.flatten(screen.getByTestId('tab-scroll').props.contentContainerStyle)
    expect(content).toMatchObject({ flexGrow: 1, paddingBottom: 24 })
    expect(content).not.toHaveProperty('height')
    expect(content).not.toHaveProperty('minHeight')
  })

  it('sets the phone’s clock on the stack screen, and puts it back when you leave', async () => {
    const { rerender } = await render(<Tab />)
    expect(mockSetOptions).toHaveBeenLastCalledWith({ statusBarStyle: bar })
    mockFocused = false
    await rerender(<Tab />)
    expect(mockSetOptions).toHaveBeenLastCalledWith({ statusBarStyle: 'dark' })
  })
})

describe('a short phone', () => {
  // the bottom inset is mocked at 34: taller than any 667 pt phone has, so the hardest case
  const u = 375 / 299
  const headerHeight = () =>
    StyleSheet.flatten(screen.getByTestId('tab-header').props.style).height as number

  it('takes the room from Today’s sky, never from a tall phone', async () => {
    size(393, 852)
    const { unmount } = await render(<Today />)
    expect(headerHeight()).toBeCloseTo(236 * (393 / 299), 3)
    await unmount()
    size(375, 667)
    await render(<Today />)
    const left = 667 - (57 * u + 34) - headerHeight() - 172 * u
    expect(left).toBeGreaterThanOrEqual(150)
  })

  it.each([
    [375, 667],
    [393, 852],
  ])('puts the closet level with the menu, below the clock, at %dx%d', async (width, height) => {
    size(width, height)
    await render(<Today />)
    const box = (id: string) => StyleSheet.flatten(screen.getByTestId(id).props.style)
    const top = box('closet').top as number
    const middle = (box('menu').top as number) + (17 / 2) * (width / 299)
    expect(top).toBeGreaterThanOrEqual(59)
    expect(Math.abs(top + 20 - middle)).toBeLessThan(6)
  })

  it('keeps the welcome bubble off the sheep', async () => {
    size(375, 667)
    setWelcome('Ruth')
    await render(<Today />)
    const sheep = StyleSheet.flatten(screen.getByTestId('sheep-main').props.style)
    // three lines of bubble (68 reference px) fit between the top of the screen and the sheep
    expect(sheep.top as number).toBeGreaterThan(68 * u)
    expect((sheep.top as number) + (sheep.height as number)).toBeLessThan(headerHeight())
  })
})

describe('segments', () => {
  it('each comes back where it was left', async () => {
    const scrollTo = jest.spyOn(
      ScrollView.prototype as unknown as { scrollTo: (to: object) => void },
      'scrollTo',
    )
    await render(<Quests />)
    const at = (y: number) =>
      fireEvent.scroll(screen.getByTestId('tab-scroll'), {
        nativeEvent: { contentOffset: { x: 0, y } },
      })
    await at(120)
    await fireEvent.press(screen.getByTestId('seg-1'))
    expect(scrollTo).toHaveBeenLastCalledWith({ y: 0, animated: false })
    await at(30)
    await fireEvent.press(screen.getByTestId('seg-0'))
    expect(scrollTo).toHaveBeenLastCalledWith({ y: 120, animated: false })
  })
})

describe('avatars', () => {
  const pfps = async (tab: ReactElement) => {
    riveViews.length = 0
    vmValues['enum:hat'] = 'untouched'
    await render(tab)
    return screen.getAllByTestId('sheep-pfp')
  }
  const ring = (id: 'iris' | 'sun') => ({ backgroundColor: ringColor(id) })

  it('Circle shows your saved look, and plain Woolly for a friend without one', async () => {
    setMyLook({ ...DEFAULT_LOOK, name: 'Clover', ring: 'iris' })
    const [me, friend] = await pfps(<Circle />)
    expect(me).toHaveStyle(ring('iris'))
    expect(me.props.accessibilityLabel).toBe('Clover, a sheep')
    expect(friend).toHaveStyle(ring('sun'))
    expect(friend.props.accessibilityLabel).toBe('Woolly, a sheep')
  })

  it('the path’s marker and Study’s button show it, and follow a change at once', async () => {
    setMyLook({ ...DEFAULT_LOOK, name: 'Clover' })
    await pfps(
      <>
        <PathCard step={0} message="" doneCount={0} total={3} />
        <StudyHeader streak={1} seeds={1} onProfile={() => undefined} />
      </>,
    )
    const names = () =>
      ['marker', 'open-profile'].map(
        (id) =>
          within(screen.getByTestId(id)).getByTestId('sheep-pfp').props
            .accessibilityLabel as string,
      )
    expect(names()).toEqual(['Clover, a sheep', 'Clover, a sheep'])
    await act(async () => setMyLook({ ...DEFAULT_LOOK, name: 'Hazel' }))
    expect(names()).toEqual(['Hazel, a sheep', 'Hazel, a sheep'])
  })
})

describe('whose sheep is in the header', () => {
  const custom = { ...DEFAULT_LOOK, hat: 'crown', wool: 'sky', lashes: true } as const
  const headers = [
    ['Quests', <QuestsHeader key="q" mood="happy" subtitle="" />],
    ['Study', <StudySheep key="s" mood="happy" />],
  ] as const

  it.each(headers)('%s always shows plain Woolly', async (_n, header) => {
    setMyLook(custom)
    vmValues['enum:hat'] = 'untouched'
    await render(header)
    expect(vmValues).toMatchObject({
      'enum:hat': 'none',
      'boolean:lashes': false,
      'number:mood': 1,
    })
  })

  it('Today shows the player’s own', async () => {
    setMyLook(custom)
    vmValues['enum:hat'] = 'untouched'
    await render(<Today />)
    expect(vmValues).toMatchObject({ 'enum:hat': 'crown', 'boolean:lashes': true })
  })
})
