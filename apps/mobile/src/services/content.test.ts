import { beforeEach, describe, expect, it, jest } from '@jest/globals'

type Answer = { data: unknown[] | null; error: { code?: string; message: string } | null }
const mockAnswers: Record<string, Answer> = {}
const mockAsked: string[] = []
jest.mock('../lib/supabase', () => ({
  supabase: {
    from: (table: string) => {
      const q = {
        select: (columns: string) => (mockAsked.push(`${table}: ${columns}`), q),
        gte: (c: string, v: string) => (mockAsked.push(`${c} >= ${v}`), q),
        lte: async (c: string, v: string) => (mockAsked.push(`${c} <= ${v}`), mockAnswers[table]),
      }
      return q
    },
  },
}))

import { fetchContent } from './content'

const NOW = new Date(2026, 11, 30, 23, 30) // a Wednesday night
beforeEach(() => {
  mockAsked.length = 0
  mockAnswers.content_daily = { data: [{ day: '2026-12-30' }], error: null }
  mockAnswers.content_weekly = { data: [{ week: '2026-12-27' }], error: null }
})

describe('fetchContent', () => {
  it('asks from yesterday, whose row may count today, to seven days ahead, and from the week that is running', async () => {
    await expect(fetchContent(NOW)).resolves.toEqual({
      daily: [{ day: '2026-12-30' }],
      weekly: [{ week: '2026-12-27' }],
    })
    expect(mockAsked).toEqual(
      expect.arrayContaining([
        'content_daily: day, quests, passage, scripts, goals',
        'day >= 2026-12-29',
        'day <= 2027-01-06',
        'week >= 2026-12-27',
        'week <= 2027-01-06',
      ]),
    )
  })

  it('has nothing scheduled on a server without the tables', async () => {
    for (const t in mockAnswers)
      mockAnswers[t] = { data: null, error: { code: 'PGRST205', message: 'no such table' } }
    await expect(fetchContent(NOW)).resolves.toEqual({ daily: [], weekly: [] })
  })

  it('has no days, but its weeks, on a server without the newest columns', async () => {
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
