import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { BOOKS, getBook } from '../constants/books'

const mockDisk: Record<string, string> = {}
jest.mock('expo-secure-store', () => ({
  getItem: (k: string) => mockDisk[k] ?? null,
  setItem: (k: string, v: string) => void (mockDisk[k] = v),
}))

import {
  PLANS,
  getPlan,
  getPlans,
  nextPlanDay,
  parsePlans,
  passageLabel,
  planSubtitle,
  setPlans,
} from './plans'

const { readFileSync } = jest.requireActual('fs') as {
  readFileSync: (path: string, enc: string) => string
}
const sql = readFileSync('../../supabase/migrations/20261219140000_study_reading.sql', 'utf8')

describe('bundled plans', () => {
  it('ships the four plans with the day counts the lab shows', () => {
    expect(PLANS.map((p) => [p.id, p.days.length])).toEqual([
      ['psalms-30', 30],
      ['luke-24', 24],
      ['proverbs-7', 7],
      ['sermon-5', 5],
    ])
  })

  it('opens the Psalms plan the way the lab draws days 4 to 9', () => {
    const psalms = getPlan('psalms-30')!
    expect([4, 5, 6, 7, 8, 9].map((d) => passageLabel(psalms.days[d - 1]))).toEqual([
      'Psalm 19',
      'Psalm 22',
      'Psalm 23',
      'Psalm 24',
      'Psalm 27',
      'Psalm 34',
    ])
    expect(planSubtitle(psalms)).toBe('30 days · 3 min a day')
  })

  it('only names chapters that exist, and no chapter twice in a plan except split days', () => {
    for (const p of PLANS)
      for (const d of p.days) expect(d.chapter).toBeLessThanOrEqual(getBook(d.bookId).chapters)
    for (const p of PLANS.filter((p) => p.id !== 'sermon-5')) {
      const keys = p.days.map((d) => `${d.bookId}${d.chapter}`)
      expect(new Set(keys).size).toBe(keys.length)
    }
    expect(BOOKS.length).toBe(66)
  })

  it('labels a split day with its verses', () => {
    expect(passageLabel(getPlan('sermon-5')!.days[0])).toBe('Matthew 5:1–26')
  })

  it('finds the next unfinished day, in any order of completion', () => {
    const luke = getPlan('luke-24')!
    expect(nextPlanDay(luke, [])).toBe(1)
    expect(nextPlanDay(luke, [1, 2, 4])).toBe(3)
    expect(
      nextPlanDay(
        luke,
        Array.from({ length: 24 }, (_, i) => i + 1),
      ),
    ).toBeNull()
  })

  it('matches the server table of books and chapter counts (bible_books in the migration)', () => {
    for (const b of BOOKS) expect(sql).toContain(`('${b.id}', ${b.chapters})`)
    expect(sql.match(/^\s+\('[0-9A-Z]{3}', \d+\)/gm)).toHaveLength(66)
  })

  it('matches the server table day for day (reading_plan_days in the migration)', () => {
    for (const p of PLANS)
      p.days.forEach((d, i) =>
        expect(sql).toContain(`('${p.id}', ${i + 1}, '${d.bookId}', ${d.chapter})`),
      )
    const rows = sql.match(/^\s+\('[a-z]+-\d+', \d+, '[0-9A-Z]{3}', \d+\)/gm) ?? []
    expect(rows).toHaveLength(PLANS.reduce((n, p) => n + p.days.length, 0))
  })

  it('matches the server word for word (reading_plans, and the verses of split days)', () => {
    const all = readFileSync('../../supabase/migrations/20261228150000_content_all.sql', 'utf8')
    PLANS.forEach((p, i) =>
      expect(all).toContain(
        `('${p.id}', '${p.title}', '${p.icon}', ${p.minutes}, '${p.blurb}', ${i + 1}, 'published')`,
      ),
    )
    const verses = getPlan('sermon-5')!.days.map(
      (d, i) => `(${i + 1}, ${d.verseStart}, ${d.verseEnd})`,
    )
    expect(all).toContain(`(values ${verses.join(', ')})`)
  })
})

describe('the server’s plans', () => {
  const row = (over: object = {}) => ({
    id: 'ruth-2',
    title: 'The Story of Ruth',
    icon: 'heart',
    minutes: 4,
    blurb: 'Words.',
    days: [
      { day_number: 2, book_id: 'RUT', chapter: 2, verse_start: 1, verse_end: 9 },
      { day_number: 1, book_id: 'RUT', chapter: 1, verse_start: null, verse_end: null },
    ],
    ...over,
  })
  beforeEach(() => setPlans(null))

  it('are the list, in their order, and are there on the next start without a connection', () => {
    setPlans([row()])
    expect(getPlans().map((p) => p.title)).toEqual(['The Story of Ruth'])
    expect(getPlan('ruth-2')!.days).toEqual([
      { bookId: 'RUT', chapter: 1 },
      { bookId: 'RUT', chapter: 2, verseStart: 1, verseEnd: 9 },
    ])
    jest.resetModules()
    const again = require('./plans') as typeof import('./plans')
    expect(again.getPlans()).toEqual(getPlans())
  })

  it('leave whoever is in a bundled plan that is not offered any more in the middle of it', () => {
    setPlans([row()])
    expect(getPlan('psalms-30')?.title).toBe('Psalms in 30 days')
    setPlans([row({ id: 'psalms-30', title: 'Thirty psalms' })])
    expect(getPlan('psalms-30')?.title).toBe('Thirty psalms')
  })

  it.each([
    ['no answer', null],
    ['no plans', []],
    ['junk', ['x', null, {}]],
    ['a gap', [row({ days: [{ day_number: 2, book_id: 'RUT', chapter: 2 }] })]],
    ['no days', [row({ days: [] })]],
    [
      'a chapter that does not exist',
      [row({ days: [{ day_number: 1, book_id: 'RUT', chapter: 5 }] })],
    ],
  ])('are never empty: %s leaves the four', (_, rows) => {
    expect(parsePlans(rows)).toBe(PLANS)
  })

  it('an icon from a newer server is a book', () => {
    expect(parsePlans([row({ icon: 'star' })])[0].icon).toBe('book')
  })
})
