import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react-native'
import type { ReactNode } from 'react'
import { currentStreak } from '../lib/streak'
import { todayIso } from '../lib/study-day'

const mockServer = jest.fn<() => Promise<number>>()
jest.mock('./use-paywall', () => ({ useShowPaywallAfterFirstReading: () => async () => {} }))
jest.mock('./use-auth-context', () => ({ useAuthContext: () => ({ userId: 'u1' }), useUserId: () => 'u1' }))
jest.mock('../lib/supabase', () => ({ supabase: {} }))
const mockShared = jest.fn<() => Promise<unknown>>()
jest.mock('../services/streak', () => ({
  getStreak: () => mockServer(),
  openStreak: () => mockShared(),
}))
jest.mock('../services/study', () => ({}))
jest.mock('../services/reflections', () => ({}))
jest.mock('../services/seeds', () => ({}))
jest.mock('../services/notifications', () => ({}))

import { useStreak } from './queries'

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    {children}
  </QueryClientProvider>
)
const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString()
const done = [daysAgo(0), daysAgo(1), daysAgo(2)]

beforeEach(() => {
  jest.clearAllMocks()
  mockShared.mockResolvedValue(null) // a server without the shared streak
})

describe('useStreak', () => {
  it('is the circle’s, and unknown until the server has said it: never my own number', async () => {
    mockShared.mockResolvedValue({ n: 12, people: [], seen: {} })
    const { result } = await renderHook(() => useStreak(done), { wrapper })
    expect(result.current).toBeUndefined()
    await waitFor(() => expect(result.current).toBe(12))
    expect(mockServer).not.toHaveBeenCalled()
  })

  it('uses the server value once loaded', async () => {
    mockServer.mockResolvedValue(9)
    const { result } = await renderHook(() => useStreak(done), { wrapper })
    await waitFor(() => expect(result.current).toBe(9))
  })

  it('falls back to the device calculation while loading and when the server fails', async () => {
    mockServer.mockRejectedValue(new Error('offline'))
    const { result } = await renderHook(() => useStreak(done), { wrapper })
    await waitFor(() => expect(mockServer).toHaveBeenCalled())
    expect(result.current).toBe(currentStreak(done, todayIso()))
    await new Promise((r) => setTimeout(r, 0)) // let the rejection settle
    expect(result.current).toBe(3)
  })
})
