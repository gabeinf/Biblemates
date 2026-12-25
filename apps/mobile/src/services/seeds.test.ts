import { beforeEach, describe, expect, it, jest } from '@jest/globals'

type Res = { data: unknown; error: { message: string } | null }
const mockLimit = jest.fn<() => Promise<Res>>()
jest.mock('../lib/supabase', () => ({
  supabase: {
    from: () => ({ select: () => ({ order: () => ({ limit: () => mockLimit() }) }) }),
  },
}))

import { getSeedHistory } from './seeds'

beforeEach(() => {
  jest.clearAllMocks()
})

describe('seeds service', () => {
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
