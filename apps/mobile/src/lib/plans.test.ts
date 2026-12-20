import { describe, expect, it, jest } from '@jest/globals'
import { BOOKS, getBook } from '../constants/books'
import { PLANS, getPlan, nextPlanDay, passageLabel, planSubtitle } from './plans'

const { readFileSync } = jest.requireActual('fs') as {
  readFileSync: (path: string, enc: string) => string
}
const sql = readFileSync('../../supabase/migrations/20261219140000_study_reading.sql', 'utf8')

describe('push titles', () => {
  it('the push function names every bundled plan by its title', () => {
    const fn = readFileSync('../../supabase/functions/push/index.ts', 'utf8')
    const block = fn.slice(fn.indexOf('PLAN_TITLES'), fn.indexOf('};', fn.indexOf('PLAN_TITLES')))
    const titles = [...block.matchAll(/"([^"]+)": "([^"]+)"/g)].map((m) => [m[1], m[2]])
    expect(titles).toEqual(PLANS.map((p) => [p.id, p.title]))
  })
})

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
})
