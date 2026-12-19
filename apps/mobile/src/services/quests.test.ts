import { beforeEach, describe, expect, it, jest } from '@jest/globals'

type Res = { data: unknown; error: { message: string } | null }
const mockRpc = jest.fn<(fn: string, args: unknown) => Promise<Res>>()
jest.mock('../lib/supabase', () => ({ supabase: { rpc: (fn: string, args: unknown) => mockRpc(fn, args) } }))

import { claimQuestCrate, isPermanentClaimError } from './quests'

beforeEach(() => {
  jest.clearAllMocks()
})

describe('quests service', () => {
  it('claims a crate through the RPC and returns the seeds paid', async () => {
    mockRpc.mockResolvedValueOnce({ data: 20, error: null })
    await expect(claimQuestCrate('2026-12-18', 1, 4)).resolves.toBe(20)
    expect(mockRpc).toHaveBeenCalledWith('claim_quest_crate', { p_day: '2026-12-18', p_tier: 1, p_done: 4 })
  })

  it('returns 0 for a crate the server already paid', async () => {
    mockRpc.mockResolvedValueOnce({ data: 0, error: null })
    await expect(claimQuestCrate('2026-12-18', 0, 2)).resolves.toBe(0)
  })

  it('surfaces the server error', async () => {
    mockRpc.mockResolvedValueOnce({ data: null, error: { message: 'bad day' } })
    await expect(claimQuestCrate('2026-12-01', 0, 2)).rejects.toThrow('bad day')
  })

  it('treats server refusals as permanent and network errors as retryable', () => {
    for (const m of ['bad day', 'bad tier', 'crate not ready', 'not allowed']) expect(isPermanentClaimError(new Error(m))).toBe(true)
    expect(isPermanentClaimError(new Error('Network request failed'))).toBe(false)
    expect(isPermanentClaimError('bad day')).toBe(false)
  })
})
