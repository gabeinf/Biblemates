import { beforeEach, describe, expect, it, jest } from '@jest/globals'

type Answer = { data: unknown[] | null; error: { code?: string; message: string } | null }
const mockAnswers: Record<string, Answer> = {}
const mockAsked: string[] = []
jest.mock('../lib/supabase', () => ({
  supabase: {
    rpc: async (name: string, args: object) => (
      mockAsked.push(`${name} ${JSON.stringify(args)}`),
      mockAnswers[name]
    ),
    from: (table: string) => {
      const q = {
        select: (columns: string) => (mockAsked.push(`${table}: ${columns}`), q),
        gte: (c: string, v: string) => (mockAsked.push(`${c} >= ${v}`), q),
        order: (c: string) => (mockAsked.push(`by ${c}`), q),
        then: (done: (a: Answer) => void) => done(mockAnswers[table]), // awaited as it is
        lte: async (c: string, v: string) => (mockAsked.push(`${c} <= ${v}`), mockAnswers[table]),
      }
      return q
    },
  },
}))

import { fetchContent, fetchPlans } from './content'

const NOW = new Date(2026, 11, 30, 23, 30) // a Wednesday night
beforeEach(() => {
  mockAsked.length = 0
  mockAnswers.content_days = { data: [{ day: '2026-12-30', kind: 'Word' }], error: null }
  mockAnswers.content_daily = { data: [{ day: '2026-12-30' }], error: null }
  mockAnswers.content_weekly = { data: [{ week: '2026-12-27' }], error: null }
})

describe('fetchContent', () => {
  it('says what it can play, and asks from the week that is running', async () => {
    await expect(fetchContent(NOW)).resolves.toEqual({
      daily: [{ day: '2026-12-30', kind: 'Word' }],
      weekly: [{ week: '2026-12-27' }],
    })
    expect(mockAsked).toEqual([
      'content_days {"p_app":1}',
      'content_weekly: week, quests',
      'week >= 2026-12-27',
      'week <= 2027-01-06',
    ])
  })

  it('on a server from before, asks from yesterday, whose row may count today, to seven days ahead', async () => {
    mockAnswers.content_days = { data: null, error: { code: 'PGRST202', message: 'no function' } }
    await expect(fetchContent(NOW)).resolves.toEqual({
      daily: [{ day: '2026-12-30' }],
      weekly: [{ week: '2026-12-27' }],
    })
    expect(mockAsked).toEqual(
      expect.arrayContaining([
        'content_daily: day, quests, passage, scripts, goals',
        'day >= 2026-12-29',
        'day <= 2027-01-06',
      ]),
    )
  })

  it('has nothing scheduled on a server without the tables', async () => {
    for (const t in mockAnswers)
      mockAnswers[t] = { data: null, error: { code: 'PGRST205', message: 'no such table' } }
    await expect(fetchContent(NOW)).resolves.toEqual({ daily: [], weekly: [] })
  })

  it('has no days, but its weeks, on a server without the newest columns', async () => {
    mockAnswers.content_days = { data: null, error: { code: 'PGRST202', message: 'no function' } }
    mockAnswers.content_daily = { data: null, error: { code: '42703', message: 'no such column' } }
    await expect(fetchContent(NOW)).resolves.toEqual({
      daily: [],
      weekly: [{ week: '2026-12-27' }],
    })
  })

  it('fails when the server cannot be asked, so what the phone keeps stays', async () => {
    mockAnswers.content_weekly = { data: null, error: { message: 'Network request failed' } }
    await expect(fetchContent(NOW)).rejects.toThrow('Network request failed')
  })
})

describe('fetchPlans', () => {
  it('has the plans with their days, in the order they were given', async () => {
    mockAnswers.reading_plans = { data: [{ id: 'ruth-2' }], error: null }
    await expect(fetchPlans()).resolves.toEqual([{ id: 'ruth-2' }])
    expect(mockAsked).toEqual([
      expect.stringContaining('days:reading_plan_days(day_number,'),
      'by position',
      'by title',
    ])
  })

  it('has none on a server without the table, and fails when it cannot be asked', async () => {
    mockAnswers.reading_plans = { data: null, error: { code: 'PGRST205', message: 'no table' } }
    await expect(fetchPlans()).resolves.toBeNull()
    mockAnswers.reading_plans = { data: null, error: { message: 'Network request failed' } }
    await expect(fetchPlans()).rejects.toThrow('Network request failed')
  })
})
