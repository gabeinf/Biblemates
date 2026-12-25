import { beforeEach, describe, expect, it, jest } from '@jest/globals'

type Rows = { data: unknown; error: { message: string; code?: string } | null }
const mockRpc =
  jest.fn<(fn: string, args?: unknown) => Promise<Rows>>()
const rows: Record<string, Rows> = {}
jest.mock('../lib/supabase', () => ({
  supabase: {
    rpc: (fn: string, args?: unknown) => mockRpc(...((args ? [fn, args] : [fn]) as [string])),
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

import { getStreak, getStreakHistory, giftRepair, openStreak } from './streak'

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

  it.each(['PGRST202', 'PGRST204', '42703', '42883'])(
    'has no shared streak before the migration (%s)',
    async (code) => {
      mockRpc.mockResolvedValueOnce({ data: null, error: { code, message: 'no function' } })
      await expect(openStreak({})).resolves.toBeNull()
    },
  )

  it('opens the shared streak, telling what this phone has shown', async () => {
    const s = { n: 3, people: [] }
    mockRpc.mockResolvedValueOnce({ data: s, error: null })
    await expect(openStreak({ roll: '2026-12-24' })).resolves.toEqual(s)
    expect(mockRpc).toHaveBeenCalledWith('streak_open', { p_seen: { roll: '2026-12-24' } })
  })

  it.each([
    ['an error', { data: null, error: { message: 'boom' } }, 'boom'],
    ['nonsense', { data: {}, error: null }, 'bad streak_open answer'],
  ])('throws on %s: the last known streak stays', async (_n, answer, why) => {
    mockRpc.mockResolvedValueOnce(answer)
    await expect(openStreak({})).rejects.toThrow(why)
  })

  it('uses a gifted repair, or says why not', async () => {
    mockRpc.mockResolvedValueOnce({ data: {}, error: null })
    await expect(giftRepair('2026-12-24')).resolves.toBeUndefined()
    expect(mockRpc).toHaveBeenCalledWith('repair_streak', { p_day: '2026-12-24' })
    mockRpc.mockResolvedValueOnce({ data: null, error: { message: 'already mended' } })
    await expect(giftRepair('2026-12-24')).rejects.toThrow('already mended')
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
