import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { fetchBag, hasGifts } from './rewards'

type Answer = { data?: unknown; error?: { code?: string; message: string } | null }
let mockRpc: Answer
let mockTables: Record<string, Answer>
jest.mock('../lib/supabase', () => {
  const query = (name: string) => {
    let table = name
    const q = {
      select: () => q,
      like: () => ((table = 'readings'), q),
      order: () => q,
      is: () => q,
      limit: () => q,
      maybeSingle: () => q,
      then: (ok: (a: Answer) => unknown) =>
        Promise.resolve({ data: null, error: null, ...mockTables[table] }).then(ok),
    }
    return q
  }
  return {
    supabase: { rpc: async () => ({ data: null, error: null, ...mockRpc }), from: query },
  }
})

const WEEK = { week: '2026-12-20', n: { 'read-word': 1, pray: 0, 'circle-fire': 2 }, tree: true }
beforeEach(() => {
  mockRpc = { data: WEEK }
  mockTables = {
    pasture_farms: { data: { day: 3, farm_day: 20810, chapter: 2, mixed: 4 } },
    readings: { data: [{ ref: 'read:2026-12-24' }] },
    pasture_gifts: {
      data: [{ contents: { mixed: 2 } }, { contents: { rich: 5 } }, { contents: { mixed: 1 } }],
    },
  }
})

describe('fetchBag', () => {
  it('counts mixed seeds in the bag and on their way there', async () => {
    expect(await fetchBag()).toEqual({
      mixed: 7,
      read: '2026-12-24',
      farm: { day: 3, fd: 20810, ch: 2 },
      week: WEEK,
    })
  })
  it('works for a player who has never opened the pasture', async () => {
    mockTables.pasture_farms = { data: null }
    mockTables.readings = { data: [] }
    expect(await fetchBag()).toEqual({ mixed: 3, read: null, farm: null, week: WEEK })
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
