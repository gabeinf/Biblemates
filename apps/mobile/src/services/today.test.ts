import { beforeEach, describe, expect, it, jest } from '@jest/globals'

type Res = { data: unknown; error: { message: string } | null }
const mockRpc = jest.fn<(fn: string, args: unknown) => Promise<Res>>()
const rows: Record<string, Res> = {}
jest.mock('../lib/supabase', () => ({
  supabase: {
    rpc: (fn: string, args: unknown) => mockRpc(fn, args),
    from: (table: string) => {
      const q = {
        select: () => q,
        eq: () => q,
        maybeSingle: () => Promise.resolve(rows[table]),
        then: (ok: (v: Res) => unknown) => Promise.resolve(rows[table]).then(ok),
      }
      return q
    },
  },
}))

import { completeDailyGoal, fetchTodayServer, isPermanentGoalError, saveHeartWeather } from './today'

beforeEach(() => {
  jest.clearAllMocks()
})

describe('today service', () => {
  it('completes a goal through the RPC and returns the seeds paid', async () => {
    mockRpc.mockResolvedValueOnce({ data: 5, error: null })
    await expect(completeDailyGoal('2026-12-19', 'read')).resolves.toBe(5)
    expect(mockRpc).toHaveBeenCalledWith('complete_daily_goal', { p_day: '2026-12-19', p_goal: 'read' })
  })
  it('returns 0 for a goal the server already paid', async () => {
    mockRpc.mockResolvedValueOnce({ data: 0, error: null })
    await expect(completeDailyGoal('2026-12-19', 'pray')).resolves.toBe(0)
  })
  it('surfaces the server error', async () => {
    mockRpc.mockResolvedValueOnce({ data: null, error: { message: 'bad day' } })
    await expect(completeDailyGoal('2026-12-01', 'love')).rejects.toThrow('bad day')
  })
  it('saves the weather through the RPC', async () => {
    mockRpc.mockResolvedValueOnce({ data: null, error: null })
    await saveHeartWeather('2026-12-19', 3)
    expect(mockRpc).toHaveBeenCalledWith('set_heart_weather', { p_day: '2026-12-19', p_weather: 3 })
  })
  it('reads the day back', async () => {
    rows.daily_goal_completions = { data: [{ goal_key: 'read' }, { goal_key: 'love' }], error: null }
    rows.daily_heart_weather = { data: { weather: 2 }, error: null }
    await expect(fetchTodayServer('2026-12-19')).resolves.toEqual({ day: '2026-12-19', done: ['read', 'love'], weather: 2 })
    rows.daily_heart_weather = { data: null, error: null }
    await expect(fetchTodayServer('2026-12-19')).resolves.toMatchObject({ weather: null })
  })
  it('fails the read when the server is unreachable or not migrated', async () => {
    rows.daily_goal_completions = { data: null, error: { message: 'relation does not exist' } }
    rows.daily_heart_weather = { data: null, error: null }
    await expect(fetchTodayServer('2026-12-19')).rejects.toThrow('relation does not exist')
  })
  it('treats refusals as permanent and everything else as retryable', () => {
    for (const m of ['bad day', 'bad goal', 'bad weather', 'not allowed']) expect(isPermanentGoalError(new Error(m))).toBe(true)
    for (const m of ['Network request failed', 'Could not find the function public.complete_daily_goal'])
      expect(isPermanentGoalError(new Error(m))).toBe(false)
    expect(isPermanentGoalError('bad day')).toBe(false)
  })
})
