import { beforeEach, describe, expect, it, jest } from '@jest/globals'

const mockRpc =
  jest.fn<(fn: string) => Promise<{ data: unknown; error: { message: string } | null }>>()
jest.mock('../lib/supabase', () => ({ supabase: { rpc: (fn: string) => mockRpc(fn) } }))

import { getStreak, useStreakFreeze } from './streak'

beforeEach(() => {
  jest.clearAllMocks()
})

describe('streak service', () => {
  it('reads the server streak, defaulting to 0', async () => {
    mockRpc.mockResolvedValueOnce({ data: 4, error: null })
    await expect(getStreak()).resolves.toBe(4)
    expect(mockRpc).toHaveBeenCalledWith('current_streak')
    mockRpc.mockResolvedValueOnce({ data: null, error: null })
    await expect(getStreak()).resolves.toBe(0)
  })

  it('spends the freeze and reports whether it was applied', async () => {
    mockRpc.mockResolvedValueOnce({ data: true, error: null })
    await expect(useStreakFreeze()).resolves.toBe(true)
    expect(mockRpc).toHaveBeenCalledWith('use_streak_freeze')
    mockRpc.mockResolvedValueOnce({ data: false, error: null })
    await expect(useStreakFreeze()).resolves.toBe(false)
  })

  it('throws the server error', async () => {
    mockRpc.mockResolvedValueOnce({ data: null, error: { message: 'not allowed' } })
    await expect(useStreakFreeze()).rejects.toThrow('not allowed')
  })
})
