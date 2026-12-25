import { describe, expect, it } from '@jest/globals'
import {
  SEED_REASON_LABEL,
  SEEDS_PER_DAY,
  groupSeedsByDay,
  SEEDS_PER_REFLECTION,
  startOfTodayIso,
  sumSeeds,
} from './seeds'

// Jest runs from apps/mobile; the mobile tsconfig has no node types, so use require.
const migration = (name: string): string =>
  require('fs').readFileSync(`../../supabase/migrations/${name}`, 'utf8')

describe('seeds', () => {
  it('uses the agreed defaults', () => {
    expect(SEEDS_PER_DAY).toBe(10)
    expect(SEEDS_PER_REFLECTION).toBe(5)
  })

  it('sums ledger rows, 0 when empty', () => {
    expect(sumSeeds([])).toBe(0)
    expect(sumSeeds([{ amount: 10 }, { amount: 5 }])).toBe(15)
  })

  it('starts today at local midnight', () => {
    const d = new Date(startOfTodayIso(new Date(2026, 10, 28, 15, 30)))
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes()]).toEqual([
      2026, 10, 28, 0, 0,
    ])
  })

  it('keeps earn amounts in sync with the SQL triggers', () => {
    const sql = migration('20261128000000_seeds.sql')
    expect(sql).toContain(`values (new.user_id, ${SEEDS_PER_DAY}, 'day'`)
    expect(sql).toContain(`values (new.user_id, ${SEEDS_PER_REFLECTION}, 'reflection'`)
  })

})

describe('seed ledger labels', () => {
  it('names every reason the server may write', () => {
    const sql = migration('20261220120000_guided_sessions.sql')
    const reasons = [...sql.match(/check \(reason in \(([^)]+)/)![1].matchAll(/'(\w+)'/g)].map((m) => m[1])
    expect(Object.keys(SEED_REASON_LABEL).sort()).toEqual(reasons.sort())
  })
})

describe('groupSeedsByDay', () => {
  const row = (amount: number, d: number, h: number) => ({
    amount,
    reason: amount < 0 ? ('spend' as const) : ('day' as const),
    ref: `${d}-${h}`,
    created_at: new Date(2026, 11, d, h).toISOString(),
  })

  it('groups by local day, newest first, with a net total', () => {
    const days = groupSeedsByDay([row(10, 9, 8), row(5, 10, 8), row(-50, 10, 20), row(10, 10, 12)])
    expect(days.map((d) => [d.day, d.total])).toEqual([
      ['2026-12-10', -35],
      ['2026-12-09', 10],
    ])
    expect(days[0].entries.map((e) => e.amount)).toEqual([-50, 10, 5])
  })

  it('returns nothing for an empty ledger', () => {
    expect(groupSeedsByDay([])).toEqual([])
  })
})

