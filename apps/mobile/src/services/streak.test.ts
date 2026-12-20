import { beforeEach, describe, expect, it, jest } from '@jest/globals'

const mockRpc =
  jest.fn<(fn: string) => Promise<{ data: unknown; error: { message: string } | null }>>()
type Rows = { data: unknown; error: { message: string } | null }
const rows: Record<string, Rows> = {}
jest.mock('../lib/supabase', () => ({
  supabase: {
    rpc: (fn: string) => mockRpc(fn),
    from: (table: string) => {
      const q = {
        select: () => q,
        eq: () => q,
        then: (ok: (v: Rows) => unknown) => Promise.resolve(rows[table]).then(ok),
      }
      return q
    },
  },
}))

import { getStreak, getStreakHistory, useStreakFreeze } from './streak'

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

  describe('history', () => {
    beforeEach(() => {
      rows.day_completions = { data: [{ completed_at: '2026-12-10T08:00:00Z' }], error: null }
      rows.streak_freezes = { data: [{ frozen_on: '2026-12-11' }], error: null }
      rows.reading_log = {
        data: [{ day: '2026-12-12' }, { day: '2026-12-12' }, { day: '2026-12-13' }],
        error: null,
      }
      rows.guided_session_completions = {
        data: [{ day: '2026-12-13' }, { day: '2026-12-14' }],
        error: null,
      }
    })

    it('counts a reading day or a finished guided session like a finished study day, once per day, at noon', async () => {
      await expect(getStreakHistory('u1')).resolves.toEqual({
        completedAt: [
          '2026-12-10T08:00:00Z',
          '2026-12-12T12:00:00',
          '2026-12-13T12:00:00',
          '2026-12-14T12:00:00',
        ],
        frozen: ['2026-12-11'],
      })
    })

    it('still answers when the server has no reading log yet', async () => {
      rows.reading_log = { data: null, error: { message: 'relation "reading_log" does not exist' } }
      rows.guided_session_completions = {
        data: null,
        error: { message: 'relation does not exist' },
      }
      await expect(getStreakHistory('u1')).resolves.toEqual({
        completedAt: ['2026-12-10T08:00:00Z'],
        frozen: ['2026-12-11'],
      })
    })

    it('throws when the study history itself fails', async () => {
      rows.day_completions = { data: null, error: { message: 'JWT expired' } }
      await expect(getStreakHistory('u1')).rejects.toThrow('JWT expired')
    })
  })
})
