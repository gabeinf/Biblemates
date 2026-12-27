import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { fetchBag, getGifts, hasGifts, sendReading } from './rewards'

type Answer = { data?: unknown; error?: { code?: string; message: string } | null }
let mockRpc: Answer
const mockCalls: unknown[][] = []
let mockTables: Record<string, Answer>
jest.mock('../lib/supabase', () => {
  const query = (table: string) => {
    const q = {
      select: () => q,
      is: () => q,
      order: () => q,
      limit: () => q,
      maybeSingle: () => q,
      then: (ok: (a: Answer) => unknown) =>
        Promise.resolve({ data: null, error: null, ...mockTables[table] }).then(ok),
    }
    return q
  }
  return {
    supabase: {
      rpc: async (...a: unknown[]) => {
        mockCalls.push(a)
        return { data: null, error: null, ...mockRpc }
      },
      from: query,
    },
  }
})

const WEEK = { week: '2026-12-20', n: { 'read-word': 1, pray: 0, 'circle-fire': 2 } }
beforeEach(() => {
  mockRpc = { data: WEEK }
  mockTables = {
    pasture_farms: { data: { day: 3, farm_day: 20810, chapter: 2, mixed: 4 } },
    pasture_gifts: {
      data: [{ contents: { mixed: 2 } }, { contents: { rich: 5 } }, { contents: { mixed: 1 } }],
    },
  }
})

describe('fetchBag', () => {
  it('counts mixed seeds in the bag and on their way there', async () => {
    expect(await fetchBag()).toEqual({
      mixed: 7,
      farm: { day: 3, fd: 20810, ch: 2 },
      week: WEEK,
    })
  })
  it('works for a player who has never opened the pasture', async () => {
    mockTables.pasture_farms = { data: null }
    expect(await fetchBag()).toEqual({ mixed: 3, farm: null, week: WEEK })
  })
  it.each(['PGRST202', 'PGRST204', '42703', '42883'])(
    'answers null while the migration is missing (%s)',
    async (code) => {
      mockRpc = { error: { code, message: 'Could not find the function' } }
      expect(await fetchBag()).toBeNull()
    },
  )
  it('throws when the server cannot be reached, so nothing changes', async () => {
    mockRpc = { error: { message: 'Network request failed' } }
    await expect(fetchBag()).rejects.toThrow('Network')
  })
})

describe('hasGifts', () => {
  it('knows before sign-up', async () => {
    expect(await hasGifts()).toBe(true)
    mockTables.pasture_gifts = { error: { code: 'PGRST205', message: 'Could not find the table' } }
    expect(await hasGifts()).toBe(false)
    mockTables.pasture_gifts = { error: { message: 'Network request failed' } }
    await expect(hasGifts()).rejects.toThrow('Network')
  })
})

describe('getGifts', () => {
  it('answers null while the table is missing, and throws when the server cannot be reached', async () => {
    mockTables.pasture_gifts = { error: { code: 'PGRST205', message: 'Could not find the table' } }
    expect(await getGifts()).toBeNull()
    mockTables.pasture_gifts = { error: { message: 'Network request failed' } }
    await expect(getGifts()).rejects.toThrow('Network')
  })
})

describe('sendReading', () => {
  it('sends the day and its spans, and says what they gave', async () => {
    mockRpc = { data: { secs: 180, gave: 1 } }
    mockCalls.length = 0
    expect(await sendReading('2026-12-24', [[30, 0]])).toBe(1)
    expect(mockCalls).toEqual([['reading_tick', { p_day: '2026-12-24', p_spans: [[30, 0]] }]])
    mockRpc = { error: { code: 'PGRST202', message: 'Could not find the function' } }
    await expect(sendReading('2026-12-24', [[30, 0]])).rejects.toThrow('Could not find')
  })
})
