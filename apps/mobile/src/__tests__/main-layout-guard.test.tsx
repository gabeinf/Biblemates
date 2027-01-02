// Routing guards for (main): what a circle-less user may reach, and where blocked routes redirect.
import type { ReactElement, ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { addReading, bindMinutes, sendMinutes } from '../lib/reading-minutes'
import MainLayout, { LAUNCH_CAP_MS } from '../app/(main)/_layout'

type Group = { guard: boolean; redirectTo?: string; names: string[] }
let mockHasCircle = false
/** Null: a server without the shared streak. */
let mockShared: unknown = null
/** What the hooks answer on top of a loaded circle: the launch tests change it. */
type Q = { data?: unknown; isError?: boolean }
let mockCircle: Q | null = null
let mockStudy: Q = {}
let mockPlans = 'known'
let mockOnline = true
const mockRefetch = jest.fn()
const mockWarm = jest.fn()
const mockReplace = jest.fn()
const mockRouter = { replace: (to: unknown) => mockReplace(to) }
let mockAt = { pathname: '/today', params: {} }
let mockPro = { open: true, store: 'answered', known: null }
jest.mock('../lib/pro', () => ({ usePro: () => mockPro }))
jest.mock('../components/ProGate', () => {
  const { Text } = jest.requireActual<typeof import('react-native')>('react-native')
  const { createElement } = jest.requireActual<typeof import('react')>('react')
  return { ProGate: () => createElement(Text, null, 'the page before the app') }
})
let mockGroups: Group[] = []
let mockLoose: string[] = []

type ScreenProps = { name: string }
type ProtectedProps = { guard: boolean; redirectTo?: string; children: ReactNode }

jest.mock('expo-router', () => {
  const { Children, isValidElement } = jest.requireActual<typeof import('react')>('react')
  function Protected(_: ProtectedProps) {
    return null
  }
  function Screen(_: ScreenProps) {
    return null
  }
  // Read the declared tree instead of rendering it, so the test sees each guard and redirect.
  function Stack({ children }: { children: ReactNode }) {
    Children.forEach(children, (child) => {
      if (!isValidElement(child)) return
      if (child.type === Protected) {
        const p = (child as ReactElement<ProtectedProps>).props
        mockGroups.push({
          guard: p.guard,
          redirectTo: p.redirectTo,
          names: Children.toArray(p.children).map(
            (c) => (c as ReactElement<ScreenProps>).props.name,
          ),
        })
      } else {
        mockLoose.push((child as ReactElement<ScreenProps>).props.name)
      }
    })
    return null
  }
  Stack.Screen = Screen
  Stack.Protected = Protected
  return {
    Stack,
    useRouter: () => mockRouter,
    usePathname: () => mockAt.pathname,
    useGlobalSearchParams: () => mockAt.params,
  }
})
const mockReady = jest.fn()
jest.mock('../lib/splash', () => ({ markAppReady: () => mockReady() }))
jest.mock('../lib/celebrations', () => ({ showCelebration: jest.fn() }))
jest.mock('../lib/online', () => ({
  checkOnline: async () => mockOnline,
  useOnlineProbe: jest.fn(),
  useIsOnline: () => mockOnline,
}))
jest.mock('../hooks/use-reading-state', () => ({ useReadingStatus: () => mockPlans }))
jest.mock('../hooks/use-warm-tabs', () => ({
  useWarmTabs: (...a: unknown[]) => mockWarm(...a),
}))
jest.mock('../components/TabError', () => {
  const { Text } = jest.requireActual<typeof import('react-native')>('react-native')
  const { createElement } = jest.requireActual<typeof import('react')>('react')
  return {
    TabError: ({ onRetry }: { onRetry: () => void }) =>
      createElement(Text, { onPress: onRetry }, 'Try again'),
  }
})
jest.mock('../hooks/use-circle-quest', () => ({ useCircleQuest: jest.fn() }))
jest.mock('../hooks/use-quests', () => ({ useQuestSync: jest.fn() }))
jest.mock('../hooks/use-my-look', () => ({ useLookSync: jest.fn() }))
jest.mock('../hooks/use-today-sync', () => ({ useTodaySync: jest.fn() }))
jest.mock('../hooks/use-reading-sync', () => ({ useReadingSync: jest.fn() }))
jest.mock('../hooks/use-session-sync', () => ({ useSessionSync: jest.fn() }))
jest.mock('../hooks/use-journal-sync', () => ({ useJournalSync: jest.fn() }))
jest.mock('../hooks/use-study-day', () => ({ useStudyDay: jest.fn() }))
jest.mock('../hooks/use-rewards', () => ({ useRewardsSync: jest.fn() }))
jest.mock('../hooks/use-reading-minutes', () => ({ useReadingMinutes: jest.fn() }))
jest.mock('../hooks/use-season', () => ({ useSeasonSync: jest.fn() }))
jest.mock('../hooks/use-auth-context', () => ({ useAuthContext: () => ({ userId: 'u1' }) }))
jest.mock('../hooks/use-notification-routing', () => ({ useNotificationRouting: jest.fn() }))
const mockRegister = jest.fn((_u: string) => Promise.resolve())
const mockSyncTz = jest.fn((_u: string) => Promise.resolve())
const mockAutoLight = jest.fn()
const mockEarly = jest.fn()
jest.mock('../services/notifications', () => ({
  registerForPush: (u: string) => mockRegister(u),
  syncTimezone: (u: string) => mockSyncTz(u),
}))
jest.mock('../hooks/use-circle-fire', () => ({
  useAutoLightFire: (u: string | null, enabled: boolean) => mockAutoLight(u, enabled),
  useTonightEarly: (u: string | null, off: boolean) => mockEarly(u, off),
}))
const mockMoments = jest.fn((_u: string | null, _on: boolean) => ({
  onMilestone: jest.fn(),
  clear: true,
}))
jest.mock('../hooks/use-moments', () => ({
  useMoments: (u: string | null, on: boolean) => mockMoments(u, on),
}))
jest.mock('../hooks/use-push-priming', () => ({
  usePushPriming: () => ({ asking: false, answer: jest.fn() }),
}))
jest.mock('../components/circle/CircleNews', () => ({ CircleNews: () => null }))
jest.mock('../components/PushPrimingSheet', () => ({ PushPrimingSheet: () => null }))
jest.mock('../components/OfflineNotice', () => ({ OfflineNotice: () => null }))
jest.mock('../hooks/queries', () => ({
  useCircleRealtime: jest.fn(),
  useCircleChanges: jest.fn(),
  useSharedStreak: () => ({ data: mockShared }),
  useCircleStudy: () => mockStudy,
  useMyCircle: () => ({
    isError: false,
    refetch: mockRefetch,
    ...(mockCircle ?? { data: mockHasCircle ? { id: 'c1' } : null }),
  }),
}))

const withCircle = (g: Group[]) => g.find((x) => x.names.includes('celebrate'))!
const setup = (g: Group[]) => g.find((x) => x.names.includes('circle-setup'))!

describe('reading time', () => {
  it('goes on after a touch anywhere: the reader itself need not say so', async () => {
    bindMinutes('u1')
    const sent: number[] = []
    const send = async (_: string, spans: unknown[]) => sent.push(spans.length)
    await render(<MainLayout />)
    addReading(Date.now() - 30_000)
    await sendMinutes(send)
    expect(sent).toEqual([])
    await fireEvent(screen.root!, 'touchStart')
    addReading(Date.now() - 30_000)
    await sendMinutes(send)
    expect(sent).toEqual([1])
    bindMinutes(null)
  })
})

describe('(main) layout guards', () => {
  beforeEach(() => {
    mockGroups = []
    mockLoose = []
    mockCircle = null
    mockStudy = { data: null }
    mockPlans = 'known'
    mockOnline = true
    mockPro = { open: true, store: 'answered', known: null }
    mockAt = { pathname: '/today', params: {} }
    jest.clearAllMocks()
  })

  it.each([true, false])(
    'registers push and syncs the time zone for every signed-in user; the fire auto-lights only with a circle (circle: %s)',
    async (has) => {
      mockHasCircle = has
      await render(<MainLayout />)
      expect(mockRegister).toHaveBeenCalledWith('u1')
      expect(mockSyncTz).toHaveBeenCalledWith('u1')
      expect(mockAutoLight).toHaveBeenLastCalledWith('u1', has)
    },
  )

  it('leaves the fire to studying once the streak is shared', async () => {
    mockHasCircle = true
    mockShared = { n: 3 }
    await render(<MainLayout />)
    mockShared = null
    expect(mockAutoLight).toHaveBeenLastCalledWith('u1', false)
  })

  it.each([true, false])(
    'keeps circle-only screens behind the circle guard (circle: %s)',
    async (has) => {
      mockHasCircle = has
      await render(<MainLayout />)
      const g = withCircle(mockGroups)
      expect(g.guard).toBe(has)
      expect(g.names).toEqual(['celebrate'])
      expect(g.names).not.toContain('profile')
      // A player who signed up alone still gets the tabs and the guided sessions.
      expect(g.names).not.toContain('(tabs)')
      for (const n of ['session', 'reader', 'streak', 'together', 'chat', 'chat-history'])
        expect(g.names).not.toContain(n)
    },
  )

  it('sends a circle-less user to circle-setup, and a circle member to Today', async () => {
    mockHasCircle = false
    await render(<MainLayout />)
    expect(withCircle(mockGroups).redirectTo).toBe('/circle-setup')
    expect(setup(mockGroups)).toMatchObject({ guard: true, redirectTo: '/today' })
  })

  it('lets a circle-less user reach the tabs, the guided sessions and account settings', async () => {
    mockHasCircle = false
    await render(<MainLayout />)
    expect(mockLoose).toEqual([
      '(tabs)',
      'session',
      'reader',
      'notes',
      'streak',
      'together',
      'chat',
      'chat-history',
      'profile',
      'sheep-creator',
    ])
  })

  describe('the launch', () => {
    beforeEach(() => {
      jest.useFakeTimers()
      mockHasCircle = true
    })
    afterEach(() => {
      jest.useRealTimers()
    })
    const cap = () => act(async () => void jest.advanceTimersByTime(LAUNCH_CAP_MS + 10))
    const open = () => mockLoose.includes('(tabs)')

    it.each([
      ['the circle', () => (mockCircle = { data: undefined })],
      ['the study', () => (mockStudy = { data: undefined })],
      ['the plans', () => (mockPlans = 'waiting')],
    ])('keeps the splash up while %s is not known, but not past the cap', async (_n, wait) => {
      wait()
      await render(<MainLayout />)
      expect(open()).toBe(false)
      expect(mockReady).not.toHaveBeenCalled()
      await cap()
      expect(open()).toBe(true) // slow, not offline: the tabs draw their own placeholders
      expect(mockReady).toHaveBeenCalled()
    })

    it('asks for tonight’s fire at once, before the circle is known, and not for someone without one', async () => {
      mockCircle = { data: undefined }
      await render(<MainLayout />)
      expect(mockEarly).toHaveBeenLastCalledWith('u1', false)
      mockCircle = { data: null }
      await render(<MainLayout />)
      expect(mockEarly).toHaveBeenLastCalledWith('u1', true)
    })

    it('does not take "not known yet" for "no circle": a deep link waits on Today, not on the setup', async () => {
      mockCircle = { data: undefined }
      await render(<MainLayout />)
      await cap()
      expect(withCircle(mockGroups)).toMatchObject({ guard: false, redirectTo: '/today' })
      expect(setup(mockGroups).guard).toBe(false)
    })

    it('opens at once when everything is saved on the device, and warms the other tabs only then', async () => {
      await render(<MainLayout />)
      expect(open()).toBe(true)
      expect(mockWarm.mock.calls[0]).toEqual([false, 'u1', 'c1'])
      expect(mockMoments.mock.calls[0]).toEqual(['u1', false]) // nothing is shown over the splash
      expect(mockMoments).toHaveBeenLastCalledWith('u1', true)
      expect(mockWarm).toHaveBeenLastCalledWith(true, 'u1', 'c1')
    })

    it.each([
      ['offline', () => (mockOnline = false)],
      ['refused', () => (mockCircle = { data: undefined, isError: true })],
    ])(
      'with nothing saved and %s, says so after the cap, and opens once it is back',
      async (_n, cut) => {
        mockCircle = { data: undefined }
        cut()
        const view = await render(<MainLayout />)
        expect(screen.queryByText('Try again')).toBeNull()
        await cap()
        expect(mockReady).toHaveBeenCalled() // the splash leaves for the message, never for a blank screen
        expect(open()).toBe(false)
        await fireEvent.press(screen.getByText('Try again'))
        expect(mockRefetch).toHaveBeenCalled()
        mockOnline = true
        mockCircle = null
        await view.rerender(<MainLayout />)
        expect(open()).toBe(true)
        expect(screen.queryByText('Try again')).toBeNull()
      },
    )

    it('never closes again: a refresh that fails, or going offline, leaves the tabs up', async () => {
      const view = await render(<MainLayout />)
      mockLoose = []
      mockOnline = false
      mockCircle = { data: { id: 'c1' }, isError: true }
      await view.rerender(<MainLayout />)
      expect(open()).toBe(true)
      expect(screen.queryByText('Try again')).toBeNull()
    })
  })

  describe('without a subscription', () => {
    const out = (store = 'answered') => (mockPro = { open: false, store, known: null })

    // #326: the layout was replaced before it had let the splash go, and the app hung on it.
    it.each(['asking', 'silent', 'answered'])(
      'the splash leaves for the page before the app, at once (store: %s)',
      async (store) => {
        out(store)
        await render(<MainLayout />)
        expect(mockReady).toHaveBeenCalled()
        expect(screen.getByText('the page before the app')).toBeTruthy()
        expect(mockReplace).not.toHaveBeenCalled()
      },
    )

    it('nothing of the app runs behind that page', async () => {
      out()
      await render(<MainLayout />)
      expect(mockLoose).toEqual([])
      expect(mockRegister).not.toHaveBeenCalled()
      expect(mockAutoLight).not.toHaveBeenCalled()
      expect(mockMoments).not.toHaveBeenCalled()
    })

    it('the app opens by itself once there is one', async () => {
      out()
      const view = await render(<MainLayout />)
      mockPro = { ...mockPro, open: true }
      await view.rerender(<MainLayout />)
      expect(screen.queryByText('the page before the app')).toBeNull()
      expect(mockLoose).toContain('(tabs)')
      expect(mockReplace).not.toHaveBeenCalled() // it opens where it was going to
    })

    it('ended and bought again: back to where they were', async () => {
      const view = await render(<MainLayout />)
      mockAt = { pathname: '/reader', params: { book: 'JHN', chapter: '3' } }
      await view.rerender(<MainLayout />)
      out()
      await view.rerender(<MainLayout />)
      expect(mockReplace).not.toHaveBeenCalled()
      mockPro = { ...mockPro, open: true }
      await view.rerender(<MainLayout />)
      expect(mockReplace.mock.calls).toEqual([
        [{ pathname: '/reader', params: { book: 'JHN', chapter: '3' } }],
      ])
    })
  })
})
