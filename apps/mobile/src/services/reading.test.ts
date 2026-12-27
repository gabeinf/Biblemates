import { beforeEach, describe, expect, it, jest } from '@jest/globals'

type Res = { data: unknown; error: { message: string; code?: string } | null; count?: number }
const mockRpc = jest.fn<(fn: string, args: unknown) => Promise<Res>>()
const mockCalls: string[] = []
const rows: Record<string, Res> = {}
jest.mock('../lib/supabase', () => ({
  supabase: {
    rpc: (fn: string, args: unknown) => mockRpc(fn, args),
    from: (table: string) => {
      const q = {
        select: () => q,
        gte: () => q,
        limit: () => q,
        upsert: (v: unknown) => (
          mockCalls.push(
            `${table}.upsert ${JSON.stringify({ ...(v as object), updated_at: undefined })}`,
          ),
          Promise.resolve({ error: null })
        ),
        delete: () => ({
          match: (m: unknown) => (
            mockCalls.push(`${table}.delete ${JSON.stringify(m)}`),
            Promise.resolve({ error: null })
          ),
        }),
        then: (ok: (v: Res) => unknown) => Promise.resolve(rows[table]).then(ok),
      }
      return q
    },
  },
}))

import { fetchReadingServer, isPermanentReadingError, sendOp } from './reading'

beforeEach(() => {
  jest.clearAllMocks()
  mockCalls.length = 0
})

describe('reading service', () => {
  it('sends a plain reading and a plan-day reading through complete_reading', async () => {
    mockRpc.mockResolvedValue({ data: 15, error: null })
    await sendOp({ id: '1', t: 'read', day: '2026-12-14', book: 'JHN', chapter: 3 })
    expect(mockRpc).toHaveBeenLastCalledWith('complete_reading', {
      p_day: '2026-12-14',
      p_book: 'JHN',
      p_chapter: 3,
    })
    await sendOp({
      id: '2',
      t: 'read',
      day: '2026-12-14',
      book: 'PSA',
      chapter: 23,
      plan: 'psalms-30',
      planDay: 6,
    })
    expect(mockRpc).toHaveBeenLastCalledWith('complete_reading', {
      p_day: '2026-12-14',
      p_book: 'PSA',
      p_chapter: 23,
      p_plan: 'psalms-30',
      p_plan_day: 6,
    })
  })

  it('starts a plan, and surfaces the server error', async () => {
    mockRpc.mockResolvedValueOnce({ data: null, error: null })
    await sendOp({ id: '1', t: 'start', plan: 'luke-24', day: '2026-12-14' })
    expect(mockRpc).toHaveBeenCalledWith('start_reading_plan', {
      p_plan: 'luke-24',
      p_day: '2026-12-14',
    })
    mockRpc.mockResolvedValueOnce({ data: null, error: { message: 'bad plan' } })
    await expect(sendOp({ id: '2', t: 'start', plan: 'nope', day: '2026-12-14' })).rejects.toThrow(
      'bad plan',
    )
  })

  it('saves and clears highlights and notes in their tables', async () => {
    await sendOp({ id: '1', t: 'hl', book: 'PSA', chapter: 23, verse: 4, color: '#FFE9A8' })
    await sendOp({ id: '2', t: 'hl', book: 'PSA', chapter: 23, verse: 4, color: null })
    await sendOp({
      id: '3',
      t: 'note',
      book: 'PSA',
      chapter: 23,
      verse: 4,
      body: 'Even in the valley.',
    })
    await sendOp({ id: '4', t: 'note', book: 'PSA', chapter: 23, verse: 4, body: '' })
    expect(mockCalls).toEqual([
      'highlights.upsert {"book_id":"PSA","chapter":23,"verse":4,"color":"#FFE9A8"}',
      'highlights.delete {"book_id":"PSA","chapter":23,"verse":4}',
      'verse_notes.upsert {"book_id":"PSA","chapter":23,"verse":4,"body":"Even in the valley."}',
      'verse_notes.delete {"book_id":"PSA","chapter":23,"verse":4}',
    ])
  })

  it('reads the server state back into the shape the screens use', async () => {
    rows.reading_plan_progress = {
      data: [
        { plan_id: 'psalms-30', started_on: '2026-12-09', active: true, completed_days: [1, 2] },
      ],
      error: null,
    }
    rows.reading_log = {
      data: [{ day: '2026-12-14', book_id: 'PSA', chapter: 8, plan_id: 'psalms-30', plan_day: 2 }],
      error: null,
      count: 12,
    }
    rows.highlights = {
      data: [
        {
          book_id: 'PSA',
          chapter: 23,
          verse: 1,
          color: '#FFE9A8',
          created_at: '2026-12-01T10:00:00Z',
        },
      ],
      error: null,
    }
    rows.verse_notes = {
      data: [
        {
          book_id: 'PSA',
          chapter: 23,
          verse: 1,
          body: 'Shepherd.',
          updated_at: '2026-12-02T10:00:00Z',
        },
      ],
      error: null,
    }
    await expect(fetchReadingServer(new Date(2026, 11, 14))).resolves.toEqual({
      plans: { 'psalms-30': { active: true, startedOn: '2026-12-09', completed: [1, 2] } },
      log: [{ day: '2026-12-14', book: 'PSA', chapter: 8, plan: 'psalms-30', planDay: 2 }],
      chapters: 12,
      highlights: { 'PSA:23:1': '#FFE9A8' },
      notes: { 'PSA:23:1': 'Shepherd.' },
      hlAt: { 'PSA:23:1': Date.parse('2026-12-01T10:00:00Z') },
      noteAt: { 'PSA:23:1': Date.parse('2026-12-02T10:00:00Z') },
    })
    rows.verse_notes = { data: null, error: { message: 'verse_notes timed out' } }
    await expect(fetchReadingServer()).rejects.toThrow('verse_notes')
  })

  it('reads a table the server does not have yet as empty', async () => {
    const absent = { data: null, error: { message: 'no such table', code: 'PGRST205' } }
    for (const t of ['reading_plan_progress', 'reading_log', 'highlights', 'verse_notes'])
      rows[t] = absent
    await expect(fetchReadingServer()).resolves.toMatchObject({ plans: {}, log: [], chapters: 0 })
  })

  it('retries what retrying can fix and drops what it cannot', () => {
    for (const m of [
      'bad day',
      'bad plan day',
      'bad chapter',
      'not allowed',
      'violates check constraint',
      'violates not-null constraint',
      'invalid input syntax for type integer: "2.5"',
    ])
      expect(isPermanentReadingError(new Error(m))).toBe(true)
    for (const m of [
      'Failed to fetch',
      'Network request failed',
      'Could not find the function public.complete_reading',
      'JWT expired',
      'duplicate key value violates unique constraint "reading_plan_one_active"',
    ])
      expect(isPermanentReadingError(new Error(m))).toBe(false)
    expect(isPermanentReadingError('bad day')).toBe(false)
  })
})
