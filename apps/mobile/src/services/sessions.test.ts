import { beforeEach, describe, expect, it, jest } from '@jest/globals'

const mockRpc =
  jest.fn<
    (
      fn: string,
      args: Record<string, unknown>,
    ) => Promise<{ data: unknown; error: { message: string } | null }>
  >()
const mockRows: Record<string, { data: unknown; error: { message: string } | null }> = {}
const mockEq = jest.fn()
jest.mock('../lib/supabase', () => ({
  supabase: {
    rpc: (fn: string, args: Record<string, unknown>) => mockRpc(fn, args),
    from: (table: string) => {
      const q = {
        select: () => q,
        eq: (...a: unknown[]) => (mockEq(table, ...a), Promise.resolve(mockRows[table])),
      }
      return q
    },
  },
}))

import {
  completeGuidedSession,
  fetchSessionsServer,
  isPermanentSessionError,
  saveSessionProgress,
} from './sessions'

beforeEach(() => {
  jest.clearAllMocks()
})

describe('sessions service', () => {
  it('finishes a session and reports what the server did', async () => {
    mockRpc.mockResolvedValueOnce({ data: { inserted: true, seeds: 5 }, error: null })
    await expect(completeGuidedSession('2026-12-19', 'pray', { who: 'Rachel' })).resolves.toEqual({
      inserted: true,
      seeds: 5,
    })
    expect(mockRpc).toHaveBeenCalledWith('complete_guided_session', {
      p_day: '2026-12-19',
      p_session: 'pray',
      p_ctx: { who: 'Rachel' },
    })
    mockRpc.mockResolvedValueOnce({ data: { inserted: false, seeds: 0 }, error: null })
    await expect(completeGuidedSession('2026-12-19', 'pray', {})).resolves.toEqual({
      inserted: false,
      seeds: 0,
    }) // a repeat
    mockRpc.mockResolvedValueOnce({ data: null, error: null })
    await expect(completeGuidedSession('2026-12-19', 'pray', {})).resolves.toEqual({
      inserted: false,
      seeds: 0,
    })
  })

  it('throws the server error', async () => {
    mockRpc.mockResolvedValueOnce({ data: null, error: { message: 'bad session' } })
    await expect(completeGuidedSession('2026-12-19', 'q1', {})).rejects.toThrow('bad session')
  })

  it('saves a Resume point', async () => {
    mockRpc.mockResolvedValueOnce({ data: null, error: null })
    await saveSessionProgress('2026-12-19', 'q3', 1, { things: ['Rest'] })
    expect(mockRpc).toHaveBeenCalledWith('save_session_progress', {
      p_day: '2026-12-19',
      p_session: 'q3',
      p_step: 1,
      p_ctx: { things: ['Rest'] },
    })
    mockRpc.mockResolvedValueOnce({ data: null, error: { message: 'bad step' } })
    await expect(saveSessionProgress('2026-12-19', 'q3', 9, {})).rejects.toThrow('bad step')
  })

  it('reads what the server has for a day', async () => {
    mockRows.guided_session_completions = { data: [{ session_id: 'love' }], error: null }
    mockRows.guided_session_progress = {
      data: [
        { session_id: 'pray', step: 1, ctx: { who: 'Rachel' } },
        { session_id: 'q1', step: 0, ctx: null },
      ],
      error: null,
    }
    await expect(fetchSessionsServer('2026-12-19')).resolves.toEqual({
      day: '2026-12-19',
      done: ['love'],
      progress: [
        { id: 'pray', step: 1, ctx: { who: 'Rachel' } },
        { id: 'q1', step: 0, ctx: {} },
      ],
    })
    expect(mockEq).toHaveBeenCalledWith('guided_session_completions', 'day', '2026-12-19')
    mockRows.guided_session_progress = { data: null, error: { message: 'relation does not exist' } }
    await expect(fetchSessionsServer('2026-12-19')).rejects.toThrow('relation does not exist')
  })

  it('tells a refusal that retrying can never fix from an outage', () => {
    for (const m of ['bad session', 'bad day', 'bad step', 'not allowed'])
      expect(isPermanentSessionError(new Error(m))).toBe(true)
    for (const m of [
      'Network request failed',
      'Could not find the function public.complete_guided_session',
    ])
      expect(isPermanentSessionError(new Error(m))).toBe(false)
    expect(isPermanentSessionError('bad day')).toBe(false)
  })
})
