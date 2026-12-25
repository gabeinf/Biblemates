import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react-native'
import { bindRewards, getRewardState, setGiftsOn, type Bag } from '../lib/rewards'
import { qk } from './queries'
import { useGiftsProbe, useRewardsSync } from './use-rewards'

const mockBag = jest.fn<() => Promise<Bag | null>>()
const mockHas = jest.fn<() => Promise<boolean>>()
jest.mock('../services/rewards', () => ({
  fetchBag: () => mockBag(),
  hasGifts: () => mockHas(),
}))
jest.mock('../lib/supabase', () => ({ supabase: {} }))
jest.mock('../services/notifications', () => ({}))
jest.mock('./use-paywall', () => ({ useShowPaywallAfterFirstReading: () => jest.fn() }))
jest.mock('./use-auth-context', () => ({}))
jest.mock('expo-secure-store', () => ({ getItem: () => null, setItem: () => undefined }))

const BAG: Bag = { mixed: 4, farm: null, week: null }
const setup = (userId: string | null) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } })
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  )
  return { qc, hook: renderHook(() => useRewardsSync(userId), { wrapper }) }
}

beforeEach(() => {
  mockBag.mockReset()
  mockHas.mockReset()
  bindRewards(null)
  setGiftsOn(false)
})

describe('useRewardsSync', () => {
  it('turns the new rewards on when the server gives them, and hears again when something pays', async () => {
    mockBag.mockResolvedValue(BAG)
    const { qc, hook } = setup('u1')
    await hook
    await waitFor(() => expect(getRewardState()).toEqual({ on: true, known: true, bag: BAG }))
    mockBag.mockResolvedValue({ ...BAG, mixed: 5 })
    await qc.invalidateQueries({ queryKey: qk.seeds })
    await waitFor(() => expect(getRewardState().bag?.mixed).toBe(5))
  })

  it('keeps the old seeds while the migration is missing', async () => {
    mockBag.mockResolvedValue(null)
    await setup('u1').hook
    await waitFor(() => expect(mockBag).toHaveBeenCalled())
    expect(getRewardState()).toEqual({ on: false, known: true, bag: null })
  })

  it('changes nothing when the server cannot be reached', async () => {
    setGiftsOn(true)
    mockBag.mockRejectedValue(new Error('Network request failed'))
    await setup('u1').hook
    await waitFor(() => expect(mockBag).toHaveBeenCalled())
    expect(getRewardState().on).toBe(true)
  })
})

describe('useGiftsProbe', () => {
  it('knows before sign-up, and shrugs when offline', async () => {
    mockHas.mockResolvedValue(true)
    await renderHook(() => useGiftsProbe(true))
    await waitFor(() => expect(getRewardState().on).toBe(true))
    mockHas.mockRejectedValue(new Error('Network request failed'))
    await renderHook(() => useGiftsProbe(true))
    expect(getRewardState().on).toBe(true)
  })
})
