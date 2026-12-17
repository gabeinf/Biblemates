// A user with no circle must only be offered circle-setup, never seeds/streak (the router falls back to unguarded routes).
import { describe, expect, it, jest } from '@jest/globals'
import { render } from '@testing-library/react-native'
import type { ReactNode } from 'react'
import MainLayout from '../app/(main)/_layout'

let mockHasCircle = false
const mockScreens: string[] = []

jest.mock('expo-router', () => {
  function Stack({ children }: { children: ReactNode }) {
    return children
  }
  Stack.Screen = function Screen({ name }: { name: string }) {
    mockScreens.push(name)
    return null
  }
  Stack.Protected = function Protected({ guard, children }: { guard: boolean; children: ReactNode }) {
    return guard ? children : null
  }
  return { Stack, useRouter: () => ({}) }
})
jest.mock('../lib/splash', () => ({ markAppReady: jest.fn() }))
jest.mock('../lib/celebrations', () => ({ showCelebration: jest.fn() }))
jest.mock('../lib/online', () => ({ useOnlineProbe: jest.fn() }))
jest.mock('../hooks/use-auth-context', () => ({ useAuthContext: () => ({ userId: 'u1' }) }))
jest.mock('../hooks/use-notification-routing', () => ({ useNotificationRouting: jest.fn() }))
jest.mock('../services/notifications', () => ({ registerForPush: () => Promise.resolve() }))
jest.mock('../components/OfflineNotice', () => ({ OfflineNotice: () => null }))
jest.mock('../hooks/queries', () => ({
  prefetchLaunchData: () => Promise.resolve(),
  useCircleRealtime: jest.fn(),
  useMyCircle: () => ({ isPending: false, isError: false, data: mockHasCircle ? { id: 'c1' } : null }),
}))
jest.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({}) }))

describe('(main) layout guard', () => {
  it('offers only circle-setup without a circle', async () => {
    mockHasCircle = false
    mockScreens.length = 0
    await render(<MainLayout />)
    expect(mockScreens).toEqual(['circle-setup'])
  })

  it('guards seeds and streak behind a circle', async () => {
    mockHasCircle = true
    mockScreens.length = 0
    await render(<MainLayout />)
    expect(mockScreens).toEqual(expect.arrayContaining(['(tabs)', 'seeds', 'streak']))
    expect(mockScreens).not.toContain('circle-setup')
  })
})
