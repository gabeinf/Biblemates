// Routing guards for (main): what a circle-less user may reach, and where blocked routes redirect.
import type { ReactElement, ReactNode } from 'react'
import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { render } from '@testing-library/react-native'
import MainLayout from '../app/(main)/_layout'

type Group = { guard: boolean; redirectTo?: string; names: string[] }
let mockHasCircle = false
let mockGate: 'checking' | 'allow' | 'trial' = 'allow'
const mockReplace = jest.fn()
const mockTail = jest.fn()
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
  return { Stack, useRouter: () => ({ replace: mockReplace }) }
})
jest.mock('../hooks/use-entitlement', () => ({ useEntitlementGate: () => mockGate }))
jest.mock('../lib/onboarding-tail', () => ({ setOnboardingTail: (v: boolean) => mockTail(v) }))
const mockReady = jest.fn()
jest.mock('../lib/splash', () => ({ markAppReady: () => mockReady() }))
jest.mock('../lib/celebrations', () => ({ showCelebration: jest.fn() }))
jest.mock('../lib/online', () => ({ useOnlineProbe: jest.fn() }))
jest.mock('../hooks/use-quests', () => ({ useQuestSync: jest.fn() }))
jest.mock('../hooks/use-my-look', () => ({ useLookSync: jest.fn() }))
jest.mock('../hooks/use-today-sync', () => ({ useTodaySync: jest.fn() }))
jest.mock('../hooks/use-reading-sync', () => ({ useReadingSync: jest.fn() }))
jest.mock('../hooks/use-session-sync', () => ({ useSessionSync: jest.fn() }))
jest.mock('../hooks/use-auth-context', () => ({ useAuthContext: () => ({ userId: 'u1' }) }))
jest.mock('../hooks/use-notification-routing', () => ({ useNotificationRouting: jest.fn() }))
const mockRegister = jest.fn((_u: string) => Promise.resolve())
const mockSyncTz = jest.fn((_u: string) => Promise.resolve())
const mockAutoLight = jest.fn()
jest.mock('../services/notifications', () => ({
  registerForPush: (u: string) => mockRegister(u),
  syncTimezone: (u: string) => mockSyncTz(u),
}))
jest.mock('../hooks/use-circle-fire', () => ({
  useAutoLightFire: (u: string | null, enabled: boolean) => mockAutoLight(u, enabled),
}))
jest.mock('../hooks/use-push-priming', () => ({
  usePushPriming: () => ({ asking: false, answer: jest.fn() }),
}))
jest.mock('../components/PushPrimingSheet', () => ({ PushPrimingSheet: () => null }))
jest.mock('../components/OfflineNotice', () => ({ OfflineNotice: () => null }))
jest.mock('../hooks/queries', () => ({
  prefetchLaunchData: () => Promise.resolve(),
  useCircleRealtime: jest.fn(),
  useMyCircle: () => ({
    isPending: false,
    isError: false,
    data: mockHasCircle ? { id: 'c1' } : null,
  }),
}))
jest.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({}) }))

const withCircle = (g: Group[]) => g.find((x) => x.names.includes('bible'))!
const setup = (g: Group[]) => g.find((x) => x.names.includes('circle-setup'))!

describe('(main) layout guards', () => {
  beforeEach(() => {
    mockGroups = []
    mockLoose = []
    mockGate = 'allow'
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

  it.each([true, false])(
    'keeps circle-only screens behind the circle guard (circle: %s)',
    async (has) => {
      mockHasCircle = has
      await render(<MainLayout />)
      const g = withCircle(mockGroups)
      expect(g.guard).toBe(has)
      expect(g.names).toEqual(expect.arrayContaining(['bible', 'reflect', 'prayer', 'guided']))
      expect(g.names).not.toContain('profile')
      // A player who signed up alone still gets the tabs and the guided sessions.
      expect(g.names).not.toContain('(tabs)')
      for (const n of ['session', 'reader', 'seeds', 'streak', 'paywall', 'season-event'])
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
    expect(mockLoose).toEqual(['(tabs)', 'session', 'reader', 'seeds', 'streak', 'paywall', 'season-event', 'profile', 'sheep-creator', 'edit-profile'])
  })

  describe('the trial gate', () => {
    it('an entitled player (a trial or a purchase) reaches the app', async () => {
      mockGate = 'allow'
      await render(<MainLayout />)
      expect(mockGroups.length).toBeGreaterThan(0)
      expect(mockReplace).not.toHaveBeenCalled()
      expect(mockReady).toHaveBeenCalled()
    })

    it('a signed-in player without an entitlement is sent to the trial (step 14), and the app does not render', async () => {
      mockGate = 'trial'
      await render(<MainLayout />)
      expect(mockTail).toHaveBeenCalledWith(true) // the onboarding screens must stay reachable while signed in
      expect(mockReplace).toHaveBeenCalledWith('/onboarding/14')
      expect(mockGroups).toEqual([])
      expect(mockLoose).toEqual([])
    })

    it('waits for the store before showing anything, and keeps the splash up', async () => {
      mockGate = 'checking'
      await render(<MainLayout />)
      expect(mockReplace).not.toHaveBeenCalled()
      expect(mockGroups).toEqual([])
      expect(mockReady).not.toHaveBeenCalled()
    })
  })
})
