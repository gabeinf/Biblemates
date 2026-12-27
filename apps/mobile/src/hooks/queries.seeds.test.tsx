import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react-native'
import type { ReactNode } from 'react'

const mockToday = jest.fn<() => Promise<number>>()
jest.mock('./use-paywall', () => ({ useShowPaywallAfterFirstReading: () => async () => {} }))
jest.mock('./use-auth-context', () => ({ useAuthContext: () => ({}), useUserId: () => 'u1' }))
jest.mock('../services/study', () => ({ markDayComplete: async () => {} }))
jest.mock('../services/reflections', () => ({ createReflection: async () => {} }))
jest.mock('../services/rewards', () => ({ getMixedToday: () => mockToday() }))
jest.mock('../lib/supabase', () => ({ supabase: {} }))
jest.mock('../services/notifications', () => ({}))

import { useCreateReflection, useMarkDayComplete, useMixedToday } from './queries'

const setup = async <T,>(use: () => T) => {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  )
  const { result } = await renderHook(() => ({ s: useMixedToday(true), w: use() }), { wrapper })
  await waitFor(() => expect(result.current.s.data).toBe(1))
  mockToday.mockResolvedValue(2)
  return result
}

beforeEach(() => {
  mockToday.mockReset()
  mockToday.mockResolvedValue(1)
})

describe('the seeds of today', () => {
  it('are asked for again after a day is marked complete', async () => {
    const result = await setup(() => useMarkDayComplete('cs1'))
    await act(async () => result.current.w.mutate(1))
    await waitFor(() => expect(result.current.s.data).toBe(2))
  })

  it('and after a reflection is created', async () => {
    const result = await setup(() => useCreateReflection())
    await act(async () =>
      result.current.w.mutate({ circleId: 'c', body: 'hi', visibility: 'circle' }),
    )
    await waitFor(() => expect(result.current.s.data).toBe(2))
  })
})
