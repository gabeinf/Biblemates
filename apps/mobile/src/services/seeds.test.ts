import { beforeEach, describe, expect, it, jest } from '@jest/globals'

type Res = { data: unknown; error: { message: string } | null }
const mockRpc = jest.fn<(fn: string, args: unknown) => Promise<Res>>()
const mockLimit = jest.fn<() => Promise<Res>>()
const mockMaybeSingle = jest.fn<() => Promise<Res>>()
jest.mock('../lib/supabase', () => ({
  supabase: {
    rpc: (fn: string, args: unknown) => mockRpc(fn, args),
    from: () => ({ select: () => ({ maybeSingle: () => mockMaybeSingle(), order: () => ({ limit: () => mockLimit() }) }) }),
  },
}))

import { buyStreakFreeze, getBankedFreezes, getSeedHistory } from './seeds'

beforeEach(() => {
  jest.clearAllMocks()
})

describe('seeds service', () => {
  it('redeems a streak freeze and returns the new balance', async () => {
    mockRpc.mockResolvedValueOnce({ data: 20, error: null })
    await expect(buyStreakFreeze()).resolves.toBe(20)
    expect(mockRpc).toHaveBeenCalledWith('redeem', { p_item: 'streak_freeze' })
  })

  it.each(['insufficient seeds', 'bank full'])('surfaces the server error: %s', async (message) => {
    mockRpc.mockResolvedValueOnce({ data: null, error: { message } })
    await expect(buyStreakFreeze()).rejects.toThrow(message)
  })

  it('reads the banked freezes, 0 when there is no row', async () => {
    mockMaybeSingle.mockResolvedValueOnce({ data: { banked: 2 }, error: null })
    await expect(getBankedFreezes()).resolves.toBe(2)
    mockMaybeSingle.mockResolvedValueOnce({ data: null, error: null })
    await expect(getBankedFreezes()).resolves.toBe(0)
  })

  it('reads the ledger history, empty when there are no rows, and surfaces errors', async () => {
    const row = { amount: 10, reason: 'day', ref: 'r', created_at: '2026-12-10T09:00:00Z' }
    mockLimit.mockResolvedValueOnce({ data: [row], error: null })
    await expect(getSeedHistory()).resolves.toEqual([row])
    mockLimit.mockResolvedValueOnce({ data: null, error: null })
    await expect(getSeedHistory()).resolves.toEqual([])
    mockLimit.mockResolvedValueOnce({ data: null, error: { message: 'boom' } })
    await expect(getSeedHistory()).rejects.toThrow('boom')
  })
})
